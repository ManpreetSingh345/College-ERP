const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Mark = require('../models/Mark');
const User = require('../models/User');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure directories exist on load
const assignDir = path.join(__dirname, '../public/uploads/assignments');
const subDir = path.join(__dirname, '../public/uploads/submissions');
if (!fs.existsSync(assignDir)) fs.mkdirSync(assignDir, { recursive: true });
if (!fs.existsSync(subDir)) fs.mkdirSync(subDir, { recursive: true });

// Multer Storage Configuration
const assignStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, assignDir),
  filename: (req, file, cb) => cb(null, 'assign-' + Date.now() + path.extname(file.originalname))
});

const subStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, subDir),
  filename: (req, file, cb) => cb(null, 'sub-' + Date.now() + path.extname(file.originalname))
});

exports.uploadAssignMiddleware = multer({ storage: assignStorage });
exports.uploadSubMiddleware = multer({ storage: subStorage });

// 1. Create Assignment (Faculty Only)
exports.createAssignment = async (req, res) => {
  try {
    const { title, description, dueDate, maxMarks, subjectId } = req.body;
    if (!title || !description || !dueDate || !maxMarks || !subjectId) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    const assignment = new Assignment({
      title,
      description,
      dueDate: new Date(dueDate),
      maxMarks: Number(maxMarks),
      subjectId,
      facultyId: req.user.id,
      attachmentPath: req.file ? '/uploads/assignments/' + req.file.filename : ''
    });

    await assignment.save();
    return res.status(201).json({ message: 'Assignment created successfully.', assignment });
  } catch (error) {
    console.error('Create assignment error:', error);
    return res.status(500).json({ message: 'Error creating assignment.' });
  }
};

// 2. Submit Assignment (Student Only)
exports.submitAssignment = async (req, res) => {
  try {
    const assignmentId = req.params.id;
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded.' });
    }

    // Verify assignment exists
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });

    // Check if student already submitted (update if exists, or create new)
    let submission = await Submission.findOne({ assignmentId, studentId: req.user.id });
    if (submission) {
      // Remove old file
      const oldPath = path.join(__dirname, '../public', submission.filePath);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (e) { console.error('Unlink failed:', e); }
      }
      submission.filePath = '/uploads/submissions/' + req.file.filename;
      submission.submissionDate = new Date();
      submission.status = 'Pending';
      submission.obtainedMarks = null;
      submission.remarks = '';
      await submission.save();
    } else {
      submission = new Submission({
        assignmentId,
        studentId: req.user.id,
        filePath: '/uploads/submissions/' + req.file.filename,
        submissionDate: new Date()
      });
      await submission.save();
    }

    return res.status(201).json({ message: 'Assignment submitted successfully.', submission });
  } catch (error) {
    console.error('Submit assignment error:', error);
    return res.status(500).json({ message: 'Error submitting assignment.' });
  }
};

// 3. Grade Submission (Faculty Only - Syncs with Mark schema)
exports.gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { obtainedMarks, remarks } = req.body;

    if (obtainedMarks === undefined) {
      return res.status(400).json({ message: 'obtainedMarks is required.' });
    }

    const submission = await Submission.findById(submissionId).populate('assignmentId');
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });

    // Enforce obtainedMarks <= maxMarks
    if (Number(obtainedMarks) > submission.assignmentId.maxMarks) {
      return res.status(400).json({ message: `Score cannot exceed maximum marks (${submission.assignmentId.maxMarks}).` });
    }

    // Update submission
    submission.obtainedMarks = Number(obtainedMarks);
    submission.remarks = remarks || '';
    submission.status = 'Evaluated';
    await submission.save();

    // Find student details to get semester for Marks schema
    const student = await User.findById(submission.studentId);
    if (student) {
      // Create or Update corresponding Mark sheet entry
      await Mark.findOneAndUpdate(
        {
          studentId: submission.studentId,
          subjectId: submission.assignmentId.subjectId,
          evaluationType: 'Assignment'
        },
        {
          semester: student.semester,
          score: Number(obtainedMarks),
          maxScore: submission.assignmentId.maxMarks
        },
        { new: true, upsert: true }
      );
    }

    return res.status(200).json({ message: 'Submission graded and marks synchronized.', submission });
  } catch (error) {
    console.error('Grade submission error:', error);
    return res.status(500).json({ message: 'Error grading submission.' });
  }
};

// 4. Get Assignments by Subject
exports.getAssignmentsBySubject = async (req, res) => {
  try {
    const { subjectId } = req.params;
    const assignments = await Assignment.find({ subjectId }).sort({ dueDate: 1 });
    
    // For student requests, check if they have submitted already
    const processedAssignments = await Promise.all(assignments.map(async (assign) => {
      const submission = await Submission.findOne({ assignmentId: assign._id, studentId: req.user.id });
      return {
        ...assign.toObject(),
        mySubmission: submission
      };
    }));

    return res.status(200).json(processedAssignments);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving assignments.' });
  }
};

// 5. Get Submissions for an Assignment (Faculty Only)
exports.getSubmissions = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const submissions = await Submission.find({ assignmentId })
      .populate('studentId', 'name email rollNumber semester')
      .sort({ submissionDate: -1 });
    return res.status(200).json(submissions);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving submissions.' });
  }
};
