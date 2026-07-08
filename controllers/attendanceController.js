const Attendance = require('../models/Attendance');
const User = require('../models/User');

// 1. Submit Attendance Sheet (Faculty Only)
exports.submitAttendance = async (req, res) => {
  try {
    const { courseCode, date, presentStudents, adminOverwrite } = req.body;

    if (!courseCode) {
      return res.status(400).json({ message: 'Course Code is required.' });
    }

    if (!Array.isArray(presentStudents)) {
      return res.status(400).json({ message: 'presentStudents must be an array of student IDs.' });
    }

    // Date Lock check: Lock to current calendar day unless adminOverwrite payload is sent by Admin
    const targetDate = date ? new Date(date) : new Date();
    const today = new Date();
    const isToday = targetDate.getDate() === today.getDate() &&
                    targetDate.getMonth() === today.getMonth() &&
                    targetDate.getFullYear() === today.getFullYear();

    if (!isToday) {
      if (!adminOverwrite || req.user.role !== 'admin') {
        return res.status(403).json({
          message: 'Attendance submission is locked to the current calendar day unless authorized by an administrator overwrite.'
        });
      }
    }

    // Save attendance
    const attendance = new Attendance({
      courseCode,
      date: targetDate,
      facultyId: req.user.id,
      presentStudents
    });

    await attendance.save();

    return res.status(201).json({
      message: 'Attendance sheet submitted successfully.',
      attendance
    });
  } catch (error) {
    console.error('Submit attendance error:', error);
    return res.status(500).json({ message: 'Server error while submitting attendance.' });
  }
};

// 2. Get Student Attendance Statistics (Student/Faculty/Admin)
exports.getStudentAttendance = async (req, res) => {
  try {
    const { studentId } = req.params;

    // Check if the student exists
    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    // Fetch all attendance sheets
    const allSheets = await Attendance.find({});

    // Process statistics per course code
    const statsMap = {};

    allSheets.forEach(sheet => {
      const course = sheet.courseCode;
      if (!statsMap[course]) {
        statsMap[course] = {
          courseCode: course,
          totalSessions: 0,
          attendedSessions: 0
        };
      }
      
      statsMap[course].totalSessions += 1;
      
      // Check if student's ID is in the present students list
      const isPresent = sheet.presentStudents.some(id => id.toString() === studentId);
      if (isPresent) {
        statsMap[course].attendedSessions += 1;
      }
    });

    // Convert map to array and calculate percentages
    const attendanceStats = Object.values(statsMap).map(stat => {
      const percentage = stat.totalSessions > 0 
        ? Math.round((stat.attendedSessions / stat.totalSessions) * 100) 
        : 0;
      return {
        ...stat,
        percentage
      };
    });

    return res.status(200).json({
      student: {
        id: student._id,
        name: student.name,
        rollNumber: student.rollNumber,
        email: student.email
      },
      attendance: attendanceStats
    });
  } catch (error) {
    console.error('Get student attendance error:', error);
    return res.status(500).json({ message: 'Server error retrieving attendance statistics.' });
  }
};

// 3. Get History for a Course (Faculty/Admin)
exports.getCourseAttendance = async (req, res) => {
  try {
    const { courseCode } = req.params;

    const records = await Attendance.find({ courseCode })
      .populate('facultyId', 'name email')
      .populate('presentStudents', 'name email rollNumber')
      .sort({ date: -1 });

    return res.status(200).json(records);
  } catch (error) {
    console.error('Get course attendance error:', error);
    return res.status(500).json({ message: 'Server error retrieving course attendance.' });
  }
};

// 4. Get Student Summary Stats (Student only, based on logged-in session)
exports.getStudentSummary = async (req, res) => {
  try {
    const studentId = req.user.id;

    // Check if the student exists
    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    // Fetch all attendance sheets
    const allSheets = await Attendance.find({});

    // Process statistics per course code
    const statsMap = {};

    allSheets.forEach(sheet => {
      const course = sheet.courseCode;
      if (!statsMap[course]) {
        statsMap[course] = {
          courseCode: course,
          conducted: 0,
          attended: 0
        };
      }
      
      statsMap[course].conducted += 1;
      
      // Check if student's ID is in the present students list
      const isPresent = sheet.presentStudents.some(id => id.toString() === studentId);
      if (isPresent) {
        statsMap[course].attended += 1;
      }
    });

    // Convert map to array and calculate percentages
    const attendanceStats = Object.values(statsMap).map(stat => {
      const percentage = stat.conducted > 0 
        ? Math.round((stat.attended / stat.conducted) * 100) 
        : 0;
      return {
        ...stat,
        percentage
      };
    });

    return res.status(200).json(attendanceStats);
  } catch (error) {
    console.error('Get student summary error:', error);
    return res.status(500).json({ message: 'Server error retrieving attendance summary.' });
  }
};

// 5. Get Student Attendance Analytics (Student/Faculty/Admin)
exports.getStudentAttendanceAnalytics = async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Check if the student exists
    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    // Fetch all attendance sheets
    const allSheets = await Attendance.find({});

    // Process statistics per course code
    const statsMap = {};

    allSheets.forEach(sheet => {
      const course = sheet.courseCode;
      if (!statsMap[course]) {
        statsMap[course] = {
          courseCode: course,
          conducted: 0,
          attended: 0
        };
      }
      
      statsMap[course].conducted += 1;
      
      const isPresent = sheet.presentStudents.some(id => id.toString() === studentId);
      if (isPresent) {
        statsMap[course].attended += 1;
      }
    });

    // Convert map to array, calculate percentages, and warning flag
    const analytics = Object.values(statsMap).map(stat => {
      const percentage = stat.conducted > 0 
        ? Math.round((stat.attended / stat.conducted) * 100) 
        : 0;
      return {
        ...stat,
        percentage,
        warning: percentage < 75
      };
    });

    return res.status(200).json({ student, analytics });
  } catch (error) {
    console.error('Get student attendance analytics error:', error);
    return res.status(500).json({ message: 'Error compiling attendance analytics.' });
  }
};
