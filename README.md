# 🎓 College ERP System

<div align="center">

![College ERP Banner](https://img.shields.io/badge/College-ERP-16a34a?style=for-the-badge&logo=graduation-cap&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

**A premium full-stack Enterprise Resource Planning system for colleges — featuring three role-based portals, real-time attendance, bulk grading, timetables, leave management, E-Resources, and much more.**

[🚀 Live Demo](#-getting-started) · [📋 Features](#-features) · [🛠 Tech Stack](#-tech-stack) · [📸 Screenshots](#-screenshots)

</div>

Presentation LINK LIVE - https://monumental-tanuki-e518fa.netlify.app/

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Demo Credentials](#-demo-credentials)
- [API Reference](#-api-reference)
- [Portals](#-portals)
- [Database Schema](#-database-schema)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌟 Overview

**College ERP** is a modern, full-stack web application designed to digitise and streamline all core academic operations of a college or university. Built with a **Node.js + Express** backend, **MongoDB** database, and a **Vanilla JS** frontend using premium glassmorphic UI design.

The system supports **3 distinct role-based portals**:

| Portal | Role | Access Level |
|--------|------|-------------|
| 🛡️ **Admin Portal** | System Administrator | Full system control |
| 👨‍🏫 **Faculty Portal** | Instructors / Professors | Subject-scoped operations |
| 🎓 **Student Portal** | Enrolled Students | Personal academic data |

---

## ✨ Features

### 🛡️ Admin Portal
- ✅ **Branch & Subject Registry** — Create academic branches (BTech CSE, AIML, AI&DS, Robotics, Cyber Security) and map subjects
- ✅ **Faculty Management** — Register instructors, assign subjects per department, duplicate email detection
- ✅ **Student Registry** — Onboard students with branch, semester & roll number
- ✅ **Semester Promotion** — Atomic bulk promotion of all students in a branch
- ✅ **Timetable Scheduler** — Configure weekly class timetables per branch/faculty
- ✅ **Leave Approvals** — Review and approve/reject faculty & student leave requests
- ✅ **Notice Board** — Broadcast notices to all or specific branches
- ✅ **Exam Timetable** — Publish datesheets per branch and semester
- ✅ **Audit Logs** — Immutable log of every admin action (create / update / delete)
- ✅ **Credentials Report** — One-click PDF-ready credentials sheet for all users

### 👨‍🏫 Faculty Portal
- ✅ **Daily Attendance** — Mark subject-wise attendance for students with date-lock
- ✅ **Single Grade Entry** — Record individual student marks per exam type
- ✅ **Bulk Grading Sheet** — Load full student roster and enter grades in one shot
- ✅ **Assignment Desk** — Create and publish homework/assignments with deadlines
- ✅ **Submission Review** — View & grade student homework submissions
- ✅ **E-Resources** — Upload study materials organised by subject folder
- ✅ **Timetable View** — See weekly class schedule
- ✅ **Leave Application** — Apply for leave with reason and date range

### 🎓 Student Portal
- ✅ **Attendance Chart** — Subject-wise bar chart (Chart.js) showing sessions attended vs. conducted
- ✅ **Marks Viewer** — Semester-wise grade cards for all exam types
- ✅ **E-Resources** — Browse and download faculty-uploaded study materials by subject
- ✅ **Homework Box** — View assignments, submit files/text answers
- ✅ **Timetable View** — Personal weekly class schedule
- ✅ **Leave Application** — Apply and track leave status

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Runtime** | Node.js 18+ |
| **Framework** | Express.js 4.x |
| **Database** | MongoDB + Mongoose ODM |
| **Authentication** | JWT (JSON Web Tokens) + bcryptjs |
| **Frontend** | Vanilla HTML5 + CSS3 + JavaScript (ES6+) |
| **Charts** | Chart.js (CDN) |
| **Fonts** | Google Fonts — Outfit |
| **Design** | Glassmorphism · Green gradient theme · Responsive |
| **Dev Tools** | dotenv, cors, nodemon |

---

## 📁 Project Structure

```
college-erp/
├── 📂 controllers/
│   ├── authController.js        # Login, register, JWT middleware
│   ├── attendanceController.js  # Attendance CRUD & student summary
│   ├── marksController.js       # Grades & bulk marks
│   ├── assignmentController.js  # Assignments & submissions
│   ├── materialController.js    # E-Resources file uploads
│   ├── leaveController.js       # Leave applications & approvals
│   ├── timetableController.js   # Timetable scheduling
│   ├── noticeController.js      # Notice board
│   ├── datesheetController.js   # Exam timetable
│   ├── academicController.js    # Branches, subjects, semester promotion
│   └── auditController.js       # Audit log viewer
│
├── 📂 models/
│   ├── User.js                  # Admin / Faculty / Student schema
│   ├── Branch.js                # Academic department
│   ├── Subject.js               # Course subject (linked to branch)
│   ├── Attendance.js            # Daily attendance records
│   ├── Mark.js                  # Grade records
│   ├── Assignment.js            # Homework/assignments
│   ├── Submission.js            # Student homework submissions
│   ├── Material.js              # E-Resource files (study materials)
│   ├── Leave.js                 # Leave applications
│   ├── Timetable.js             # Weekly class schedules
│   ├── Notice.js                # Notice board entries
│   ├── Datesheet.js             # Exam timetables
│   └── AuditLog.js              # Immutable action audit trail
│
├── 📂 routes/
│   ├── authRoutes.js
│   ├── attendanceRoutes.js
│   ├── marksRoutes.js
│   ├── assignmentRoutes.js
│   ├── materialRoutes.js
│   ├── leaveRoutes.js
│   ├── timetableRoutes.js
│   ├── noticeRoutes.js
│   ├── datesheetRoutes.js
│   ├── academicRoutes.js
│   └── auditRoutes.js
│
├── 📂 public/
│   ├── index.html               # Admin portal
│   ├── faculty.html             # Faculty portal
│   ├── student.html             # Student portal
│   ├── credentials-report.html  # Printable credentials PDF
│   ├── 📂 css/
│   │   └── style.css            # Global design system
│   └── 📂 js/
│       ├── login.js             # Admin portal JS
│       ├── faculty.js           # Faculty portal JS
│       └── student.js           # Student portal JS
│
├── 📂 uploads/                  # Uploaded E-Resource files
├── .env                         # Environment variables (not committed)
├── .env.example                 # Environment variable template
├── server.js                    # Express app entry point
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- [MongoDB](https://www.mongodb.com/) (local or Atlas cloud)
- npm v9+

### 1. Clone the Repository

```bash
git clone https://github.com/ManpreetSingh345/College-ERP.git
cd College-ERP
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```env
MONGO_URI=mongodb://127.0.0.1:27017/college-erp
JWT_SECRET=your_super_secret_jwt_key_here
PORT=5000
```

> For MongoDB Atlas, replace `MONGO_URI` with your Atlas connection string.

### 4. Seed Demo Data (Optional)

```bash
# Seed branches
node scripts/seed-branches.js

# Seed faculty (5 instructors + 20 subjects)
node scripts/seed-faculty.js

# Seed students (50 students — 10 per branch)
node scripts/seed-students.js
```

### 5. Start the Server

```bash
npm start
# or with auto-reload
npx nodemon server.js
```

### 6. Open in Browser

```
http://localhost:5000
```

---

## 🔐 Demo Credentials

### 🛡️ Admin
| Email | Password |
|-------|----------|
| `admin@college.erp` | `adminpass123` |

### 👨‍🏫 Faculty
| Name | Email | Password | Department |
|------|-------|----------|------------|
| Dr. Rajesh Kumar | `rajesh.kumar@btech-cse.faculty` | `Faculty@CSE2026` | BTech CSE |
| Prof. Meera Iyer | `meera.iyer@aiml.faculty` | `Faculty@AIML2026` | AI & ML |
| Dr. Suresh Pillai | `suresh.pillai@aids.faculty` | `Faculty@AIDS2026` | AI & DS |
| Prof. Anita Desai | `anita.desai@robotics.faculty` | `Faculty@ROB2026` | Robotics |
| Dr. Vikram Malhotra | `vikram.malhotra@cyber.faculty` | `Faculty@CYB2026` | Cyber Security |

### 🎓 Student (Sample — 10 per branch, 50 total)
| Branch | Email | Password | Roll No |
|--------|-------|----------|---------|
| BTech CSE | `vivaan.verma1@btech-cse.edu` | `Student@1BTE` | BTECHCSE-2026-001 |
| AI & ML | `diya.verma1@aiml.edu` | `Student@1AIM` | AIML-2026-001 |
| AI & DS | `vivaan.verma1@aids.edu` | `Student@1AID` | AIDS-2026-001 |
| Robotics | `diya.verma1@robotics.edu` | `Student@1ROB` | ROBOTICS-2026-001 |
| Cyber Sec | `vivaan.verma1@cyber-security.edu` | `Student@1CYB` | CYBERSECURITY-2026-001 |

> 📋 **Full credentials list:** Open `http://localhost:5000/credentials-report.html` after starting the server — printable as PDF.

---

## 📡 API Reference

### Authentication
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/auth/login` | Public | Login & get JWT token |
| `GET` | `/api/auth/me` | All | Get logged-in user profile |
| `POST` | `/api/auth/register-faculty` | Admin | Register new faculty |
| `POST` | `/api/auth/register-student` | Admin | Register new student |
| `GET` | `/api/auth/faculties` | Admin | List all faculty |
| `GET` | `/api/auth/students` | Admin | List all students |

### Academic
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET/POST` | `/api/academic/branches` | Admin | Manage branches |
| `GET/POST` | `/api/academic/subjects` | Admin | Manage subjects |
| `POST` | `/api/academic/admin/promote-semester` | Admin | Bulk semester promotion |

### Attendance
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/attendance` | Faculty/Admin | Submit attendance sheet |
| `GET` | `/api/attendance/student-summary` | Student | Get own attendance summary |

### Marks / Grades
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/marks` | Faculty | Submit single/bulk marks |
| `GET` | `/api/marks/student` | Student | Get own grade card |

### Leaves
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/leaves` | Faculty/Student | Apply for leave |
| `GET` | `/api/leaves/pending` | Admin | View pending leaves |
| `PATCH` | `/api/leaves/:id` | Admin | Approve / Reject leave |

---

## 🗄️ Database Schema

```
User ──────────── branchId ──→ Branch
User ──────────── assignedSubjects[] ──→ Subject[]
Subject ────────── branchId ──→ Branch
Attendance ─────── subjectId ──→ Subject
Attendance ─────── presentStudents[] ──→ User[]
Mark ───────────── studentId ──→ User
Mark ───────────── subjectId ──→ Subject
Assignment ─────── subjectId ──→ Subject
Assignment ─────── createdBy ──→ User (Faculty)
Submission ─────── assignmentId ──→ Assignment
Submission ─────── studentId ──→ User
Material ───────── subjectId ──→ Subject
Timetable ─────── branchId ──→ Branch
Timetable ─────── facultyId ──→ User
Leave ──────────── applicantId ──→ User
Notice ─────────── branchId ──→ Branch (optional)
AuditLog ─────── performedBy ──→ User
```

---

## 🎨 Design System

| Token | Value |
|-------|-------|
| **Primary Gradient** | `linear-gradient(135deg, #115e3b → #16a34a → #4ade80)` |
| **Sidebar** | `#1a1d1a` charcoal |
| **Card Radius** | `18px` / `24px` |
| **Font** | Outfit (Google Fonts) |
| **Shadow** | `0 2px 12px rgba(0,0,0,0.07)` |
| **Focus Ring** | `0 0 0 3px rgba(22,163,74,0.12)` |

---

## 🌿 Branches Configured

| Branch | Code | Subjects |
|--------|------|---------|
| BTech Computer Science & Engineering | `btech-cse` | CS-301, CS-302, CS-401, CS-402 |
| Artificial Intelligence & Machine Learning | `aiml` | AI-301, AI-302, AI-401, AI-402 |
| Artificial Intelligence & Data Science | `aids` | DS-301, DS-302, DS-401, DS-402 |
| Robotics & Automation | `robotics` | ROB-301, ROB-302, ROB-401, ROB-402 |
| Cyber Security | `cyber-security` | CY-301, CY-302, CY-401, CY-402 |

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Commit your changes: `git commit -m 'feat: add amazing feature'`
4. Push to your branch: `git push origin feature/your-feature-name`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Manpreet Singh**  
📧 [ManpreetSingh345](https://github.com/ManpreetSingh345)  
🏫 College ERP — Major Project · ST 2026

---

<div align="center">

Made with ❤️ and ☕ | Built for the ST 2026 Major Project

⭐ **Star this repo** if you found it helpful!

</div>
