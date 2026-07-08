const express = require('express');
const router = express.Router();
const assignmentController = require('../controllers/assignmentController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Post homework task (Faculty only)
router.post(
  '/',
  verifyToken,
  requireRole(['faculty']),
  assignmentController.uploadAssignMiddleware.single('file'),
  assignmentController.createAssignment
);

// Turn in homework submission (Student only)
router.post(
  '/submit/:id',
  verifyToken,
  requireRole(['student']),
  assignmentController.uploadSubMiddleware.single('file'),
  assignmentController.submitAssignment
);

// Grade submission (Faculty only)
router.put(
  '/grade/:submissionId',
  verifyToken,
  requireRole(['faculty']),
  assignmentController.gradeSubmission
);

// Fetch assignments list for a subject (Faculty and Students)
router.get('/subject/:subjectId', verifyToken, assignmentController.getAssignmentsBySubject);

// Fetch submissions for a specific assignment task (Faculty only)
router.get('/submissions/:assignmentId', verifyToken, requireRole(['faculty']), assignmentController.getSubmissions);

module.exports = router;
