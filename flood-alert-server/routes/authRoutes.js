// routes/authRoutes.js
const router = require('express').Router();
const ctrl = require('../controllers/authController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.post('/register',  ctrl.register);
router.post('/login',     ctrl.login);
router.get('/profile',    authenticateToken, ctrl.getProfile);
router.put('/profile',    authenticateToken, ctrl.updateProfile);
router.get('/users',      authenticateToken, requireAdmin, ctrl.getAllUsers);

module.exports = router;
