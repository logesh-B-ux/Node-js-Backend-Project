// utils/floodPredictor.js
// Core Flood Risk Prediction Algorithm

/**
 * Calculate flood risk score based on multiple factors
 *
 * Formula:
 * Flood Risk Score = Rainfall Intensity Factor
 *                 + Historical Flood Frequency Factor
 *                 + Low Elevation Factor
 *                 - Drainage Capacity Factor
 *
 * Score 0-3   => Low Risk    (Green)
 * Score 4-6   => Medium Risk (Yellow)
 * Score 7+    => High Risk   (Red)
 */

// -------------------------------------------------------
// Factor Calculators
// -------------------------------------------------------

/**
 * Rainfall Intensity Factor (0-4)
 * Based on mm/hour rainfall
 */
function getRainfallFactor(rainfallMm) {
  if (rainfallMm >= 100) return 4.0;
  if (rainfallMm >= 75)  return 3.5;
  if (rainfallMm >= 50)  return 3.0;
  if (rainfallMm >= 35)  return 2.5;
  if (rainfallMm >= 25)  return 2.0;
  if (rainfallMm >= 15)  return 1.5;
  if (rainfallMm >= 7.5) return 1.0;
  if (rainfallMm >= 2.5) return 0.5;
  return 0;
}

/**
 * Historical Flood Frequency Factor (0-3)
 * Based on number of flood events in recent years
 */
function getHistoricalFactor(floodFrequency) {
  if (floodFrequency >= 10) return 3.0;
  if (floodFrequency >= 7)  return 2.5;
  if (floodFrequency >= 5)  return 2.0;
  if (floodFrequency >= 3)  return 1.5;
  if (floodFrequency >= 2)  return 1.0;
  if (floodFrequency >= 1)  return 0.5;
  return 0;
}

/**
 * Elevation Factor (0-3)
 * Lower elevation = higher risk
 * Elevation in meters above sea level
 */
function getElevationFactor(elevationMeters) {
  if (elevationMeters <= 1)   return 3.0;
  if (elevationMeters <= 2)   return 2.5;
  if (elevationMeters <= 3)   return 2.0;
  if (elevationMeters <= 5)   return 1.5;
  if (elevationMeters <= 8)   return 1.0;
  if (elevationMeters <= 12)  return 0.5;
  return 0;
}

/**
 * Drainage Capacity Factor (0-3) — this REDUCES risk
 * Higher drainage = lower flood risk
 * Drainage capacity in mm/hour
 */
function getDrainageReductionFactor(drainageCapacityMmPerHour) {
  if (drainageCapacityMmPerHour >= 40) return 3.0;
  if (drainageCapacityMmPerHour >= 30) return 2.5;
  if (drainageCapacityMmPerHour >= 25) return 2.0;
  if (drainageCapacityMmPerHour >= 20) return 1.5;
  if (drainageCapacityMmPerHour >= 15) return 1.0;
  if (drainageCapacityMmPerHour >= 10) return 0.5;
  return 0;
}

/**
 * Determine risk level from score
 */
function getRiskLevel(score) {
  if (score >= 7) return 'high';
  if (score >= 4) return 'medium';
  return 'low';
}

// -------------------------------------------------------
// Main Prediction Function
// -------------------------------------------------------

/**
 * Calculate flood risk for a location
 *
 * @param {Object} params
 * @param {number} params.rainfallMm - Current rainfall in mm/hr
 * @param {number} params.elevation - Elevation in meters
 * @param {number} params.drainageCapacity - Drainage capacity in mm/hr
 * @param {number} params.historicalFloodCount - Number of historical flood events
 * @param {number} [params.hoursAhead=1] - Prediction horizon (1-6 hours)
 * @returns {Object} Prediction result
 */
function calculateFloodRisk(params) {
  const {
    rainfallMm = 0,
    elevation = 5,
    drainageCapacity = 20,
    historicalFloodCount = 0,
    hoursAhead = 1,
  } = params;

  // Calculate individual factors
  const rainfallFactor    = getRainfallFactor(rainfallMm);
  const historicalFactor  = getHistoricalFactor(historicalFloodCount);
  const elevationFactor   = getElevationFactor(elevation);
  const drainageFactor    = getDrainageReductionFactor(drainageCapacity);

  // Degradation factor: risk increases slightly further ahead in time
  // because conditions may worsen (1.0 to 1.3 multiplier for 1-6 hrs)
  const timeDegradation = 1 + (hoursAhead - 1) * 0.05;

  // Base score calculation
  const baseScore = (rainfallFactor + historicalFactor + elevationFactor - drainageFactor);

  // Apply time degradation and clamp to 0-10
  const rawScore = baseScore * timeDegradation;
  const finalScore = Math.min(10, Math.max(0, parseFloat(rawScore.toFixed(2))));

  const riskLevel = getRiskLevel(finalScore);

  return {
    riskScore: finalScore,
    riskLevel,
    factors: {
      rainfallFactor: parseFloat(rainfallFactor.toFixed(2)),
      historicalFactor: parseFloat(historicalFactor.toFixed(2)),
      elevationFactor: parseFloat(elevationFactor.toFixed(2)),
      drainageFactor: parseFloat(drainageFactor.toFixed(2)),
      timeDegradation: parseFloat(timeDegradation.toFixed(3)),
    },
    inputs: { rainfallMm, elevation, drainageCapacity, historicalFloodCount, hoursAhead },
    timestamp: new Date().toISOString(),
  };
}

/**
 * Generate 1-6 hour predictions for a location
 */
function generateHourlyPredictions(params) {
  const predictions = [];
  for (let hour = 1; hour <= 6; hour++) {
    const prediction = calculateFloodRisk({ ...params, hoursAhead: hour });
    const predictedTime = new Date();
    predictedTime.setHours(predictedTime.getHours() + hour);
    predictions.push({
      hoursAhead: hour,
      predictedTime: predictedTime.toISOString(),
      ...prediction,
    });
  }
  return predictions;
}

/**
 * Get alert message based on risk level
 */
function getAlertMessage(locationName, riskLevel, riskScore) {
  const messages = {
    high: `🔴 URGENT FLOOD WARNING: ${locationName} is at HIGH flood risk (score: ${riskScore}/10). Immediate evacuation advised. Avoid all travel in the area. Contact emergency services at 1078.`,
    medium: `🟡 FLOOD WATCH: ${locationName} is at MEDIUM flood risk (score: ${riskScore}/10). Stay alert, avoid low-lying areas, and be ready to evacuate if conditions worsen.`,
    low: `🟢 FLOOD ADVISORY: ${locationName} has LOW flood risk (score: ${riskScore}/10). Current conditions are manageable. Continue monitoring updates.`,
  };
  return messages[riskLevel] || messages.low;
}

module.exports = {
  calculateFloodRisk,
  generateHourlyPredictions,
  getRainfallFactor,
  getHistoricalFactor,
  getElevationFactor,
  getDrainageReductionFactor,
  getRiskLevel,
  getAlertMessage,
};
