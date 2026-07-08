const express = require('express');
const router = express.Router();
const noticeController = require('../controllers/noticeController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Post a notice (Admin or Faculty only)
router.post('/', verifyToken, requireRole(['admin', 'faculty']), noticeController.postNotice);

// Get active notices for the logged-in user (All roles)
router.get('/active', verifyToken, noticeController.getActiveNotices);

// Delete a notice (Admin only)
router.delete('/:id', verifyToken, requireRole(['admin']), noticeController.deleteNotice);

module.exports = router;
