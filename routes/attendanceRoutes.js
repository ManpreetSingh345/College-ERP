const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Submit attendance sheet (Faculty or Admin only)
router.post('/', verifyToken, requireRole(['faculty', 'admin']), attendanceController.submitAttendance);

// Get student-summary statistics for logged-in student (Student only)
router.get('/student-summary', verifyToken, requireRole(['student']), attendanceController.getStudentSummary);

// Get student attendance logs (Student, Faculty, or Admin)
// Extra check: Students can only view their own statistics, while faculty/admin can view any student
router.get('/student/:studentId', verifyToken, (req, res, next) => {
  if (req.user.role === 'student' && req.user.id !== req.params.studentId) {
    return res.status(403).json({ message: 'Forbidden. Students can only access their own attendance logs.' });
  }
  next();
}, attendanceController.getStudentAttendance);

// Get attendance history for a course (Faculty or Admin only)
router.get('/course/:courseCode', verifyToken, requireRole(['faculty', 'admin']), attendanceController.getCourseAttendance);

// Get student attendance analytics (Student, Faculty, or Admin)
router.get('/analytics/:studentId', verifyToken, (req, res, next) => {
  if (req.user.role === 'student' && req.user.id !== req.params.studentId) {
    return res.status(403).json({ message: 'Forbidden. Students can only access their own analytics.' });
  }
  next();
}, attendanceController.getStudentAttendanceAnalytics);

module.exports = router;
