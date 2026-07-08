const express = require('express');
const router = express.Router();
const datesheetController = require('../controllers/datesheetController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Create exam schedule (Admin or Faculty only)
router.post('/', verifyToken, requireRole(['admin', 'faculty']), datesheetController.createExam);

// Get all exam schedules (All authenticated roles)
router.get('/', verifyToken, datesheetController.getDatesheet);

// Delete exam schedule (Admin only)
router.delete('/:id', verifyToken, requireRole(['admin']), datesheetController.deleteExam);

module.exports = router;
