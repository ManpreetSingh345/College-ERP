const Material = require('../models/Material');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../public/uploads/materials');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'file-' + uniqueSuffix + ext);
  }
});

// Multer Upload Middleware
exports.upload = multer({
  storage: storage,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB file size limit
});

// 1. Upload E-Resource (Faculty Only)
exports.uploadMaterial = async (req, res) => {
  try {
    const { title, category, subjectId } = req.body;

    if (!title || !category || !subjectId) {
      return res.status(400).json({ message: 'Title, category, and subjectId are required.' });
    }

    const validCategories = ['Notes', 'PDF Files', 'PPTs', 'Assignments', 'Videos'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ message: `Category must be one of: ${validCategories.join(', ')}` });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded.' });
    }

    const material = new Material({
      title,
      category,
      subjectId,
      uploadedBy: req.user.id,
      filePath: '/uploads/materials/' + req.file.filename
    });

    await material.save();

    return res.status(201).json({
      message: 'E-Resource uploaded successfully.',
      material
    });
  } catch (error) {
    console.error('Upload E-Resource error:', error);
    return res.status(500).json({ message: 'Server error during E-Resource upload.' });
  }
};

// 2. Get E-Resources by Subject ID (Students and Faculty)
exports.getMaterialsBySubject = async (req, res) => {
  try {
    const { subjectId } = req.params;

    if (!subjectId) {
      return res.status(400).json({ message: 'Subject ID is required.' });
    }

    const materials = await Material.find({ subjectId })
      .populate('uploadedBy', 'name email')
      .sort({ uploadDate: -1 });

    return res.status(200).json(materials);
  } catch (error) {
    console.error('Get E-Resources error:', error);
    return res.status(500).json({ message: 'Server error retrieving E-Resources list.' });
  }
};
