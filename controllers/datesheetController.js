const Datesheet = require('../models/Datesheet');

// 1. Create Exam Schedule (Admin or Faculty)
exports.createExam = async (req, res) => {
  try {
    const { subjectName, courseCode, examDate, examTime, duration, roomNumber, instructions } = req.body;

    if (!subjectName || !courseCode || !examDate || !examTime || !duration || !roomNumber) {
      return res.status(400).json({
        message: 'subjectName, courseCode, examDate, examTime, duration, and roomNumber are all required.'
      });
    }

    const exam = new Datesheet({
      subjectName,
      courseCode: courseCode.trim().toUpperCase(),
      examDate: new Date(examDate),
      examTime,
      duration,
      roomNumber,
      instructions: instructions || '',
      createdBy: req.user.id
    });

    await exam.save();
    await exam.populate('createdBy', 'name role');

    return res.status(201).json({
      message: 'Exam schedule created successfully.',
      exam
    });
  } catch (error) {
    console.error('Create exam error:', error);
    return res.status(500).json({ message: 'Server error while creating exam schedule.' });
  }
};

// 2. Get All Exam Schedules (All Roles, sorted chronologically)
exports.getDatesheet = async (req, res) => {
  try {
    const exams = await Datesheet.find({})
      .populate('createdBy', 'name role')
      .sort({ examDate: 1 }); // Closest date first

    return res.status(200).json(exams);
  } catch (error) {
    console.error('Get datesheet error:', error);
    return res.status(500).json({ message: 'Server error retrieving exam schedule.' });
  }
};

// 3. Delete Exam Schedule (Admin only)
exports.deleteExam = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Datesheet.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Exam schedule entry not found.' });
    }
    return res.status(200).json({ message: 'Exam schedule deleted successfully.' });
  } catch (error) {
    console.error('Delete exam error:', error);
    return res.status(500).json({ message: 'Server error deleting exam schedule.' });
  }
};
