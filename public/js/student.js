let myStudentProfile = null;
let mySubjects = [];
let attendanceChart = null;

document.addEventListener('DOMContentLoaded', () => {
  verifySession();
  
  document.getElementById('leaveApplyForm')?.addEventListener('submit', handleLeaveApply);
});

// ── SESSION SAFETY CHECK ──────────────────────────────────────────────────────
async function verifySession() {
  const token = localStorage.getItem('token');
  if (!token || localStorage.getItem('role') !== 'student') { logout(); return; }
  try {
    const res = await fetch('/api/auth/me', { headers: authHeader() });
    if (!res.ok) { logout(); return; }
    
    myStudentProfile = await res.json();
    
    // Populate profile card
    document.getElementById('sidebarStudentName').textContent = myStudentProfile.name;
    document.getElementById('sidebarStudentRoll').textContent = `Roll: ${myStudentProfile.rollNumber}`;
    document.getElementById('studentName').textContent = myStudentProfile.name;
    document.getElementById('studentEmail').textContent = myStudentProfile.email;
    document.getElementById('studentRollNumber').textContent = myStudentProfile.rollNumber;
    document.getElementById('studentSemesterNumber').textContent = `Semester ${myStudentProfile.semester}`;
    document.getElementById('studentAvatar').textContent = myStudentProfile.name.charAt(0).toUpperCase();

    // Fetch branch name
    if (myStudentProfile.branchId) {
      const branchRes = await fetch('/api/academic/branches', { headers: authHeader() });
      const branches = await branchRes.json();
      const match = branches.find(b => b._id === myStudentProfile.branchId || b._id === myStudentProfile.branchId?._id);
      document.getElementById('studentBranchName').textContent = match ? match.name : 'Engineering';
    }

    await bootstrapStudentPortal();
  } catch { logout(); }
}

async function bootstrapStudentPortal() {
  try {
    // 1. Fetch subjects matching branch and semester
    const branchId = myStudentProfile.branchId?._id || myStudentProfile.branchId;
    const sem = myStudentProfile.semester;
    const subRes = await fetch(`/api/academic/subjects?branchId=${branchId}&semester=${sem}`, { headers: authHeader() });
    mySubjects = await subRes.json();

    // Render Folder catalogs
    renderFolderGrid();

    // 2. Fetch academic data logs in parallel
    await Promise.all([
      loadAttendanceAnalytics(),
      loadReportScorecard(),
      loadAssignments(),
      loadWeeklyClassTimetable(),
      loadLeaveLedger(),
      loadNoticesFeed(),
      loadDatesheet()
    ]);
  } catch (error) {
    console.error('Error bootstrapping student portal:', error);
  }
}

// ── Switch Tabs ──────────────────────────────────────────────────────────────
function switchSection(sectionId) {
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.getElementById(sectionId).classList.add('active');
  const map = {
    hubSection: 'navHub',
    resourcesSection: 'navResources',
    assignmentsSection: 'navAssignments',
    timetableSection: 'navTimetable',
    leavesSection: 'navLeaves',
    noticesSection: 'navNotices',
    datesheetSection: 'navDatesheet'
  };
  document.getElementById(map[sectionId])?.classList.add('active');
}

// ── E-RESOURCES DIRECTORIES ──────────────────────────────────────────────────
function renderFolderGrid() {
  const container = document.getElementById('folderCatalogGrid');
  if (!container) return;
  if (!mySubjects.length) {
    container.innerHTML = `<div class="empty-state">No active subjects configured for Semester ${myStudentProfile.semester}.</div>`;
    return;
  }
  container.innerHTML = mySubjects.map(sub => `
    <div class="folder-card" onclick="openResourceFolder('${sub._id}', '${escapeHTML(sub.name)}')">
      <div class="folder-icon">📂</div>
      <div class="folder-title">${escapeHTML(sub.name)}</div>
      <div class="folder-subtitle">${escapeHTML(sub.code)} · Sem ${sub.semester}</div>
    </div>`).join('');
}

