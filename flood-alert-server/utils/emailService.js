// utils/emailService.js
// Complete Email Notification Service using Nodemailer

const nodemailer = require('nodemailer');
require('dotenv').config();

// -------------------------------------------------------
// Create Nodemailer Transporter
// -------------------------------------------------------
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: process.env.EMAIL_SECURE === 'true', // true for port 465
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// Verify transporter on startup
transporter.verify((error, success) => {
  if (error) {
    console.warn('⚠️  Email service not configured:', error.message);
    console.warn('   Set EMAIL_USER and EMAIL_PASSWORD in .env');
  } else {
    console.log('✅ Email service ready');
  }
});

// -------------------------------------------------------
// HTML Email Templates
// -------------------------------------------------------
function getFloodAlertEmailHTML(alertData) {
  const { areaName, riskLevel, alertMessage, riskScore, timestamp, evacuationRoutes } = alertData;

  const colorMap = {
    high: '#e53e3e',
    critical: '#742a2a',
    medium: '#d69e2e',
    low: '#38a169',
  };
  const color = colorMap[riskLevel] || '#e53e3e';

  const routesHTML = evacuationRoutes && evacuationRoutes.length > 0
    ? evacuationRoutes.map(r => `<li style="margin:6px 0;">🛣️ <strong>${r.route_name}</strong>: ${r.start_point} → ${r.end_point} (${r.distance_km} km)</li>`).join('')
    : '<li>Contact local authorities for evacuation guidance.</li>';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Flood Alert Notification</title>
</head>
<body style="margin:0;padding:0;background:#f7fafc;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f7fafc;padding:20px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);">

          <!-- Header -->
          <tr>
            <td style="background:${color};padding:30px;text-align:center;">
              <h1 style="color:#fff;margin:0;font-size:28px;">⚠️ FLOOD ALERT</h1>
              <p style="color:rgba(255,255,255,0.9);margin:8px 0 0;font-size:16px;">
                ${riskLevel.toUpperCase()} RISK — ${areaName}
              </p>
            </td>
          </tr>

          <!-- Alert Message -->
          <tr>
            <td style="padding:30px;">
              <div style="background:#fff5f5;border-left:4px solid ${color};padding:16px;border-radius:4px;margin-bottom:24px;">
                <p style="margin:0;font-size:16px;color:#2d3748;">${alertMessage}</p>
              </div>

              <!-- Risk Details -->
              <table width="100%" style="margin-bottom:24px;">
                <tr>
                  <td style="background:#f7fafc;border-radius:8px;padding:16px;width:48%;">
                    <p style="margin:0;color:#718096;font-size:12px;text-transform:uppercase;">Risk Level</p>
                    <p style="margin:4px 0 0;font-size:22px;font-weight:bold;color:${color};">
                      ${riskLevel.toUpperCase()}
                    </p>
                  </td>
                  <td width="4%"></td>
                  <td style="background:#f7fafc;border-radius:8px;padding:16px;width:48%;">
                    <p style="margin:0;color:#718096;font-size:12px;text-transform:uppercase;">Risk Score</p>
                    <p style="margin:4px 0 0;font-size:22px;font-weight:bold;color:#2d3748;">${riskScore}/10</p>
                  </td>
                </tr>
              </table>

              <!-- Evacuation Routes -->
              <h3 style="color:#2d3748;margin:0 0 12px;">🚨 Safe Evacuation Routes</h3>
              <ul style="color:#4a5568;padding-left:20px;margin:0 0 24px;">
                ${routesHTML}
              </ul>

              <!-- Safety Tips -->
              <h3 style="color:#2d3748;margin:0 0 12px;">🛡️ Safety Instructions</h3>
              <ul style="color:#4a5568;padding-left:20px;margin:0 0 24px;">
                <li>Move to higher ground immediately</li>
                <li>Avoid walking or driving in flood water</li>
                <li>Keep emergency kit ready (water, food, medicines)</li>
                <li>Disconnect electrical appliances</li>
                <li>Stay tuned to official emergency broadcasts</li>
                <li>Call emergency services: <strong>1078 (Disaster Mgmt)</strong></li>
              </ul>

              <!-- Timestamp -->
              <p style="color:#a0aec0;font-size:13px;margin:0;">
                📅 Alert generated at: ${new Date(timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#2d3748;padding:20px;text-align:center;">
              <p style="color:#a0aec0;margin:0;font-size:13px;">
                This is an automated alert from the <strong style="color:#fff;">Urban Flood Forecasting System</strong>.<br>
                To unsubscribe, contact your local disaster management office.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function getWeeklyDigestEmailHTML(summaryData) {
  const { period, totalAlerts, highRiskCount, locations } = summaryData;
  return `
<!DOCTYPE html>
<html>
<body style="font-family:Arial,sans-serif;background:#f7fafc;padding:20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);">
    <div style="background:#2b6cb0;padding:24px;text-align:center;">
      <h1 style="color:#fff;margin:0;">📊 Weekly Flood Summary</h1>
      <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;">${period}</p>
    </div>
    <div style="padding:24px;">
      <table width="100%">
        <tr>
          <td style="background:#ebf8ff;border-radius:8px;padding:16px;text-align:center;width:48%;">
            <p style="margin:0;color:#2b6cb0;font-size:28px;font-weight:bold;">${totalAlerts}</p>
            <p style="margin:4px 0 0;color:#4a5568;font-size:13px;">Total Alerts Sent</p>
          </td>
          <td width="4%"></td>
          <td style="background:#fff5f5;border-radius:8px;padding:16px;text-align:center;width:48%;">
            <p style="margin:0;color:#e53e3e;font-size:28px;font-weight:bold;">${highRiskCount}</p>
            <p style="margin:4px 0 0;color:#4a5568;font-size:13px;">High Risk Incidents</p>
          </td>
        </tr>
      </table>
      <h3 style="color:#2d3748;margin:20px 0 12px;">📍 Affected Areas</h3>
      <ul style="color:#4a5568;padding-left:20px;">
        ${(locations || []).map(l => `<li>${l}</li>`).join('')}
      </ul>
    </div>
    <div style="background:#2d3748;padding:16px;text-align:center;">
      <p style="color:#a0aec0;margin:0;font-size:13px;">Urban Flood Forecasting System — Weekly Report</p>
    </div>
  </div>
</body>
</html>`;
}

// -------------------------------------------------------
// Core Email Functions
// -------------------------------------------------------

/**
 * Send flood alert email to a single recipient
 */
async function sendFloodAlertEmail(toEmail, alertData) {
  try {
    const html = getFloodAlertEmailHTML(alertData);
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"Flood Alert System" <${process.env.EMAIL_USER}>`,
      to: toEmail,
      subject: `⚠️ FLOOD ALERT: ${alertData.riskLevel.toUpperCase()} RISK in ${alertData.areaName}`,
      html,
      text: `FLOOD ALERT: ${alertData.alertMessage}\n\nRisk Level: ${alertData.riskLevel}\nArea: ${alertData.areaName}\nTime: ${alertData.timestamp}`,
    });
    console.log(`📧 Email sent to ${toEmail} — MessageID: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ Email failed for ${toEmail}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send flood alert email to ALL subscribed users (bulk)
 */
async function sendBulkFloodAlertEmail(recipients, alertData) {
  const results = { sent: 0, failed: 0, errors: [] };
  console.log(`📧 Sending bulk emails to ${recipients.length} recipients...`);

  for (const recipient of recipients) {
    const result = await sendFloodAlertEmail(recipient.email, alertData);
    if (result.success) {
      results.sent++;
    } else {
      results.failed++;
      results.errors.push({ email: recipient.email, error: result.error });
    }
    // Small delay to avoid SMTP rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log(`📧 Bulk email complete — Sent: ${results.sent}, Failed: ${results.failed}`);
  return results;
}

/**
 * Send custom alert email (for admin use)
 */
async function sendCustomAlertEmail(toEmails, subject, message) {
  try {
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
        <div style="background:#2b6cb0;padding:20px;border-radius:8px 8px 0 0;">
          <h2 style="color:#fff;margin:0;">🌊 Flood Alert System Notification</h2>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;padding:24px;border-radius:0 0 8px 8px;">
          <p style="font-size:16px;color:#2d3748;">${message}</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
          <p style="color:#a0aec0;font-size:13px;">Sent at ${new Date().toLocaleString('en-IN')}</p>
        </div>
      </div>`;

    const toList = Array.isArray(toEmails) ? toEmails.join(',') : toEmails;
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"Flood Alert System" <${process.env.EMAIL_USER}>`,
      to: toList,
      subject: subject,
      html,
      text: message,
    });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Custom email failed:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send weekly summary digest
 */
async function sendWeeklyDigestEmail(toEmail, summaryData) {
  try {
    const html = getWeeklyDigestEmailHTML(summaryData);
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || `"Flood Alert System" <${process.env.EMAIL_USER}>`,
      to: toEmail,
      subject: `📊 Weekly Flood Report — ${summaryData.period}`,
      html,
    });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  sendFloodAlertEmail,
  sendBulkFloodAlertEmail,
  sendCustomAlertEmail,
  sendWeeklyDigestEmail,
};
