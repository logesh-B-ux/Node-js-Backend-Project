// controllers/reportController.js
const db = require('../config/db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// -------------------------------------------------------
// Multer file upload configuration
// -------------------------------------------------------
const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'report-' + unique + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) cb(null, true);
  else cb(new Error('Only image files are allowed'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB) || 5) * 1024 * 1024 },
});

// -------------------------------------------------------
// GET /api/reports
// -------------------------------------------------------
async function getAllReports(req, res) {
  try {
    const { verified, limit = 50 } = req.query;
    let query = 'SELECT * FROM citizen_reports';
    const params = [];

    if (verified !== undefined) {
      query += ' WHERE is_verified = ?';
      params.push(verified === 'true' ? 1 : 0);
    }
    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(parseInt(limit));

    const [rows] = await db.execute(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('getAllReports error:', error);
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// -------------------------------------------------------
// GET /api/reports/:id
// -------------------------------------------------------
async function getReportById(req, res) {
  try {
    const [rows] = await db.execute('SELECT * FROM citizen_reports WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Report not found' });
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// -------------------------------------------------------
// POST /api/reports  — submit flood report
// -------------------------------------------------------
async function createReport(req, res) {
  try {
    const { user_name, user_email, location, latitude, longitude, water_level, description } = req.body;

    if (!user_name || !location || !water_level) {
      return res.status(400).json({ success: false, message: 'user_name, location, and water_level are required' });
    }

    const image_url = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await db.execute(
      `INSERT INTO citizen_reports (user_name, user_email, location, latitude, longitude, image_url, water_level, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [user_name, user_email || null, location, latitude || null, longitude || null, image_url, water_level, description || null]
    );

    res.status(201).json({
      success: true,
      message: 'Flood report submitted successfully',
      reportId: result.insertId,
      imageUrl: image_url,
    });
  } catch (error) {
    console.error('createReport error:', error);
    res.status(500).json({ success: false, message: 'Error saving report', error: error.message });
  }
}

// -------------------------------------------------------
// PUT /api/reports/:id/verify  — admin verifies report
// -------------------------------------------------------
async function verifyReport(req, res) {
  try {
    await db.execute(
      'UPDATE citizen_reports SET is_verified = 1, verified_by = ? WHERE id = ?',
      [req.user?.id || null, req.params.id]
    );
    res.json({ success: true, message: 'Report verified' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

// -------------------------------------------------------
// DELETE /api/reports/:id  — admin deletes report
// -------------------------------------------------------
async function deleteReport(req, res) {
  try {
    const [rows] = await db.execute('SELECT image_url FROM citizen_reports WHERE id = ?', [req.params.id]);
    if (rows.length && rows[0].image_url) {
      const filePath = path.join(__dirname, '..', rows[0].image_url);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await db.execute('DELETE FROM citizen_reports WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Report deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

module.exports = { getAllReports, getReportById, createReport, verifyReport, deleteReport, upload };
