// controllers/rainfallController.js
const db = require('../config/db');
const { fetchCurrentWeather } = require('../utils/weatherService');

// GET /api/rainfall
async function getAllRainfall(req, res) {
  try {
    const { location_id, limit = 50, hours = 24 } = req.query;
    let query = `
      SELECT r.*, l.area_name, l.latitude, l.longitude
      FROM rainfall_data r
      JOIN locations l ON r.location_id = l.id
      WHERE r.timestamp >= DATE_SUB(NOW(), INTERVAL ? HOUR)
    `;
    const params = [parseInt(hours)];

    if (location_id) {
      query += ' AND r.location_id = ?';
      params.push(location_id);
    }
    query += ' ORDER BY r.timestamp DESC LIMIT ?';
    params.push(parseInt(limit));

    const [rows] = await db.execute(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('getAllRainfall error:', error);
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// GET /api/rainfall/latest
async function getLatestRainfall(req, res) {
  try {
    const [rows] = await db.execute(`
      SELECT r.*, l.area_name, l.latitude, l.longitude
      FROM rainfall_data r
      JOIN locations l ON r.location_id = l.id
      INNER JOIN (
        SELECT location_id, MAX(timestamp) as max_ts
        FROM rainfall_data
        GROUP BY location_id
      ) latest ON r.location_id = latest.location_id AND r.timestamp = latest.max_ts
      ORDER BY r.rainfall_mm DESC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// POST /api/rainfall  (manual entry by admin)
async function addRainfallData(req, res) {
  const { location_id, rainfall_mm, humidity, temperature, wind_speed, source } = req.body;
  if (!location_id || rainfall_mm == null) {
    return res.status(400).json({ success: false, message: 'location_id and rainfall_mm are required' });
  }
  try {
    const [result] = await db.execute(
      'INSERT INTO rainfall_data (location_id, rainfall_mm, humidity, temperature, wind_speed, source) VALUES (?, ?, ?, ?, ?, ?)',
      [location_id, rainfall_mm, humidity || null, temperature || null, wind_speed || null, source || 'manual']
    );
    res.status(201).json({ success: true, message: 'Rainfall data added', insertId: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// POST /api/rainfall/fetch-weather  (fetch from OpenWeatherMap and store)
async function fetchAndStoreWeatherData(req, res) {
  try {
    const [locations] = await db.execute('SELECT id, area_name, city FROM locations');
    const results = [];

    for (const location of locations) {
      const weather = await fetchCurrentWeather(location.city || 'Chennai');
      if (weather.success) {
        await db.execute(
          'INSERT INTO rainfall_data (location_id, rainfall_mm, humidity, temperature, wind_speed, source) VALUES (?, ?, ?, ?, ?, ?)',
          [location.id, weather.rainfall_mm, weather.humidity, weather.temperature, weather.wind_speed, 'api']
        );
        results.push({ location: location.area_name, ...weather });
      }
    }

    res.json({
      success: true,
      message: `Weather data fetched and stored for ${results.length} locations`,
      data: results,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching weather data', error: error.message });
  }
}

// GET /api/rainfall/chart/:location_id  (for Chart.js)
async function getRainfallChartData(req, res) {
  try {
    const [rows] = await db.execute(
      `SELECT rainfall_mm, temperature, humidity, timestamp
       FROM rainfall_data
       WHERE location_id = ? AND timestamp >= DATE_SUB(NOW(), INTERVAL 48 HOUR)
       ORDER BY timestamp ASC`,
      [req.params.location_id]
    );

    const labels     = rows.map(r => new Date(r.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    const rainfall   = rows.map(r => parseFloat(r.rainfall_mm));
    const humidity   = rows.map(r => parseFloat(r.humidity));
    const temperature = rows.map(r => parseFloat(r.temperature));

    res.json({ success: true, data: { labels, rainfall, humidity, temperature } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

module.exports = { getAllRainfall, getLatestRainfall, addRainfallData, fetchAndStoreWeatherData, getRainfallChartData };
