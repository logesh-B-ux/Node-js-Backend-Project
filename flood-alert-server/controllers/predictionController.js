// controllers/predictionController.js
const db = require('../config/db');
const { calculateFloodRisk, generateHourlyPredictions, getAlertMessage } = require('../utils/floodPredictor');

// GET /api/flood/predict  — predict for all locations
async function predictAllLocations(req, res) {
  try {
    const [locations] = await db.execute('SELECT * FROM locations');
    const predictions = [];

    for (const location of locations) {
      // Get latest rainfall for this location
      const [rainfallRows] = await db.execute(
        'SELECT rainfall_mm FROM rainfall_data WHERE location_id = ? ORDER BY timestamp DESC LIMIT 1',
        [location.id]
      );
      const rainfallMm = rainfallRows.length ? parseFloat(rainfallRows[0].rainfall_mm) : 0;

      // Get historical flood count
      const [histRows] = await db.execute(
        'SELECT COUNT(*) as count FROM historical_floods WHERE location_id = ?',
        [location.id]
      );
      const floodFrequency = histRows[0].count;

      // Generate 1-6 hour predictions
      const hourlyPredictions = generateHourlyPredictions({
        rainfallMm,
        elevation: parseFloat(location.elevation),
        drainageCapacity: parseFloat(location.drainage_capacity),
        historicalFloodCount: floodFrequency,
      });

      // Save predictions to DB (current hour)
      const mainPrediction = hourlyPredictions[0]; // 1-hour ahead
      await db.execute(
        `INSERT INTO flood_predictions (location_id, risk_score, risk_level, rainfall_intensity,
         elevation_factor, drainage_factor, historical_factor, predicted_time, hours_ahead)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          location.id,
          mainPrediction.riskScore,
          mainPrediction.riskLevel,
          rainfallMm,
          mainPrediction.factors.elevationFactor,
          mainPrediction.factors.drainageFactor,
          mainPrediction.factors.historicalFactor,
          new Date(mainPrediction.predictedTime),
          1,
        ]
      );

      predictions.push({
        location: {
          id: location.id,
          area_name: location.area_name,
          latitude: location.latitude,
          longitude: location.longitude,
        },
        currentRainfall: rainfallMm,
        hourlyPredictions,
        alertMessage: getAlertMessage(location.area_name, mainPrediction.riskLevel, mainPrediction.riskScore),
      });
    }

    res.json({ success: true, count: predictions.length, data: predictions, generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error('predictAllLocations error:', error);
    res.status(500).json({ success: false, message: 'Prediction error', error: error.message });
  }
}

// GET /api/flood/predict/:location_id  — predict for one location
async function predictOneLocation(req, res) {
  try {
    const locationId = req.params.location_id;
    const [locations] = await db.execute('SELECT * FROM locations WHERE id = ?', [locationId]);
    if (!locations.length) return res.status(404).json({ success: false, message: 'Location not found' });

    const location = locations[0];

    const [rainfallRows] = await db.execute(
      'SELECT rainfall_mm FROM rainfall_data WHERE location_id = ? ORDER BY timestamp DESC LIMIT 1',
      [locationId]
    );
    const rainfallMm = rainfallRows.length ? parseFloat(rainfallRows[0].rainfall_mm) : 0;

    const [histRows] = await db.execute(
      'SELECT COUNT(*) as count FROM historical_floods WHERE location_id = ?',
      [locationId]
    );
    const floodFrequency = histRows[0].count;

    const hourlyPredictions = generateHourlyPredictions({
      rainfallMm,
      elevation: parseFloat(location.elevation),
      drainageCapacity: parseFloat(location.drainage_capacity),
      historicalFloodCount: floodFrequency,
    });

    // Get evacuation routes for this location
    const [routes] = await db.execute(
      'SELECT * FROM evacuation_routes WHERE location_id = ? AND is_safe = 1',
      [locationId]
    );

    const mainPred = hourlyPredictions[0];
    res.json({
      success: true,
      data: {
        location: {
          id: location.id,
          area_name: location.area_name,
          latitude: location.latitude,
          longitude: location.longitude,
          elevation: location.elevation,
          drainage_capacity: location.drainage_capacity,
        },
        currentRainfall: rainfallMm,
        hourlyPredictions,
        evacuationRoutes: routes,
        alertMessage: getAlertMessage(location.area_name, mainPred.riskLevel, mainPred.riskScore),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Prediction error', error: error.message });
  }
}

// GET /api/flood/history/:location_id
async function getFloodHistory(req, res) {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM historical_floods WHERE location_id = ? ORDER BY flood_date DESC',
      [req.params.location_id]
    );
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// POST /api/flood/history  (admin add historical data)
async function addHistoricalFlood(req, res) {
  const { location_id, flood_date, flood_severity, rainfall_mm, flood_duration_hours, damage_description } = req.body;
  if (!location_id || !flood_date || !flood_severity) {
    return res.status(400).json({ success: false, message: 'Required fields missing' });
  }
  try {
    const [result] = await db.execute(
      'INSERT INTO historical_floods (location_id, flood_date, flood_severity, rainfall_mm, flood_duration_hours, damage_description) VALUES (?, ?, ?, ?, ?, ?)',
      [location_id, flood_date, flood_severity, rainfall_mm, flood_duration_hours, damage_description]
    );
    res.status(201).json({ success: true, message: 'Historical flood data added', insertId: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// GET /api/flood/predictions/recent
async function getRecentPredictions(req, res) {
  try {
    const [rows] = await db.execute(`
      SELECT fp.*, l.area_name, l.latitude, l.longitude
      FROM flood_predictions fp
      JOIN locations l ON fp.location_id = l.id
      WHERE fp.created_at >= DATE_SUB(NOW(), INTERVAL 3 HOUR)
      ORDER BY fp.risk_score DESC, fp.created_at DESC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

module.exports = { predictAllLocations, predictOneLocation, getFloodHistory, addHistoricalFlood, getRecentPredictions };
