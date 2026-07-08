const express = require('express');
const router = express.Router();
const materialController = require('../controllers/materialController');
const { verifyToken, requireRole } = require('../controllers/authController');

// Upload study material file (Faculty only)
router.post(
  '/upload',
  verifyToken,
  requireRole(['faculty']),
  materialController.upload.single('file'),
  materialController.uploadMaterial
);

// Get study E-Resources by subject ID (Faculty and Students)
router.get('/:subjectId', verifyToken, materialController.getMaterialsBySubject);

module.exports = router;
