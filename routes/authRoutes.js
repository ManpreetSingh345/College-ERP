const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Destructure middlewares for ease of use
const { verifyToken, requireRole } = authController;

// Public routes
router.post('/login', authController.login);

// Protected routes (any authenticated user)
router.get('/me', verifyToken, authController.getMe);
router.get('/faculties', verifyToken, authController.getFaculties);
router.get('/students', verifyToken, authController.getStudents);

// Admin-only routes
router.post('/register-faculty', verifyToken, requireRole(['admin']), authController.registerFaculty);
router.post('/register-student', verifyToken, requireRole(['admin']), authController.registerStudent);
router.delete('/users/:id', verifyToken, requireRole(['admin']), authController.deleteUser);
router.get('/admin/audit-logs', verifyToken, requireRole(['admin']), authController.getAuditLogs);

module.exports = router;
