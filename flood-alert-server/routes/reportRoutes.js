// routes/reportRoutes.js
const router = require('express').Router();
const { getAllReports, getReportById, createReport, verifyReport, deleteReport, upload } = require('../controllers/reportController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/',         getAllReports);
router.get('/:id',      getReportById);
router.post('/',        upload.single('image'), createReport);
router.put('/:id/verify', authenticateToken, requireAdmin, verifyReport);
router.delete('/:id',   authenticateToken, requireAdmin, deleteReport);

module.exports = router;
