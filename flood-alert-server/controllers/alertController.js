// controllers/alertController.js
// Alert Controller — creates alerts and sends email + SMS to ALL subscribed users

const db = require('../config/db');
const { sendBulkFloodAlertEmail, sendCustomAlertEmail } = require('../utils/emailService');
const { sendBulkFloodAlertSMS, sendCustomSMS } = require('../utils/smsService');
const { getAlertMessage } = require('../utils/floodPredictor');

// -------------------------------------------------------
// GET /api/alerts  — fetch all active alerts
// -------------------------------------------------------
async function getAllAlerts(req, res) {
  try {
    const { active_only, level, limit = 50 } = req.query;
    let query = `
      SELECT a.*, l.area_name, l.latitude, l.longitude
      FROM alerts a
      LEFT JOIN locations l ON a.location_id = l.id
    `;
    const params = [];
    const conditions = [];

    if (active_only === 'true') conditions.push('a.is_active = 1');
    if (level) { conditions.push('a.alert_level = ?'); params.push(level); }
    if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY a.created_at DESC LIMIT ?';
    params.push(parseInt(limit));

    const [rows] = await db.execute(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('getAllAlerts error:', error);
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// -------------------------------------------------------
// GET /api/alerts/:id
// -------------------------------------------------------
async function getAlertById(req, res) {
  try {
    const [rows] = await db.execute(
      'SELECT a.*, l.area_name FROM alerts a LEFT JOIN locations l ON a.location_id = l.id WHERE a.id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Alert not found' });
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// -------------------------------------------------------
// POST /api/alerts  — create alert and send to ALL users
// -------------------------------------------------------
async function createAlert(req, res) {
  const {
    location_id,
    alert_message,
    alert_level = 'medium',
    alert_type = 'flood',
    risk_score = 5,
    send_email = true,
    send_sms = true,
  } = req.body;

  if (!alert_message) {
    return res.status(400).json({ success: false, message: 'alert_message is required' });
  }

  try {
    // 1. Get location details
    let areaName = 'All Areas';
    let evacuationRoutes = [];
    if (location_id) {
      const [locRows] = await db.execute('SELECT * FROM locations WHERE id = ?', [location_id]);
      if (locRows.length) areaName = locRows[0].area_name;
      const [routeRows] = await db.execute(
        'SELECT * FROM evacuation_routes WHERE location_id = ? AND is_safe = 1 LIMIT 3',
        [location_id]
      );
      evacuationRoutes = routeRows;
    }

    // 2. Save alert to DB
    const [alertResult] = await db.execute(
      `INSERT INTO alerts (location_id, alert_message, alert_level, alert_type, is_active, created_by)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [location_id || null, alert_message, alert_level, alert_type, req.user?.id || null]
    );
    const alertId = alertResult.insertId;

    // 3. Build alert data object
    const alertData = {
      areaName,
      riskLevel: alert_level,
      riskScore: risk_score,
      alertMessage: alert_message,
      timestamp: new Date().toISOString(),
      evacuationRoutes,
    };

    // 4. Get ALL subscribed users
    const [emailUsers] = await db.execute(
      'SELECT id, name, email FROM users WHERE is_subscribed_email = 1 AND email IS NOT NULL'
    );
    const [smsUsers] = await db.execute(
      'SELECT id, name, phone FROM users WHERE is_subscribed_sms = 1 AND phone IS NOT NULL'
    );

    let emailResults = { sent: 0, failed: 0 };
    let smsResults = { sent: 0, failed: 0 };

    // 5. Send emails to all subscribed users
    if (send_email && emailUsers.length > 0) {
      emailResults = await sendBulkFloodAlertEmail(emailUsers, alertData);

      // Log each email
      for (const user of emailUsers) {
        await db.execute(
          `INSERT INTO alert_log (alert_id, user_id, channel, recipient, status) VALUES (?, ?, 'email', ?, ?)`,
          [alertId, user.id, user.email, 'sent']
        );
      }
    }

    // 6. Send SMS to all subscribed users
    if (send_sms && smsUsers.length > 0) {
      smsResults = await sendBulkFloodAlertSMS(smsUsers, alertData);

      for (const user of smsUsers) {
        await db.execute(
          `INSERT INTO alert_log (alert_id, user_id, channel, recipient, status) VALUES (?, ?, 'sms', ?, ?)`,
          [alertId, user.id, user.phone, 'sent']
        );
      }
    }

    // 7. Update alert record with send stats
    await db.execute(
      'UPDATE alerts SET sent_email=?, sent_sms=?, email_recipients_count=?, sms_recipients_count=? WHERE id=?',
      [send_email, send_sms, emailResults.sent, smsResults.sent, alertId]
    );

    res.status(201).json({
      success: true,
      message: 'Alert created and notifications sent',
      alertId,
      notifications: {
        email: { recipientsFound: emailUsers.length, ...emailResults },
        sms: { recipientsFound: smsUsers.length, ...smsResults },
      },
    });
  } catch (error) {
    console.error('createAlert error:', error);
    res.status(500).json({ success: false, message: 'Error creating alert', error: error.message });
  }
}

// -------------------------------------------------------
// POST /api/alerts/send-custom  — admin sends custom message
// -------------------------------------------------------
async function sendCustomAlert(req, res) {
  const { subject, message, channels = ['email', 'sms'], target = 'all' } = req.body;
  if (!message) return res.status(400).json({ success: false, message: 'message is required' });

  try {
    let emailResults = { sent: 0, failed: 0 };
    let smsResults = { sent: 0, failed: 0 };

    if (channels.includes('email')) {
      const [users] = await db.execute('SELECT email FROM users WHERE is_subscribed_email = 1 AND email IS NOT NULL');
      if (users.length > 0) {
        const emails = users.map(u => u.email);
        const result = await sendCustomAlertEmail(emails, subject || 'Flood Alert Notification', message);
        emailResults = result.success ? { sent: emails.length, failed: 0 } : { sent: 0, failed: emails.length };
      }
    }

    if (channels.includes('sms')) {
      const [users] = await db.execute('SELECT phone FROM users WHERE is_subscribed_sms = 1 AND phone IS NOT NULL');
      if (users.length > 0) {
        const phones = users.map(u => u.phone);
        smsResults = await sendCustomSMS(phones, message);
      }
    }

    res.json({ success: true, message: 'Custom alerts sent', emailResults, smsResults });
  } catch (error) {
    console.error('sendCustomAlert error:', error);
    res.status(500).json({ success: false, message: 'Error sending custom alert', error: error.message });
  }
}

// -------------------------------------------------------
// POST /api/alerts/auto-check  — auto trigger alerts based on predictions
// -------------------------------------------------------
async function autoCheckAndAlert(req, res) {
  try {
    const HIGH_THRESHOLD = parseFloat(process.env.HIGH_RISK_THRESHOLD) || 7;
    const MEDIUM_THRESHOLD = parseFloat(process.env.MEDIUM_RISK_THRESHOLD) || 4;

    // Get latest predictions with high/medium risk
    const [predictions] = await db.execute(`
      SELECT fp.*, l.area_name, l.latitude, l.longitude, l.elevation, l.drainage_capacity
      FROM flood_predictions fp
      JOIN locations l ON fp.location_id = l.id
      WHERE fp.created_at >= DATE_SUB(NOW(), INTERVAL 30 MINUTE)
        AND fp.risk_score >= ?
      ORDER BY fp.risk_score DESC
    `, [MEDIUM_THRESHOLD]);

    const alertsCreated = [];

    for (const pred of predictions) {
      // Avoid duplicate alerts for same location within last 2 hours
      const [existing] = await db.execute(
        `SELECT id FROM alerts WHERE location_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 2 HOUR) LIMIT 1`,
        [pred.location_id]
      );
      if (existing.length > 0) continue;

      const riskLevel = pred.risk_score >= HIGH_THRESHOLD ? 'high' : 'medium';
      const alertMessage = getAlertMessage(pred.area_name, riskLevel, pred.risk_score);

      // Create alert (this triggers email + SMS internally)
      req.body = {
        location_id: pred.location_id,
        alert_message: alertMessage,
        alert_level: riskLevel,
        risk_score: pred.risk_score,
        send_email: true,
        send_sms: true,
      };

      const [alertResult] = await db.execute(
        `INSERT INTO alerts (location_id, alert_message, alert_level, is_active) VALUES (?, ?, ?, 1)`,
        [pred.location_id, alertMessage, riskLevel]
      );

      // Get subscribers and send notifications
      const [emailUsers] = await db.execute('SELECT email FROM users WHERE is_subscribed_email = 1');
      const [smsUsers] = await db.execute('SELECT phone FROM users WHERE is_subscribed_sms = 1 AND phone IS NOT NULL');

      const [routes] = await db.execute(
        'SELECT * FROM evacuation_routes WHERE location_id = ? AND is_safe = 1',
        [pred.location_id]
      );

      const alertData = {
        areaName: pred.area_name,
        riskLevel,
        riskScore: pred.risk_score,
        alertMessage,
        timestamp: new Date().toISOString(),
        evacuationRoutes: routes,
      };

      await sendBulkFloodAlertEmail(emailUsers, alertData);
      await sendBulkFloodAlertSMS(smsUsers, alertData);

      alertsCreated.push({ location: pred.area_name, riskLevel, riskScore: pred.risk_score });
    }

    res.json({
      success: true,
      message: `Auto-check complete. ${alertsCreated.length} new alerts created.`,
      alerts: alertsCreated,
    });
  } catch (error) {
    console.error('autoCheckAndAlert error:', error);
    res.status(500).json({ success: false, message: 'Auto-check error', error: error.message });
  }
}

// -------------------------------------------------------
// PUT /api/alerts/:id/deactivate
// -------------------------------------------------------
async function deactivateAlert(req, res) {
  try {
    await db.execute('UPDATE alerts SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Alert deactivated' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// GET /api/alerts/log
async function getAlertLog(req, res) {
  try {
    const [rows] = await db.execute(`
      SELECT al.*, a.alert_message, a.alert_level, u.name as user_name
      FROM alert_log al
      JOIN alerts a ON al.alert_id = a.id
      LEFT JOIN users u ON al.user_id = u.id
      ORDER BY al.sent_at DESC
      LIMIT 100
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

module.exports = {
  getAllAlerts,
  getAlertById,
  createAlert,
  sendCustomAlert,
  autoCheckAndAlert,
  deactivateAlert,
  getAlertLog,
};
