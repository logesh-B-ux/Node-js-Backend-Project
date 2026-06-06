// routes/predictionRoutes.js
const router = require('express').Router();
const ctrl = require('../controllers/predictionController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/predict',                 ctrl.predictAllLocations);
router.get('/predict/:location_id',    ctrl.predictOneLocation);
router.get('/predictions/recent',      ctrl.getRecentPredictions);
router.get('/history/:location_id',    ctrl.getFloodHistory);
router.post('/history',                authenticateToken, requireAdmin, ctrl.addHistoricalFlood);

module.exports = router;
