// routes/rainfallRoutes.js
const router = require('express').Router();
const ctrl = require('../controllers/rainfallController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/',                   ctrl.getAllRainfall);
router.get('/latest',             ctrl.getLatestRainfall);
router.get('/chart/:location_id', ctrl.getRainfallChartData);
router.post('/',                  authenticateToken, requireAdmin, ctrl.addRainfallData);
router.post('/fetch-weather',     authenticateToken, requireAdmin, ctrl.fetchAndStoreWeatherData);

module.exports = router;
