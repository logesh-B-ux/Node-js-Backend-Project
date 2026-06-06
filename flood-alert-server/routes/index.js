// routes/index.js  — Central router combining all routes

const express = require('express');
const router = express.Router();

const locationRoutes    = require('./locationRoutes');
const rainfallRoutes    = require('./rainfallRoutes');
const predictionRoutes  = require('./predictionRoutes');
const alertRoutes       = require('./alertRoutes');
const reportRoutes      = require('./reportRoutes');
const authRoutes        = require('./authRoutes');
const weatherRoutes     = require('./weatherRoutes');

router.use('/auth',       authRoutes);
router.use('/locations',  locationRoutes);
router.use('/rainfall',   rainfallRoutes);
router.use('/flood',      predictionRoutes);
router.use('/alerts',     alertRoutes);
router.use('/reports',    reportRoutes);
router.use('/weather',    weatherRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'Flood Alert API' });
});

module.exports = router;
