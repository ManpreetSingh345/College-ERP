const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    required: true,
    enum: ['admin', 'faculty', 'student']
  },
  // Faculty only fields
  department: {
    type: String,
    trim: true,
    required: function() { return this.role === 'faculty'; }
  },
  assignedSubjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  // Student only fields
  rollNumber: {
    type: String,
    trim: true,
    required: function() { return this.role === 'student'; }
  },
  branchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    required: function() { return this.role === 'student'; }
  },
  semester: {
    type: Number,
    default: 1,
    required: function() { return this.role === 'student'; }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
