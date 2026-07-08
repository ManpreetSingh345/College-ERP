const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leaveController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Submit leave application (Student and Faculty)
router.post('/apply', verifyToken, leaveController.applyLeave);

// Retrieve my leave application log (Student and Faculty)
router.get('/my-history', verifyToken, leaveController.getMyLeaveHistory);

// Retrieve pending leave applications awaiting approval (Admin only)
router.get('/pending', verifyToken, requireRole(['admin']), leaveController.getPendingLeaves);

// Approve/Reject leave application (Admin only)
router.put('/review/:id', verifyToken, requireRole(['admin']), leaveController.reviewLeave);

module.exports = router;
