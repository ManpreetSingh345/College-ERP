const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure uploads directories exist on startup
const uploadDirMaterials = path.join(__dirname, 'public', 'uploads', 'materials');
const uploadDirAssign = path.join(__dirname, 'public', 'uploads', 'assignments');
const uploadDirSubs = path.join(__dirname, 'public', 'uploads', 'submissions');
[uploadDirMaterials, uploadDirAssign, uploadDirSubs].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`Created uploads directory: ${dir}`);
  }
});

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/college-erp')
  .then(async () => {
    console.log('Connected to MongoDB successfully.');
    await seedAdmin();
  })
  .catch(err => {
    console.error('MongoDB connection error:', err);
  });

// Import User model for seeding
const User = require('./models/User');

// Seed admin function
async function seedAdmin() {
  try {
    const adminExists = await User.findOne({ role: 'admin' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('adminpass123', 10);
      const defaultAdmin = new User({
        name: 'System Admin',
        email: 'admin@college.erp',
        password: hashedPassword,
        role: 'admin'
      });
      await defaultAdmin.save();
      console.log('\n====================================================');
      console.log('  DEFAULT ADMIN USER SEEDED');
      console.log('  Email: admin@college.erp');
      console.log('  Password: adminpass123');
      console.log('====================================================\n');
    } else {
      console.log('Admin user already exists in database.');
    }
  } catch (error) {
    console.error('Error seeding admin user:', error);
  }
}

// ─── API Routes ──────────────────────────────────────────────────────────────
const authRoutes       = require('./routes/authRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const markRoutes       = require('./routes/markRoutes');
const materialRoutes   = require('./routes/materialRoutes');
const noticeRoutes     = require('./routes/noticeRoutes');
const datesheetRoutes  = require('./routes/datesheetRoutes');
const academicRoutes   = require('./routes/academicRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const leaveRoutes     = require('./routes/leaveRoutes');

app.use('/api/auth',        authRoutes);
app.use('/api/attendance',  attendanceRoutes);
app.use('/api/marks',       markRoutes);
app.use('/api/materials',   materialRoutes);
app.use('/api/notices',     noticeRoutes);
app.use('/api/datesheet',   datesheetRoutes);
app.use('/api/academic',    academicRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/leaves',       leaveRoutes);

// ─── HTML Page Routes ─────────────────────────────────────────────────────────
app.get('/faculty', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'faculty.html'));
});

app.get('/student', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'student.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
