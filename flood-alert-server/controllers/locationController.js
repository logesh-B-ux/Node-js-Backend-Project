// controllers/locationController.js
const db = require('../config/db');

// GET /api/locations
async function getAllLocations(req, res) {
  try {
    const [rows] = await db.execute('SELECT * FROM locations ORDER BY area_name ASC');
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('getAllLocations error:', error);
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// GET /api/locations/:id
async function getLocationById(req, res) {
  try {
    const [rows] = await db.execute('SELECT * FROM locations WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Location not found' });
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// POST /api/locations
async function createLocation(req, res) {
  const { area_name, latitude, longitude, elevation, drainage_capacity, district, city, state } = req.body;
  if (!area_name || !latitude || !longitude || elevation == null || !drainage_capacity) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }
  try {
    const [result] = await db.execute(
      'INSERT INTO locations (area_name, latitude, longitude, elevation, drainage_capacity, district, city, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [area_name, latitude, longitude, elevation, drainage_capacity, district || null, city || 'Chennai', state || 'Tamil Nadu']
    );
    const [newLocation] = await db.execute('SELECT * FROM locations WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Location created', data: newLocation[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// PUT /api/locations/:id
async function updateLocation(req, res) {
  const { area_name, latitude, longitude, elevation, drainage_capacity, district, city, state } = req.body;
  try {
    await db.execute(
      'UPDATE locations SET area_name=?, latitude=?, longitude=?, elevation=?, drainage_capacity=?, district=?, city=?, state=? WHERE id=?',
      [area_name, latitude, longitude, elevation, drainage_capacity, district, city, state, req.params.id]
    );
    res.json({ success: true, message: 'Location updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// DELETE /api/locations/:id
async function deleteLocation(req, res) {
  try {
    await db.execute('DELETE FROM locations WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Location deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

module.exports = { getAllLocations, getLocationById, createLocation, updateLocation, deleteLocation };