async function openResourceFolder(subjectId, subjectName) {
  document.getElementById('currentFolderName').textContent = `${subjectName} Catalog`;
  const container = document.getElementById('resourceFolderContainer');
  container.style.display = 'block';

  // Clear list content
  ['catNotes', 'catPDF', 'catPPTs', 'catAssignments', 'catVideos'].forEach(id => {
    document.getElementById(id).innerHTML = `<div style="color:var(--text-muted);font-style:italic;font-size:0.8rem;">Empty Folder</div>`;
  });

  try {
    const res = await fetch(`/api/materials/${subjectId}`, { headers: authHeader() });
    if (!res.ok) return;
    const resources = await res.json();

    const categoriesMap = {
      'Notes': 'catNotes',
      'PDF Files': 'catPDF',
      'PPTs': 'catPPTs',
      'Assignments': 'catAssignments',
      'Videos': 'catVideos'
    };

    const categorised = { 'Notes':[], 'PDF Files':[], 'PPTs':[], 'Assignments':[], 'Videos':[] };
    resources.forEach(r => { if (categorised[r.category]) categorised[r.category].push(r); });

    Object.entries(categorised).forEach(([cat, list]) => {
      const targetId = categoriesMap[cat];
      if (!list.length) return;
      document.getElementById(targetId).innerHTML = list.map(item => {
        const date = new Date(item.uploadDate).toLocaleDateString('en-IN');
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:6px; background:#ffffff; border:1px solid #e5e7eb; border-radius:4px; font-size:0.82rem; margin-bottom:5px;">
            <span>📄 <strong>${escapeHTML(item.title)}</strong> <span style="font-size:0.72rem;color:var(--text-muted);">(${date})</span></span>
            <a href="${escapeHTML(item.filePath)}" class="btn-download" style="padding:4px 8px; font-size:0.75rem;" download target="_blank">⬇ Open</a>
          </div>`;
      }).join('');
    });
    
    // Scroll window down to details
    container.scrollIntoView({ behavior: 'smooth' });
  } catch (error) { console.error('Error fetching E-Resources:', error); }
}

// ── ATTENDANCE ANALYTICS ─────────────────────────────────────────────────────
async function loadAttendanceAnalytics() {
  const container = document.getElementById('attendanceStatusContainer');
  const canvas = document.getElementById('attendanceChart');
  const chartEmpty = document.getElementById('chartEmpty');

  try {
    const res = await fetch(`/api/attendance/analytics/${myStudentProfile._id}`, { headers: authHeader() });
    if (!res.ok) return;
    const data = await res.json();
    const stats = data.analytics;

    if (!stats.length) {
      container.innerHTML = `<div class="empty-state">No attendance logs found.</div>`;
      canvas.style.display = 'none';
      chartEmpty.style.display = 'block';
      return;
    }

    canvas.style.display = 'block';
    chartEmpty.style.display = 'none';

    container.innerHTML = stats.map(stat => {
      const isSafe = stat.percentage >= 75;
      const color = isSafe ? 'var(--accent-green)' : 'var(--alert-red)';
      const badgeClass = isSafe ? 'badge-success' : 'badge-danger';
      const label = isSafe ? 'Safe' : 'Low';
      return `
        <div style="margin-bottom:14px;">
          <div class="analytics-stat-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; font-size:0.9rem;">
            <span><strong>${escapeHTML(stat.courseCode)}</strong> <span style="font-size:0.78rem;color:var(--text-muted);">(${stat.attended}/${stat.conducted} lectures)</span></span>
            <span class="badge ${badgeClass}">${label} (${stat.percentage}%)</span>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar-fill" style="width:${stat.percentage}%; background-color:${color};"></div>
          </div>
        </div>`;
    }).join('');

    // Renders Chart.js Graph
    const labels = stats.map(s => s.courseCode);
    const attended = stats.map(s => s.attended);
    const conducted = stats.map(s => s.conducted);

    if (attendanceChart) attendanceChart.destroy();
    attendanceChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Attended Lectures',
            data: attended,
            backgroundColor: 'rgba(16, 185, 129, 0.85)',
            borderColor: '#10b981',
            borderWidth: 2,
            borderRadius: 6
          },
          {
            label: 'Conducted Lectures',
            data: conducted,
            backgroundColor: 'rgba(156, 163, 175, 0.3)',
            borderColor: '#9ca3af',
            borderWidth: 2,
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Outfit', size: 13 }, color: '#374151' } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: 'Outfit' }, color: '#6b7280' } },
          y: { beginAtZero: true, ticks: { stepSize: 1, font: { family: 'Outfit' }, color: '#6b7280' }, grid: { color: 'rgba(0,0,0,0.05)' } }
        }
      }
    });

  } catch (error) { console.error('Error compiling analytics:', error); }
}

// ── HOMEWORK ASSIGNMENTS BOX ─────────────────────────────────────────────────
async function loadAssignments() {
  const tbody = document.getElementById('assignmentsListBody');
  if (!tbody) return;

  // Retrieve assignments for all active student subjects
  const allTasks = [];
  for (const sub of mySubjects) {
    try {
      const res = await fetch(`/api/assignments/subject/${sub._id}`, { headers: authHeader() });
      if (res.ok) {
        const data = await res.json();
        allTasks.push(...data);
      }
    } catch(e) {}
  }

  if (!allTasks.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No assignments scheduled for your classes.</td></tr>`;
    return;
  }

  tbody.innerHTML = allTasks.map(task => {
    const subjectName = mySubjects.find(s => s._id === task.subjectId || s._id === task.subjectId?._id)?.name || 'Subject';
    const due = new Date(task.dueDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
    const briefLink = task.attachmentPath 
      ? `<a href="${escapeHTML(task.attachmentPath)}" class="btn-download" style="padding:4px 8px; font-size:0.75rem;" download target="_blank">⬇ Open Brief</a>`
      : '—';
    
    // Check submission status
    const sub = task.mySubmission;
    let statusText = '';
    let submitField = '';

    if (sub) {
      if (sub.status === 'Evaluated') {
        const percentage = Math.round((sub.obtainedMarks / task.maxMarks) * 100);
        const badgeClass = percentage >= 50 ? 'badge-success' : 'badge-danger';
        statusText = `<span class="badge ${badgeClass}">Evaluated: ${sub.obtainedMarks}/${task.maxMarks}</span><div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px;">"${escapeHTML(sub.remarks)}"</div>`;
      } else {
        statusText = `<span class="badge badge-warning">Pending Review</span>`;
      }
      submitField = `<span style="font-size:0.78rem;color:var(--text-muted);">Submitted ✓</span>`;
    } else {
      statusText = `<span class="badge badge-danger">Not Submitted</span>`;
      submitField = `
        <form onsubmit="handleSubSubmit(event, '${task._id}')" style="display:flex; flex-direction:column; gap:4px;">
          <input type="file" class="form-file file-${task._id}" required style="padding:4px; font-size:0.75rem;">
          <button type="submit" class="btn btn-primary" style="padding:5px 10px; font-size:0.75rem;">Upload Homework</button>
        </form>`;
    }

    return `
      <tr>
        <td><strong>${escapeHTML(subjectName)}</strong></td>
        <td>${escapeHTML(task.title)}</td>
        <td style="font-size:0.8rem;color:var(--text-muted);">${escapeHTML(task.description)}</td>
        <td>${due}</td>
        <td style="text-align:center;">${task.maxMarks}</td>
        <td>${statusText}</td>
        <td>${submitField}</td>
      </tr>`;
  }).join('');
}

async function handleSubSubmit(e, taskId) {
  e.preventDefault();
  const fileInput = document.querySelector(`.file-${taskId}`);
  if (!fileInput.files[0]) return;

  const formData = new FormData();
  formData.append('file', fileInput.files[0]);

  try {
    const res = await fetch(`/api/assignments/submit/${taskId}`, {
      method: 'POST',
      headers: authHeader(),
      body: formData
    });
    const data = await res.json();
    alert(data.message);
    if (res.ok) await loadAssignments();
  } catch { alert('Error uploading submission.'); }
}

// ── MARKS EVALUATION SCORECARD ────────────────────────────────────────────────
async function loadReportScorecard() {
  const tbody = document.getElementById('studentScorecardBody');
  if (!tbody) return;

  try {
    const res = await fetch(`/api/marks/student/${myStudentProfile._id}`, { headers: authHeader() });
    if (!res.ok) return;
    const data = await res.json();
    const marks = data.marks;

    if (!marks.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No scores compiled in scorecard database.</td></tr>`;
      return;
    }

    tbody.innerHTML = marks.map(m => {
      const subj = mySubjects.find(s => s._id === m.subjectId?._id || s._id === m.subjectId);
      const subjName = subj ? subj.name : 'Course';
      const percentage = Math.round((m.score / m.maxScore) * 100);
      return `
        <tr>
          <td><strong>${escapeHTML(subjName)}</strong></td>
          <td><span class="badge badge-info">${escapeHTML(m.evaluationType)}</span></td>
          <td style="text-align:center; font-weight:700;">${m.score}</td>
          <td style="text-align:center;">${m.maxScore}</td>
          <td style="text-align:center; font-weight:700;">${percentage}%</td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error fetching scorecard:', error); }
}

// ── WEEKLY TIMETABLE SCHEDULE ────────────────────────────────────────────────
async function loadWeeklyClassTimetable() {
  const tbody = document.getElementById('studentTimetableBody');
  if (!tbody) return;

  const branchId = myStudentProfile.branchId?._id || myStudentProfile.branchId;
  const sem = myStudentProfile.semester;

  try {
    const res = await fetch(`/api/academic/timetable?branchId=${branchId}&semester=${sem}`, { headers: authHeader() });
    if (!res.ok) return;
    const timetables = await res.json();

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const slots = [
      '09:00 AM - 10:00 AM',
      '10:00 AM - 11:00 AM',
      '11:00 AM - 12:00 PM',
      '12:00 PM - 01:00 PM',
      '02:00 PM - 03:00 PM',
      '03:00 PM - 04:00 PM'
    ];

    tbody.innerHTML = days.map(day => {
      const cells = slots.map(slot => {
        const matches = timetables.filter(t => t.day === day && t.timeSlot === slot);
        if (!matches.length) return '<td>—</td>';
        return `
          <td>
            ${matches.map(m => `
              <div class="timetable-slot">
                <div class="timetable-subject">${escapeHTML(m.subjectId?.name || 'Subject')}</div>
                <div class="timetable-teacher">${escapeHTML(m.facultyId?.name || 'Teacher')}</div>
                <div class="timetable-room">${escapeHTML(m.classroom)}</div>
              </div>`).join('')}
          </td>`;
      }).join('');
      return `<tr><td><strong>${day}</strong></td>${cells}</tr>`;
    }).join('');
  } catch (error) { console.error('Error compiling timetable:', error); }
}

// ── LEAVE PORTAL ─────────────────────────────────────────────────────────────
async function handleLeaveApply(e) {
  e.preventDefault();
  const alertEl = document.getElementById('leaveFormAlert');
  const payload = {
    startDate: document.getElementById('leaveStart').value,
    endDate: document.getElementById('leaveEnd').value,
    reason: document.getElementById('leaveReason').value.trim()
  };
  try {
    const res = await fetch('/api/leaves/apply', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('leaveApplyForm').reset();
      await loadLeaveLedger();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Error submitting leave request.', 'danger'); }
}

async function loadLeaveLedger() {
  const tbody = document.getElementById('leaveHistoryBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/leaves/my-history', { headers: authHeader() });
    if (!res.ok) return;
    const leaves = await res.json();

    if (!leaves.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-state">No leave requests found.</td></tr>`;
      return;
    }

    tbody.innerHTML = leaves.map(l => {
      const start = new Date(l.startDate).toLocaleDateString('en-IN', { day:'numeric', month:'short' });
      const end = new Date(l.endDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
      let badge = 'badge-warning';
      if (l.status === 'Approved') badge = 'badge-success';
      if (l.status === 'Rejected') badge = 'badge-danger';
      const actioner = l.actionedBy ? escapeHTML(l.actionedBy.name) : '—';

      return `
        <tr>
          <td><strong>${start} to ${end}</strong></td>
          <td>${escapeHTML(l.reason)}</td>
          <td><span class="badge ${badge}">${l.status}</span></td>
          <td>${actioner}</td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error loading leaves history:', error); }
}

// ── ANNOUNCEMENTS BULLETIN ───────────────────────────────────────────────────
async function loadNoticesFeed() {
  const container = document.getElementById('studentNoticeBulletin');
  if (!container) return;
  try {
    const res = await fetch('/api/notices/active', { headers: authHeader() });
    if (!res.ok) return;
    const notices = await res.json();
    if (!notices.length) {
      container.innerHTML = `<div class="empty-state">No notices posted.</div>`;
      return;
    }
    container.innerHTML = notices.map(n => {
      const isAdmin = n.senderRole === 'admin';
      const date = new Date(n.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
      return `
        <div class="notice-item ${isAdmin ? 'from-admin' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <span class="badge badge-info" style="font-size:0.72rem;">${escapeHTML(n.category)}</span>
            <span style="font-size:0.75rem; color:var(--text-muted);">${date}</span>
          </div>
          <div class="notice-title">${escapeHTML(n.title)}</div>
          <div class="notice-content">${escapeHTML(n.content)}</div>
          <div class="notice-meta">
            <span>By <span class="notice-sender">${escapeHTML(n.senderId?.name || 'System')}</span> (${isAdmin ? 'Admin' : 'Faculty'})</span>
          </div>
        </div>`;
    }).join('');
  } catch (error) { console.error('Error loading notice boards:', error); }
}

// ── EXAM TIMETABLES ──────────────────────────────────────────────────────────
async function loadDatesheet() {
  const tbody = document.getElementById('studentDatesheetBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/datesheet', { headers: authHeader() });
    if (!res.ok) return;
    const dates = await res.json();
    if (!dates.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No exams scheduled at this time.</td></tr>`;
      return;
    }
    tbody.innerHTML = dates.map(d => {
      const today = new Date(); today.setHours(0,0,0,0);
      const exDate = new Date(d.examDate); exDate.setHours(0,0,0,0);
      let badge = 'exam-badge-upcoming';
      let status = 'Upcoming';
      if (exDate.getTime() === today.getTime()) { badge = 'exam-badge-today'; status = 'Today'; }
      else if (exDate < today) { badge = 'exam-badge-past'; status = 'Completed'; }

      const formatted = new Date(d.examDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
      return `
        <tr>
          <td><strong>${escapeHTML(d.subjectName)}</strong></td>
          <td><span class="badge badge-info">${escapeHTML(d.courseCode)}</span></td>
          <td>${formatted}</td>
          <td>${escapeHTML(d.examTime)}</td>
          <td>${escapeHTML(d.roomNumber)}</td>
          <td><span style="font-size:0.8rem;color:var(--text-muted);">${escapeHTML(d.instructions || 'None')}</span></td>
          <td><span class="${badge}">${status}</span></td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error loading datesheets:', error); }
}

// ── UTILITIES ────────────────────────────────────────────────────────────────
function authHeader() { return { 'Authorization': `Bearer ${localStorage.getItem('token')}` }; }
function jsonAuthHeader() { return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` }; }
function showAlert(el, msg, type) { el.className = `alert alert-${type}`; el.textContent = msg; el.style.display = 'block'; }
function logout() { localStorage.clear(); window.location.href = '/'; }
function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, t => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[t]||t));
}
