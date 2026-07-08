const Notice = require('../models/Notice');
const User = require('../models/User');

// 1. Post a Notice (Admin or Faculty)
exports.postNotice = async (req, res) => {
  try {
    const { title, content, targetAudience, category, branchId } = req.body;
    const { id: senderId, role: senderRole } = req.user;

    if (!title || !content || !targetAudience || !category) {
      return res.status(400).json({ message: 'Title, content, targetAudience, and category are required.' });
    }

    const validCategories = ['General Notice', 'Academic Notice', 'Examination Notice', 'Holiday Notice', 'Placement Notice', 'Urgent Notice'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ message: `Category must be one of: ${validCategories.join(', ')}` });
    }

    // Faculty can only target students
    if (senderRole === 'faculty' && targetAudience !== 'student') {
      return res.status(403).json({ message: 'Faculty can only post notices targeted at students.' });
    }

    const notice = new Notice({
      title,
      content,
      category,
      senderId,
      targetAudience,
      branchId: branchId || null
    });

    await notice.save();
    await notice.populate('senderId', 'name role');
    if (notice.branchId) await notice.populate('branchId');

    return res.status(201).json({
      message: 'Notice posted successfully.',
      notice
    });
  } catch (error) {
    console.error('Post notice error:', error);
    return res.status(500).json({ message: 'Server error while posting notice.' });
  }
};

// 2. Get Active Notices for Logged-In User (All Roles)
exports.getActiveNotices = async (req, res) => {
  try {
    const { role, id } = req.user;

    // Build role-based query filter
    let filter = {};
    if (role === 'student') {
      const student = await User.findById(id);
      const studentBranchId = student ? student.branchId : null;
      
      filter = {
        targetAudience: { $in: ['student', 'all'] },
        $or: [
          { branchId: null },
          { branchId: studentBranchId }
        ]
      };
    } else if (role === 'faculty') {
      filter = { targetAudience: { $in: ['faculty', 'all'] } };
    } else if (role === 'admin') {
      filter = {}; // Admin sees all notices
    }

    const notices = await Notice.find(filter)
      .populate('senderId', 'name role department')
      .populate('branchId')
      .sort({ createdAt: -1 });

    return res.status(200).json(notices);
  } catch (error) {
    console.error('Get notices error:', error);
    return res.status(500).json({ message: 'Server error retrieving notices.' });
  }
};

// 3. Delete Notice (Admin only)
exports.deleteNotice = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Notice.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Notice not found.' });
    }
    return res.status(200).json({ message: 'Notice removed successfully.' });
  } catch (error) {
    console.error('Delete notice error:', error);
    return res.status(500).json({ message: 'Server error deleting notice.' });
  }
};
