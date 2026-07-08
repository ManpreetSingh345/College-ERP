const Branch = require('../models/Branch');
const Subject = require('../models/Subject');
const Timetable = require('../models/Timetable');
const Calendar = require('../models/Calendar');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

// Audit logger helper
const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    await AuditLog.create({
      userId,
      action,
      details,
      ipAddress
    });
  } catch (error) {
    console.error('Audit logging failed:', error);
  }
};

// ── BRANCH CRUD ──────────────────────────────────────────────────────────────
exports.getBranches = async (req, res) => {
  try {
    const branches = await Branch.find({}).sort({ name: 1 });
    return res.status(200).json(branches);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving branches.' });
  }
};

exports.createBranch = async (req, res) => {
  try {
    const { name, code, description } = req.body;
    if (!name || !code) {
      return res.status(400).json({ message: 'Name and Code are required.' });
    }
    const branch = new Branch({ name, code: code.toLowerCase(), description });
    await branch.save();
    await logAction(req.user.id, 'BRANCH_CREATE', `Created branch ${branch.name} (${branch.code})`, req);
    return res.status(201).json({ message: 'Branch created successfully.', branch });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Branch with this code already exists.' });
    }
    return res.status(500).json({ message: 'Error creating branch.' });
  }
};

exports.updateBranch = async (req, res) => {
  try {
    const { name, code, description } = req.body;
    const branch = await Branch.findByIdAndUpdate(
      req.params.id,
      { name, code: code ? code.toLowerCase() : undefined, description },
      { new: true, runValidators: true }
    );
    if (!branch) return res.status(404).json({ message: 'Branch not found.' });
    await logAction(req.user.id, 'BRANCH_UPDATE', `Updated branch ${branch.name}`, req);
    return res.status(200).json({ message: 'Branch updated.', branch });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating branch.' });
  }
};

exports.deleteBranch = async (req, res) => {
  try {
    const branch = await Branch.findByIdAndDelete(req.params.id);
    if (!branch) return res.status(404).json({ message: 'Branch not found.' });
    await logAction(req.user.id, 'BRANCH_DELETE', `Deleted branch ${branch.name}`, req);
    return res.status(200).json({ message: 'Branch deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Error deleting branch.' });
  }
};

// ── SUBJECT CRUD ─────────────────────────────────────────────────────────────
exports.getSubjects = async (req, res) => {
  try {
    const { branchId, semester } = req.query;
    const query = {};
    if (branchId) query.branchId = branchId;
    if (semester) query.semester = Number(semester);

    const subjects = await Subject.find(query).populate('branchId').sort({ semester: 1, name: 1 });
    return res.status(200).json(subjects);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving subjects.' });
  }
};

exports.createSubject = async (req, res) => {
  try {
    const { name, code, branchId, semester, description } = req.body;
    if (!name || !code || !branchId || !semester) {
      return res.status(400).json({ message: 'Name, code, branchId, and semester are required.' });
    }
    const subject = new Subject({ name, code: code.toUpperCase(), branchId, semester, description });
    await subject.save();
    await logAction(req.user.id, 'SUBJECT_CREATE', `Created subject ${subject.name} (${subject.code})`, req);
    return res.status(201).json({ message: 'Subject created successfully.', subject });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Subject with this code already exists.' });
    }
    return res.status(500).json({ message: 'Error creating subject.' });
  }
};

exports.updateSubject = async (req, res) => {
  try {
    const { name, code, branchId, semester, description } = req.body;
    const subject = await Subject.findByIdAndUpdate(
      req.params.id,
      { name, code: code ? code.toUpperCase() : undefined, branchId, semester, description },
      { new: true, runValidators: true }
    );
    if (!subject) return res.status(404).json({ message: 'Subject not found.' });
    await logAction(req.user.id, 'SUBJECT_UPDATE', `Updated subject ${subject.name}`, req);
    return res.status(200).json({ message: 'Subject updated.', subject });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating subject.' });
  }
};

exports.deleteSubject = async (req, res) => {
  try {
    const subject = await Subject.findByIdAndDelete(req.params.id);
    if (!subject) return res.status(404).json({ message: 'Subject not found.' });
    await logAction(req.user.id, 'SUBJECT_DELETE', `Deleted subject ${subject.name}`, req);
    return res.status(200).json({ message: 'Subject deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Error deleting subject.' });
  }
};

