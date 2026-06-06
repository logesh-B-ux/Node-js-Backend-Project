// utils/scheduler.js
// Automated cron jobs for weather fetching and flood alert checking

const cron = require('node-cron');
const { fetchCurrentWeather } = require('./weatherService');
const { calculateFloodRisk, getAlertMessage } = require('./floodPredictor');
const { sendBulkFloodAlertEmail } = require('./emailService');
const { sendBulkFloodAlertSMS } = require('./smsService');
const db = require('../config/db');

/**
 * Job 1: Fetch weather data every 5 minutes and store in DB
 */
function scheduleWeatherFetch() {
  const interval = process.env.AUTO_ALERT_INTERVAL_MINUTES || 5;
  const cronExpr = `*/${interval} * * * *`;

  cron.schedule(cronExpr, async () => {
    console.log(`\n🕐 [Scheduler] Fetching weather data — ${new Date().toLocaleTimeString()}`);
    try {
      const [locations] = await db.execute('SELECT id, area_name, city FROM locations');
      for (const loc of locations) {
        const weather = await fetchCurrentWeather(loc.city || 'Chennai');
        if (weather.success) {
          await db.execute(
            'INSERT INTO rainfall_data (location_id, rainfall_mm, humidity, temperature, wind_speed, source) VALUES (?, ?, ?, ?, ?, ?)',
            [loc.id, weather.rainfall_mm, weather.humidity, weather.temperature, weather.wind_speed, 'api']
          );
        }
      }
      console.log(`✅ [Scheduler] Weather updated for ${locations.length} locations`);
    } catch (error) {
      console.error('❌ [Scheduler] Weather fetch error:', error.message);
    }
  });

  console.log(`📅 Weather fetch scheduler started (every ${interval} minutes)`);
}

/**
 * Job 2: Run flood predictions and auto-alert every 10 minutes
 */
function scheduleFloodPrediction() {
  cron.schedule('*/10 * * * *', async () => {
    console.log(`\n🌊 [Scheduler] Running flood predictions — ${new Date().toLocaleTimeString()}`);
    try {
      const HIGH_THRESHOLD = parseFloat(process.env.HIGH_RISK_THRESHOLD) || 7;
      const MEDIUM_THRESHOLD = parseFloat(process.env.MEDIUM_RISK_THRESHOLD) || 4;

      const [locations] = await db.execute('SELECT * FROM locations');
      const highRiskLocations = [];

      for (const loc of locations) {
        const [rainfallRows] = await db.execute(
          'SELECT rainfall_mm FROM rainfall_data WHERE location_id = ? ORDER BY timestamp DESC LIMIT 1',
          [loc.id]
        );
        const rainfallMm = rainfallRows.length ? parseFloat(rainfallRows[0].rainfall_mm) : 0;

        const [histRows] = await db.execute(
          'SELECT COUNT(*) as count FROM historical_floods WHERE location_id = ?',
          [loc.id]
        );

        const prediction = calculateFloodRisk({
          rainfallMm,
          elevation: parseFloat(loc.elevation),
          drainageCapacity: parseFloat(loc.drainage_capacity),
          historicalFloodCount: histRows[0].count,
          hoursAhead: 1,
        });

        // Save prediction
        await db.execute(
          `INSERT INTO flood_predictions (location_id, risk_score, risk_level, rainfall_intensity,
           elevation_factor, drainage_factor, historical_factor, predicted_time, hours_ahead)
           VALUES (?, ?, ?, ?, ?, ?, ?, NOW() + INTERVAL 1 HOUR, 1)`,
          [
            loc.id, prediction.riskScore, prediction.riskLevel, rainfallMm,
            prediction.factors.elevationFactor, prediction.factors.drainageFactor,
            prediction.factors.historicalFactor,
          ]
        );

        if (prediction.riskScore >= MEDIUM_THRESHOLD) {
          highRiskLocations.push({ ...loc, ...prediction, rainfallMm });
        }
      }

      // Auto-alert for high/medium risk locations
      for (const loc of highRiskLocations) {
        // Avoid duplicate alerts within 2 hours
        const [existing] = await db.execute(
          `SELECT id FROM alerts WHERE location_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 2 HOUR) LIMIT 1`,
          [loc.id]
        );
        if (existing.length > 0) continue;

        const alertMessage = getAlertMessage(loc.area_name, loc.riskLevel, loc.riskScore);

        // Save alert
        await db.execute(
          'INSERT INTO alerts (location_id, alert_message, alert_level, is_active) VALUES (?, ?, ?, 1)',
          [loc.id, alertMessage, loc.riskLevel]
        );

        // Get routes
        const [routes] = await db.execute(
          'SELECT * FROM evacuation_routes WHERE location_id = ? AND is_safe = 1',
          [loc.id]
        );

        const alertData = {
          areaName: loc.area_name,
          riskLevel: loc.riskLevel,
          riskScore: loc.riskScore,
          alertMessage,
          timestamp: new Date().toISOString(),
          evacuationRoutes: routes,
        };

        // Notify subscribed users
        const [emailUsers] = await db.execute('SELECT email FROM users WHERE is_subscribed_email = 1');
        const [smsUsers]   = await db.execute('SELECT phone FROM users WHERE is_subscribed_sms = 1 AND phone IS NOT NULL');

        if (emailUsers.length) await sendBulkFloodAlertEmail(emailUsers, alertData);
        if (smsUsers.length)   await sendBulkFloodAlertSMS(smsUsers, alertData);

        console.log(`⚠️  [Scheduler] Alert sent for ${loc.area_name} — Risk: ${loc.riskLevel} (${loc.riskScore})`);
      }

      console.log(`✅ [Scheduler] Predictions done. ${highRiskLocations.length} risk areas found.`);
    } catch (error) {
      console.error('❌ [Scheduler] Prediction error:', error.message);
    }
  });

  console.log('📅 Flood prediction scheduler started (every 10 minutes)');
}

/**
 * Job 3: Deactivate old alerts every hour
 */
function scheduleAlertCleanup() {
  cron.schedule('0 * * * *', async () => {
    try {
      await db.execute(
        'UPDATE alerts SET is_active = 0 WHERE created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR) AND is_active = 1'
      );
      console.log('🧹 [Scheduler] Old alerts deactivated');
    } catch (error) {
      console.error('❌ [Scheduler] Alert cleanup error:', error.message);
    }
  });
  console.log('📅 Alert cleanup scheduler started (every hour)');
}

/**
 * Start all schedulers
 */
function startAllSchedulers() {
  scheduleWeatherFetch();
  scheduleFloodPrediction();
  scheduleAlertCleanup();
  console.log('✅ All background schedulers started\n');
}

module.exports = { startAllSchedulers };
