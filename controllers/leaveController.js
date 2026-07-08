const Leave = require('../models/Leave');

// 1. File Leave Application (Student & Faculty)
exports.applyLeave = async (req, res) => {
  try {
    const { startDate, endDate, reason } = req.body;
    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ message: 'Start date, end date, and reason are required.' });
    }

    const leave = new Leave({
      applicantId: req.user.id,
      role: req.user.role,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason
    });

    await leave.save();
    return res.status(201).json({ message: 'Leave application filed successfully.', leave });
  } catch (error) {
    console.error('Leave application error:', error);
    return res.status(500).json({ message: 'Error filing leave application.' });
  }
};

// 2. Get User Leave History (Student & Faculty)
exports.getMyLeaveHistory = async (req, res) => {
  try {
    const leaves = await Leave.find({ applicantId: req.user.id })
      .populate('actionedBy', 'name email')
      .sort({ createdAt: -1 });
    return res.status(200).json(leaves);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching leave history.' });
  }
};

// 3. Get Pending Leave Applications (Admin Only)
exports.getPendingLeaves = async (req, res) => {
  try {
    const leaves = await Leave.find({ status: 'Pending' })
      .populate('applicantId', 'name email role department rollNumber')
      .sort({ createdAt: 1 }); // Oldest first
    return res.status(200).json(leaves);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching pending leaves.' });
  }
};

// 4. Review Leave Application (Admin Only)
exports.reviewLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
    }

    const leave = await Leave.findById(id);
    if (!leave) return res.status(404).json({ message: 'Leave application not found.' });

    leave.status = status;
    leave.actionedBy = req.user.id;
    await leave.save();

    return res.status(200).json({ message: `Leave request status updated to ${status}.`, leave });
  } catch (error) {
    console.error('Review leave error:', error);
    return res.status(500).json({ message: 'Error updating leave request.' });
  }
};