// ── TIMETABLE ────────────────────────────────────────────────────────────────
exports.getTimetables = async (req, res) => {
  try {
    const { branchId, semester, facultyId } = req.query;
    const query = {};
    if (branchId) query.branchId = branchId;
    if (semester) query.semester = Number(semester);
    if (facultyId) query.facultyId = facultyId;

    const timetables = await Timetable.find(query)
      .populate('branchId')
      .populate('subjectId')
      .populate('facultyId', 'name email department');
    return res.status(200).json(timetables);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving timetable.' });
  }
};

exports.createTimetable = async (req, res) => {
  try {
    const { branchId, semester, subjectId, facultyId, classroom, day, timeSlot } = req.body;
    if (!branchId || !semester || !subjectId || !facultyId || !classroom || !day || !timeSlot) {
      return res.status(400).json({ message: 'All fields are required.' });
    }
    const slot = new Timetable({ branchId, semester, subjectId, facultyId, classroom, day, timeSlot });
    await slot.save();
    await logAction(req.user.id, 'TIMETABLE_CREATE', `Created timetable entry for ${classroom} on ${day}`, req);
    return res.status(201).json({ message: 'Timetable entry created successfully.', slot });
  } catch (error) {
    return res.status(500).json({ message: 'Error creating timetable entry.' });
  }
};

exports.deleteTimetable = async (req, res) => {
  try {
    const slot = await Timetable.findByIdAndDelete(req.params.id);
    if (!slot) return res.status(404).json({ message: 'Timetable entry not found.' });
    await logAction(req.user.id, 'TIMETABLE_DELETE', `Deleted timetable entry id ${slot._id}`, req);
    return res.status(200).json({ message: 'Timetable entry deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Error deleting timetable entry.' });
  }
};

// ── CALENDAR ─────────────────────────────────────────────────────────────────
exports.getCalendar = async (req, res) => {
  try {
    const events = await Calendar.find({}).sort({ startDate: 1 });
    return res.status(200).json(events);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving calendar events.' });
  }
};

exports.createCalendarEvent = async (req, res) => {
  try {
    const { title, type, startDate, endDate, description } = req.body;
    if (!title || !type || !startDate || !endDate) {
      return res.status(400).json({ message: 'Title, type, startDate, and endDate are required.' });
    }
    const event = new Calendar({ title, type, startDate, endDate, description });
    await event.save();
    await logAction(req.user.id, 'CALENDAR_CREATE', `Created calendar event: ${event.title}`, req);
    return res.status(201).json({ message: 'Calendar event created successfully.', event });
  } catch (error) {
    return res.status(500).json({ message: 'Error creating calendar event.' });
  }
};

exports.deleteCalendarEvent = async (req, res) => {
  try {
    const event = await Calendar.findByIdAndDelete(req.params.id);
    if (!event) return res.status(404).json({ message: 'Calendar event not found.' });
    await logAction(req.user.id, 'CALENDAR_DELETE', `Deleted calendar event: ${event.title}`, req);
    return res.status(200).json({ message: 'Calendar event deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Error deleting calendar event.' });
  }
};

// ── SYSTEM PROMOTION ─────────────────────────────────────────────────────────
exports.promoteSemester = async (req, res) => {
  try {
    const { branchId } = req.body;
    if (!branchId) {
      return res.status(400).json({ message: 'Branch ID is required.' });
    }

    const branch = await Branch.findById(branchId);
    if (!branch) return res.status(404).json({ message: 'Branch not found.' });

    // Increment semester for students in this branch
    // cap at 8 or keep going? Let's increment, students at semester 8 will transition to 9 (Completed/Graduated status representation)
    const result = await User.updateMany(
      { role: 'student', branchId },
      { $inc: { semester: 1 } }
    );

    await logAction(req.user.id, 'SEMESTER_PROMOTION', `Promoted student semesters in branch ${branch.name}`, req);

    return res.status(200).json({
      message: `Atomic semester promotion completed. ${result.modifiedCount} students updated.`,
      result
    });
  } catch (error) {
    console.error('Promotion error:', error);
    return res.status(500).json({ message: 'Error executing semester promotion.' });
  }
};
