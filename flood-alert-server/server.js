// server.js
// ============================================================
// FLOOD ALERT SYSTEM — Main Express Server
// ============================================================

require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const helmet   = require('helmet');
const morgan   = require('morgan');
const path     = require('path');

const routes          = require('./routes/index');
const { startAllSchedulers } = require('./utils/scheduler');

const app  = express();
const PORT = process.env.PORT || 5000;

// -------------------------------------------------------
// Security & Middleware
// -------------------------------------------------------
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// -------------------------------------------------------
// Static file serving (uploaded images)
// -------------------------------------------------------
app.use('/uploads', express.static(path.join(__dirname, process.env.UPLOAD_DIR || 'uploads')));

// -------------------------------------------------------
// API Routes
// -------------------------------------------------------
app.use('/api', routes);

// Root
app.get('/', (req, res) => {
  res.json({
    message: '🌊 Flood Alert System API is running',
    version: '1.0.0',
    docs: '/api/health',
    endpoints: [
      'GET  /api/health',
      'POST /api/auth/register',
      'POST /api/auth/login',
      'GET  /api/locations',
      'GET  /api/rainfall',
      'GET  /api/flood/predict',
      'GET  /api/alerts',
      'POST /api/alerts',
      'GET  /api/reports',
      'POST /api/reports',
      'GET  /api/weather/current',
    ],
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.url} not found` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err.stack);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ success: false, message: 'File too large. Max size is 5MB.' });
  }
  res.status(500).json({ success: false, message: err.message || 'Internal server error' });
});

// -------------------------------------------------------
// Start Server
// -------------------------------------------------------
app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║    🌊 FLOOD ALERT SYSTEM SERVER STARTED      ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log(`\n🚀 Server running at:  http://localhost:${PORT}`);
  console.log(`📡 API base URL:       http://localhost:${PORT}/api`);
  console.log(`🌡️  Environment:        ${process.env.NODE_ENV || 'development'}`);
  console.log(`📧 Email service:      ${process.env.EMAIL_USER ? '✅ Configured' : '⚠️  Not configured'}`);
  console.log(`📱 Twilio SMS:         ${process.env.TWILIO_ACCOUNT_SID && !process.env.TWILIO_ACCOUNT_SID.startsWith('your_') ? '✅ Configured' : '⚠️  Not configured'}`);
  console.log(`🌤️  OpenWeather API:    ${process.env.OPENWEATHER_API_KEY && !process.env.OPENWEATHER_API_KEY.startsWith('your_') ? '✅ Configured' : '⚠️  Using mock data'}`);
  console.log('\n📅 Starting background schedulers...');

  // Start cron schedulers
  startAllSchedulers();
});

module.exports = app;
