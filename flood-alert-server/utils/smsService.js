// utils/smsService.js
// Complete SMS Notification Service using Twilio

const twilio = require('twilio');
require('dotenv').config();

// -------------------------------------------------------
// Initialize Twilio Client
// -------------------------------------------------------
let twilioClient = null;

function getTwilioClient() {
  if (!twilioClient) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (!accountSid || !authToken || accountSid.startsWith('your_')) {
      console.warn('⚠️  Twilio not configured — set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env');
      return null;
    }

    try {
      twilioClient = twilio(accountSid, authToken);
      console.log('✅ Twilio SMS service ready');
    } catch (error) {
      console.warn('⚠️  Twilio init failed:', error.message);
    }
  }
  return twilioClient;
}

// Initialize on load
getTwilioClient();

// -------------------------------------------------------
// SMS Message Templates
// -------------------------------------------------------
function buildFloodAlertSMS(alertData) {
  const { areaName, riskLevel, riskScore, alertMessage } = alertData;
  const emoji = riskLevel === 'high' || riskLevel === 'critical' ? '🔴' : riskLevel === 'medium' ? '🟡' : '🟢';

  return `${emoji} FLOOD ALERT - ${riskLevel.toUpperCase()} RISK
Area: ${areaName}
Score: ${riskScore}/10

${alertMessage}

⚠ Move to higher ground. Avoid flooded roads.
Emergency: 1078 (Disaster Mgmt) | 100 (Police)
- Flood Alert System`;
}

function buildEvacuationSMS(areaName, routes) {
  const routeText = routes.slice(0, 2)
    .map(r => `• ${r.route_name}: ${r.start_point} → ${r.end_point}`)
    .join('\n');

  return `🚨 EVACUATION ALERT — ${areaName}

Safe Routes:
${routeText}

Stay calm & follow authorities.
Emergency: 1078
- Flood Alert System`;
}

function buildRainfallUpdateSMS(areaName, rainfallMm, riskLevel) {
  return `🌧 RAINFALL UPDATE — ${areaName}
Rainfall: ${rainfallMm}mm/hr
Risk: ${riskLevel.toUpperCase()}

Monitor situation & stay alert.
- Flood Alert System`;
}

// -------------------------------------------------------
// Core SMS Functions
// -------------------------------------------------------

/**
 * Send SMS to a single phone number
 */
async function sendSMS(toPhone, message) {
  const client = getTwilioClient();
  if (!client) {
    console.warn(`📵 SMS skipped (Twilio not configured) — would send to: ${toPhone}`);
    return { success: false, error: 'Twilio not configured', skipped: true };
  }

  // Validate phone number format
  if (!toPhone || !toPhone.match(/^\+?[1-9]\d{7,14}$/)) {
    return { success: false, error: `Invalid phone number: ${toPhone}` };
  }

  // Ensure E.164 format
  const formattedPhone = toPhone.startsWith('+') ? toPhone : `+${toPhone}`;

  try {
    const msg = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formattedPhone,
    });
    console.log(`📱 SMS sent to ${formattedPhone} — SID: ${msg.sid}`);
    return { success: true, sid: msg.sid, status: msg.status };
  } catch (error) {
    console.error(`❌ SMS failed for ${formattedPhone}:`, error.message);
    return { success: false, error: error.message, code: error.code };
  }
}

/**
 * Send flood alert SMS to a single user
 */
async function sendFloodAlertSMS(toPhone, alertData) {
  const message = buildFloodAlertSMS(alertData);
  return await sendSMS(toPhone, message);
}

/**
 * Send flood alert SMS to ALL subscribed users (bulk)
 */
async function sendBulkFloodAlertSMS(recipients, alertData) {
  const results = { sent: 0, failed: 0, skipped: 0, errors: [] };
  console.log(`📱 Sending bulk SMS to ${recipients.length} recipients...`);

  const message = buildFloodAlertSMS(alertData);

  for (const recipient of recipients) {
    if (!recipient.phone) {
      results.skipped++;
      continue;
    }

    const result = await sendSMS(recipient.phone, message);

    if (result.skipped) {
      results.skipped++;
    } else if (result.success) {
      results.sent++;
    } else {
      results.failed++;
      results.errors.push({ phone: recipient.phone, error: result.error });
    }

    // Delay to respect Twilio rate limits
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  console.log(`📱 Bulk SMS complete — Sent: ${results.sent}, Failed: ${results.failed}, Skipped: ${results.skipped}`);
  return results;
}

/**
 * Send evacuation SMS
 */
async function sendEvacuationSMS(toPhone, areaName, routes) {
  const message = buildEvacuationSMS(areaName, routes);
  return await sendSMS(toPhone, message);
}

/**
 * Send custom SMS to multiple numbers
 */
async function sendCustomSMS(phones, message) {
  const results = { sent: 0, failed: 0, errors: [] };
  const phoneList = Array.isArray(phones) ? phones : [phones];

  for (const phone of phoneList) {
    const result = await sendSMS(phone, message);
    if (result.success) {
      results.sent++;
    } else if (!result.skipped) {
      results.failed++;
      results.errors.push({ phone, error: result.error });
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  return results;
}

/**
 * Send rainfall update SMS
 */
async function sendRainfallUpdateSMS(toPhone, areaName, rainfallMm, riskLevel) {
  const message = buildRainfallUpdateSMS(areaName, rainfallMm, riskLevel);
  return await sendSMS(toPhone, message);
}

module.exports = {
  sendSMS,
  sendFloodAlertSMS,
  sendBulkFloodAlertSMS,
  sendEvacuationSMS,
  sendCustomSMS,
  sendRainfallUpdateSMS,
};
