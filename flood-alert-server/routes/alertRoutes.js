// routes/alertRoutes.js
const router = require('express').Router();
const ctrl = require('../controllers/alertController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/',                     ctrl.getAllAlerts);
router.get('/log',                  authenticateToken, requireAdmin, ctrl.getAlertLog);
router.get('/:id',                  ctrl.getAlertById);
router.post('/',                    authenticateToken, requireAdmin, ctrl.createAlert);
router.post('/send-custom',         authenticateToken, requireAdmin, ctrl.sendCustomAlert);
router.post('/auto-check',          authenticateToken, requireAdmin, ctrl.autoCheckAndAlert);
router.put('/:id/deactivate',       authenticateToken, requireAdmin, ctrl.deactivateAlert);

module.exports = router;
