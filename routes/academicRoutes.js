const express = require('express');
const router = express.Router();
const academicController = require('../controllers/academicController');
const { verifyToken, requireRole } = require('../controllers/authController');

// ── Branches ─────────────────────────────────────────────────────────────────
router.get('/branches', verifyToken, academicController.getBranches);
router.post('/branches', verifyToken, requireRole(['admin']), academicController.createBranch);
router.put('/branches/:id', verifyToken, requireRole(['admin']), academicController.updateBranch);
router.delete('/branches/:id', verifyToken, requireRole(['admin']), academicController.deleteBranch);

// ── Subjects ─────────────────────────────────────────────────────────────────
router.get('/subjects', verifyToken, academicController.getSubjects);
router.post('/subjects', verifyToken, requireRole(['admin']), academicController.createSubject);
router.put('/subjects/:id', verifyToken, requireRole(['admin']), academicController.updateSubject);
router.delete('/subjects/:id', verifyToken, requireRole(['admin']), academicController.deleteSubject);

// ── Timetables ────────────────────────────────────────────────────────────────
router.get('/timetable', verifyToken, academicController.getTimetables);
router.post('/timetable', verifyToken, requireRole(['admin']), academicController.createTimetable);
router.delete('/timetable/:id', verifyToken, requireRole(['admin']), academicController.deleteTimetable);

// ── Calendar ─────────────────────────────────────────────────────────────────
router.get('/calendar', verifyToken, academicController.getCalendar);
router.post('/calendar', verifyToken, requireRole(['admin']), academicController.createCalendarEvent);
router.delete('/calendar/:id', verifyToken, requireRole(['admin']), academicController.deleteCalendarEvent);

// ── Promotion ────────────────────────────────────────────────────────────────
router.post('/admin/promote-semester', verifyToken, requireRole(['admin']), academicController.promoteSemester);

module.exports = router;
