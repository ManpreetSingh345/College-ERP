const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// 1. JWT Middleware for securing routes
exports.verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretcollegeerpkey123');
    req.user = decoded; // Contains id and role
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
};

// 2. Role Authorization Middleware Factory
exports.requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden. Insufficient permissions.' });
    }
    next();
  };
};

// 3. User Login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || 'supersecretcollegeerpkey123',
      { expiresIn: '24h' }
    );

    return res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        rollNumber: user.rollNumber
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error during login.' });
  }
};

// 4. Get Current User Info
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.status(200).json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    return res.status(500).json({ message: 'Server error retrieving profile.' });
  }
};

// 5. Register Faculty (Admin Only)
exports.registerFaculty = async (req, res) => {
  try {
    const { name, email, password, department, assignedSubjects } = req.body;
    
    if (!name || !email || !password || !department) {
      return res.status(400).json({ message: 'All fields (name, email, password, department) are required.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const faculty = new User({
      name,
      email,
      password: hashedPassword,
      role: 'faculty',
      department,
      assignedSubjects: assignedSubjects || []
    });

    await faculty.save();
    
    const savedFaculty = faculty.toObject();
    delete savedFaculty.password;

    return res.status(201).json({
      message: 'Faculty account created successfully.',
      user: savedFaculty
    });
  } catch (error) {
    console.error('Register faculty error:', error);
    return res.status(500).json({ message: 'Server error during faculty registration.' });
  }
};

// 6. Register Student (Admin Only)
exports.registerStudent = async (req, res) => {
  try {
    const { name, email, password, rollNumber, branchId, semester } = req.body;

    if (!name || !email || !password || !rollNumber || !branchId) {
      return res.status(400).json({ message: 'All fields (name, email, password, rollNumber, branchId) are required.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const student = new User({
      name,
      email,
      password: hashedPassword,
      role: 'student',
      rollNumber,
      branchId,
      semester: Number(semester) || 1
    });

    await student.save();

    const savedStudent = student.toObject();
    delete savedStudent.password;

    return res.status(201).json({
      message: 'Student account created successfully.',
      user: savedStudent
    });
  } catch (error) {
    console.error('Register student error:', error);
    return res.status(500).json({ message: 'Server error during student registration.' });
  }
};

// 7. Get All Faculties
exports.getFaculties = async (req, res) => {
  try {
    const faculties = await User.find({ role: 'faculty' }).select('-password');
    return res.status(200).json(faculties);
  } catch (error) {
    console.error('Get faculties error:', error);
    return res.status(500).json({ message: 'Server error retrieving faculty accounts.' });
  }
};

// 8. Get All Students
exports.getStudents = async (req, res) => {
  try {
    const students = await User.find({ role: 'student' }).select('-password');
    return res.status(200).json(students);
  } catch (error) {
    console.error('Get students error:', error);
    return res.status(500).json({ message: 'Server error retrieving student accounts.' });
  }
};

// 9. Delete User (Admin Only)
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedUser = await User.findByIdAndDelete(id);
    if (!deletedUser) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.status(200).json({ message: `${deletedUser.role} account wiped successfully.` });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({ message: 'Server error during account removal.' });
  }
};

// 10. Get Audit Logs (Admin Only)
exports.getAuditLogs = async (req, res) => {
  try {
    const AuditLog = require('../models/AuditLog');
    const logs = await AuditLog.find({})
      .populate('userId', 'name role email')
      .sort({ timestamp: -1 });
    return res.status(200).json(logs);
  } catch (error) {
    return res.status(500).json({ message: 'Error retrieving audit logs.' });
  }
};
