// routes/locationRoutes.js
const router = require('express').Router();
const ctrl = require('../controllers/locationController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/',     ctrl.getAllLocations);
router.get('/:id',  ctrl.getLocationById);
router.post('/',    authenticateToken, requireAdmin, ctrl.createLocation);
router.put('/:id',  authenticateToken, requireAdmin, ctrl.updateLocation);
router.delete('/:id', authenticateToken, requireAdmin, ctrl.deleteLocation);

module.exports = router;
