const express = require('express');
const router = express.Router();
const markController = require('../controllers/markController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Submit/Update single mark (Faculty only)
router.post('/', verifyToken, requireRole(['faculty']), markController.submitMark);

// Submit marks in bulk (Faculty only)
router.post('/bulk', verifyToken, requireRole(['faculty']), markController.submitMarksBulk);

// Get admin aggregated reports (Admin only)
router.get('/admin-report', verifyToken, requireRole(['admin']), markController.getAdminReport);

// Get student grades scorecard (Student, Faculty, or Admin)
// Extra check: Students can only view their own grade report, while faculty/admin can view any student
router.get('/student/:studentId', verifyToken, (req, res, next) => {
  if (req.user.role === 'student' && req.user.id !== req.params.studentId) {
    return res.status(403).json({ message: 'Forbidden. Students can only access their own grade report.' });
  }
  next();
}, markController.getStudentMarks);

module.exports = router;
