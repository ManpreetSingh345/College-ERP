const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  submissionDate: {
    type: Date,
    default: Date.now,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  obtainedMarks: {
    type: Number,
    default: null
  },
  remarks: {
    type: String,
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['Pending', 'Evaluated'],
    default: 'Pending',
    required: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Submission', submissionSchema);
