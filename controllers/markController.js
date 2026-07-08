const Mark = require('../models/Mark');
const User = require('../models/User');
const Subject = require('../models/Subject');

// 1. Submit/Update single Mark (Faculty Only)
exports.submitMark = async (req, res) => {
  try {
    const { studentId, subjectId, semester, evaluationType, score, maxScore } = req.body;

    if (!studentId || !subjectId || !semester || !evaluationType || score === undefined || !maxScore) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    // Verify student exists
    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const mark = await Mark.findOneAndUpdate(
      { studentId, subjectId, evaluationType },
      { semester: Number(semester), score: Number(score), maxScore: Number(maxScore) },
      { new: true, upsert: true, runValidators: true }
    );

    return res.status(200).json({ message: 'Grade recorded successfully.', mark });
  } catch (error) {
    console.error('Submit mark error:', error);
    return res.status(500).json({ message: 'Error recording grade.' });
  }
};

// 2. Submit Marks in Bulk (Faculty Only)
exports.submitMarksBulk = async (req, res) => {
  try {
    const { marks } = req.body; // Array of { studentId, subjectId, semester, evaluationType, score, maxScore }
    if (!Array.isArray(marks) || marks.length === 0) {
      return res.status(400).json({ message: 'Invalid payload. Marks must be a non-empty array.' });
    }

    const operations = marks.map(item => ({
      updateOne: {
        filter: { 
          studentId: item.studentId, 
          subjectId: item.subjectId, 
          evaluationType: item.evaluationType 
        },
        update: { 
          semester: Number(item.semester), 
          score: Number(item.score), 
          maxScore: Number(item.maxScore) 
        },
        upsert: true
      }
    }));

    await Mark.bulkWrite(operations);
    return res.status(200).json({ message: `Bulk marks entry successful. Processed ${marks.length} rows.` });
  } catch (error) {
    console.error('Bulk marks entry error:', error);
    return res.status(500).json({ message: 'Error processing bulk marks entry.' });
  }
};

// 3. Get Student Marks Report (Student/Faculty/Admin)
exports.getStudentMarks = async (req, res) => {
  try {
    const { studentId } = req.params;

    const student = await User.findOne({ _id: studentId, role: 'student' }).select('-password').populate('branchId');
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const marks = await Mark.find({ studentId })
      .populate('subjectId')
      .sort({ semester: 1 });

    return res.status(200).json({ student, marks });
  } catch (error) {
    console.error('Get student marks error:', error);
    return res.status(500).json({ message: 'Error retrieving grades.' });
  }
};

// 4. Get Admin Academic Report (Admin Only)
exports.getAdminReport = async (req, res) => {
  try {
    const { branchId, semester } = req.query;
    
    const studentQuery = { role: 'student' };
    if (branchId) studentQuery.branchId = branchId;
    if (semester) studentQuery.semester = Number(semester);

    const students = await User.find(studentQuery).select('_id name rollNumber semester branchId').populate('branchId');
    const studentIds = students.map(s => s._id);

    const marks = await Mark.find({ studentId: { $in: studentIds } })
      .populate('subjectId')
      .populate('studentId', 'name rollNumber');

    // Compile statistics
    let totalScore = 0;
    let totalMax = 0;
    marks.forEach(m => {
      totalScore += m.score;
      totalMax += m.maxScore;
    });

    const averagePercentage = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

    return res.status(200).json({
      studentCount: students.length,
      averagePercentage,
      marks,
      students
    });
  } catch (error) {
    console.error('Admin report error:', error);
    return res.status(500).json({ message: 'Error generating admin report.' });
  }
};
