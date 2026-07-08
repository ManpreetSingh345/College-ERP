let assignedSubjectsCache = [];
let allStudentsCache = [];
let myFacultyProfile = null;

document.addEventListener('DOMContentLoaded', () => {
  verifySession();

  document.getElementById('attendanceDate').valueAsDate = new Date();
  document.getElementById('attendanceForm')?.addEventListener('submit', handleAttendanceSubmit);
  document.getElementById('gradingForm')?.addEventListener('submit', handleGradingSubmit);
  document.getElementById('assignCreateForm')?.addEventListener('submit', handleAssignmentCreate);
  document.getElementById('uploadForm')?.addEventListener('submit', handleResourceUpload);
  document.getElementById('leaveApplyForm')?.addEventListener('submit', handleLeaveApply);
  document.getElementById('facNoticeForm')?.addEventListener('submit', handleFacNoticeSubmit);
});

// ── SESSION GUARDEE ──────────────────────────────────────────────────────────
async function verifySession() {
  const token = localStorage.getItem('token');
  if (!token || localStorage.getItem('role') !== 'faculty') { logout(); return; }
  try {
    const res = await fetch('/api/auth/me', { headers: authHeader() });
    if (!res.ok) { logout(); return; }
    
    myFacultyProfile = await res.json();
    document.getElementById('facultyProfileName').textContent = myFacultyProfile.name;
    document.getElementById('facultyProfileDept').textContent = myFacultyProfile.department || 'Faculty';

    await bootstrapFacultyPortal();
  } catch { logout(); }
}

async function bootstrapFacultyPortal() {
  try {
    // 1. Fetch subjects and filter by faculty's assigned subjects
    const subRes = await fetch('/api/academic/subjects', { headers: authHeader() });
    const allSubjects = await subRes.json();

    assignedSubjectsCache = allSubjects.filter(sub => 
      myFacultyProfile.assignedSubjects.includes(sub._id)
    );

    populateSubjectDropdowns();

    // 2. Fetch all students cache
    const studRes = await fetch('/api/auth/students', { headers: authHeader() });
    allStudentsCache = await studRes.json();
    populateStudentChecklists();

    // 3. Load other dashboards
    await loadFacultyTimetable();
    await loadFacultyLeaves();
    await loadAssignmentsList();
    await loadFacNotices();
    await loadFacDatesheet();
  } catch (error) {
    console.error('Error bootstrapping faculty portal:', error);
  }
}

// ── Dropdowns Populator ──────────────────────────────────────────────────────
function populateSubjectDropdowns() {
  const dropdowns = ['gradeSubject', 'bulkSubject', 'assignSubject', 'materialSubject', 'browseSubjectSelect'];
  dropdowns.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const initialText = id === 'bulkSubject' || id === 'browseSubjectSelect' ? '-- Choose Subject --' : '-- Choose Subject --';
    el.innerHTML = `<option value="">${initialText}</option>` + 
      assignedSubjectsCache.map(s => `<option value="${s._id}">${s.name} (${s.code})</option>`).join('');
  });
}

function populateStudentChecklists() {
  // Populate individual grading dropdown
  const studSelect = document.getElementById('gradeStudent');
  if (studSelect) {
    studSelect.innerHTML = `<option value="">-- Choose Student --</option>` + 
      allStudentsCache.map(s => `<option value="${s._id}">${s.name} (${s.rollNumber})</option>`).join('');
  }

  // Populate attendance checklist
  const rosterContainer = document.getElementById('attendanceRosterList');
  if (rosterContainer) {
    if (!allStudentsCache.length) {
      rosterContainer.innerHTML = `<div class="empty-state">No students found in the database.</div>`;
      return;
    }
    rosterContainer.innerHTML = allStudentsCache.map(s => `
      <div class="attendance-row">
        <div class="attendance-info">
          <span class="attendance-name">${escapeHTML(s.name)}</span>
          <span class="attendance-sub">Roll: ${escapeHTML(s.rollNumber)}</span>
        </div>
        <input type="checkbox" value="${s._id}" class="custom-checkbox student-attendance-cb">
      </div>`).join('');
  }
}

// ── Switch Tabs ──────────────────────────────────────────────────────────────
function switchSection(sectionId) {
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.getElementById(sectionId).classList.add('active');
  const map = {
    attendanceSection: 'navAttendance',
    gradingSection: 'navGrading',
    assignmentSection: 'navAssignments',
    materialsSection: 'navMaterials',
    timetableSection: 'navTimetable',
    leavesSection: 'navLeaves',
    noticesSection: 'navNotices',
    datesheetSection: 'navDatesheet'
  };
  document.getElementById(map[sectionId])?.classList.add('active');
  
  if (sectionId === 'timetableSection') loadFacultyTimetable();
  if (sectionId === 'leavesSection') loadFacultyLeaves();
}

// ── ATTENDANCE SUBMITTAL ─────────────────────────────────────────────────────
async function handleAttendanceSubmit(e) {
  e.preventDefault();
  const alertEl = document.getElementById('attendanceAlert');
  const payload = {
    courseCode: document.getElementById('courseCode').value.trim().toUpperCase(),
    date: document.getElementById('attendanceDate').value,
    presentStudents: Array.from(document.querySelectorAll('.student-attendance-cb:checked')).map(cb => cb.value)
  };
  try {
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.querySelectorAll('.student-attendance-cb').forEach(cb => cb.checked = false);
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server error logging attendance.', 'danger'); }
}

// ── GRADING DESK (Individual & Bulk) ─────────────────────────────────────────
async function handleGradingSubmit(e) {
  e.preventDefault();
  const alertEl = document.getElementById('gradingAlert');
  const payload = {
    studentId: document.getElementById('gradeStudent').value,
    subjectId: document.getElementById('gradeSubject').value,
    semester: Number(document.getElementById('gradeSem').value),
    evaluationType: document.getElementById('gradeExam').value,
    score: Number(document.getElementById('gradeScore').value),
    maxScore: Number(document.getElementById('gradeMax').value)
  };

  try {
    const res = await fetch('/api/marks', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('gradingForm').reset();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Error committing grade.', 'danger'); }
}

let bulkStudentsLoaded = [];
function loadBulkStudentList() {
  const subjId = document.getElementById('bulkSubject').value;
  const sem = Number(document.getElementById('bulkSem').value);
  const tbody = document.getElementById('bulkGradingTableBody');

  if (!subjId) { alert('Please select a subject.'); return; }

  const subjectObj = assignedSubjectsCache.find(s => s._id === subjId);
  const branchId = subjectObj?.branchId?._id || subjectObj?.branchId;

  // Filter students by branch and semester
  bulkStudentsLoaded = allStudentsCache.filter(s => 
    (s.branchId?._id === branchId || s.branchId === branchId) && 
    s.semester === sem
  );

  if (!bulkStudentsLoaded.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="empty-state">No students onboarded in this department for Sem ${sem}.</td></tr>`;
    return;
  }

  tbody.innerHTML = bulkStudentsLoaded.map(s => `
    <tr>
      <td><strong>${escapeHTML(s.name)}</strong></td>
      <td><span class="badge badge-success">${escapeHTML(s.rollNumber)}</span></td>
      <td><input type="number" class="bulk-input-cell bulk-score-input" data-student-id="${s._id}" placeholder="Score" required></td>
    </tr>`).join('');
}

async function submitBulkMarks() {
  const alertEl = document.getElementById('bulkGradingAlert');
  const subjectId = document.getElementById('bulkSubject').value;
  const semester = Number(document.getElementById('bulkSem').value);
  const evaluationType = document.getElementById('bulkExam').value;
  const maxScore = Number(document.getElementById('bulkMaxScore').value);

  if (!subjectId || !maxScore) {
    showAlert(alertEl, 'Please configure all grading fields.', 'danger');
    return;
  }

  const inputs = document.querySelectorAll('.bulk-score-input');
  if (inputs.length === 0) {
    showAlert(alertEl, 'No student rows loaded to grade.', 'danger');
    return;
  }

  const marks = [];
  let valid = true;

  inputs.forEach(input => {
    const studentId = input.dataset.studentId;
    const scoreVal = input.value;
    if (scoreVal === '') {
      valid = false;
    }
    marks.push({
      studentId,
      subjectId,
      semester,
      evaluationType,
      score: Number(scoreVal),
      maxScore
    });
  });

  if (!valid) {
    showAlert(alertEl, 'Please fill in scores for all students.', 'danger');
    return;
  }

  try {
    const res = await fetch('/api/marks/bulk', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify({ marks })
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('bulkGradingTableBody').innerHTML = `<tr><td colspan="3" class="empty-state">Grading spreadsheet completed.</td></tr>`;
    } else {
      showAlert(alertEl, data.message, 'danger');
    }
  } catch {
    showAlert(alertEl, 'Error posting grades list.', 'danger');
  }
}

// ── ASSIGNMENT DESK ──────────────────────────────────────────────────────────
async function handleAssignmentCreate(e) {
  e.preventDefault();
  const alertEl = document.getElementById('assignFormAlert');
  const formData = new FormData();
  formData.append('title', document.getElementById('assignTitle').value.trim());
  formData.append('description', document.getElementById('assignDesc').value.trim());
  formData.append('subjectId', document.getElementById('assignSubject').value);
  formData.append('dueDate', document.getElementById('assignDue').value);
  formData.append('maxMarks', Number(document.getElementById('assignMax').value));
  
  const fileInput = document.getElementById('assignFile');
  if (fileInput.files[0]) formData.append('file', fileInput.files[0]);

  try {
    const res = await fetch('/api/assignments', {
      method: 'POST',
      headers: authHeader(), // browser sets multipart boundary
      body: formData
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('assignCreateForm').reset();
      await loadAssignmentsList();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server error publishing assignment.', 'danger'); }
}

async function loadAssignmentsList() {
  const dropdown = document.getElementById('reviewAssignSelect');
  if (!dropdown) return;
  
  // Fetch assignments for all assigned subjects
  const allAssignments = [];
  for (const sub of assignedSubjectsCache) {
    try {
      const res = await fetch(`/api/assignments/subject/${sub._id}`, { headers: authHeader() });
      if (res.ok) {
        const data = await res.json();
        allAssignments.push(...data);
      }
    } catch(e) {}
  }

  dropdown.innerHTML = `<option value="">-- Choose Assignment --</option>` + 
    allAssignments.map(a => `<option value="${a._id}">${a.title} (${a.subjectId?.code || ''})</option>`).join('');
}

async function loadStudentSubmissions() {
  const assignmentId = document.getElementById('reviewAssignSelect').value;
  const tbody = document.getElementById('submissionsTableBody');
  if (!tbody) return;

  if (!assignmentId) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-state">Select an assignment above.</td></tr>`;
    return;
  }

  try {
    const res = await fetch(`/api/assignments/submissions/${assignmentId}`, { headers: authHeader() });
    if (!res.ok) return;
    const submissions = await res.json();

    if (!submissions.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-state">No students have submitted yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = submissions.map(sub => {
      const turnInDate = new Date(sub.submissionDate).toLocaleString('en-IN');
      const isGraded = sub.status === 'Evaluated';
      const scoreVal = isGraded ? sub.obtainedMarks : '';
      const remarksVal = sub.remarks || '';

      return `
        <tr>
          <td><strong>${escapeHTML(sub.studentId?.name || 'Student')}</strong><br><span style="font-size:0.75rem;color:var(--text-muted);">Roll: ${escapeHTML(sub.studentId?.rollNumber)}</span></td>
          <td>${turnInDate}</td>
          <td><a href="${escapeHTML(sub.filePath)}" class="btn-download" download target="_blank">⬇ Open Attachment</a></td>
          <td>
            <div style="display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; gap:5px; align-items:center;">
                <input type="number" class="bulk-input-cell score-field-${sub._id}" value="${scoreVal}" placeholder="Score" style="width:70px;" ${isGraded ? 'disabled' : ''}>
                <span>/ ${sub.assignmentId?.maxMarks}</span>
              </div>
              <input type="text" class="form-input remarks-field-${sub._id}" value="${remarksVal}" placeholder="Remarks" style="padding:5px; font-size:0.8rem;" ${isGraded ? 'disabled' : ''}>
              <button class="btn btn-primary" style="padding:5px; font-size:0.78rem; background-color:${isGraded?'#9ca3af':'var(--accent-green)'};" onclick="gradeStudentSubmission('${sub._id}')" ${isGraded ? 'disabled' : ''}>${isGraded ? 'Graded' : 'Commit'}</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error fetching submissions:', error); }
}

async function gradeStudentSubmission(subId) {
  const score = document.querySelector(`.score-field-${subId}`).value;
  const remarks = document.querySelector(`.remarks-field-${subId}`).value.trim();

  if (score === '') { alert('Please enter a grade score.'); return; }

  try {
    const res = await fetch(`/api/assignments/grade/${subId}`, {
      method: 'PUT',
      headers: jsonAuthHeader(),
      body: JSON.stringify({ obtainedMarks: Number(score), remarks })
    });
    const data = await res.json();
    if (res.ok) {
      alert(data.message);
      await loadStudentSubmissions();
    } else { alert(data.message); }
  } catch { alert('Error submitting grade.'); }
}

// ── E-RESOURCES UPLOAD & BROWSE ──────────────────────────────────────────────
async function handleResourceUpload(e) {
  e.preventDefault();
  const alertEl = document.getElementById('uploadAlert');
  const formData = new FormData();
  formData.append('title', document.getElementById('materialTitle').value.trim());
  formData.append('subjectId', document.getElementById('materialSubject').value);
  formData.append('category', document.getElementById('materialCategory').value);
  formData.append('file', document.getElementById('materialFile').files[0]);

  try {
    const res = await fetch('/api/materials/upload', {
      method: 'POST',
      headers: authHeader(),
      body: formData
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('uploadForm').reset();
      
      const browseId = document.getElementById('browseSubjectSelect').value;
      if (browseId === data.material.subjectId) browseResources();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Error uploading E-Resource.', 'danger'); }
}

async function browseResources() {
  const subjectId = document.getElementById('browseSubjectSelect').value;
  const container = document.getElementById('resourceFolderContainer');
  const emptyState = document.getElementById('resourcesEmptyState');

  if (!subjectId) {
    container.style.display = 'none';
    emptyState.style.display = 'block';
    return;
  }

  container.style.display = 'block';
  emptyState.style.display = 'none';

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
          <div style="display:flex; justify-content:space-between; align-items:center; padding:6px; background:#ffffff; border:1px solid #e5e7eb; border-radius:4px; font-size:0.82rem;">
            <span>📄 <strong>${escapeHTML(item.title)}</strong> <span style="font-size:0.72rem;color:var(--text-muted);">(${date})</span></span>
            <a href="${escapeHTML(item.filePath)}" class="btn-download" style="padding:4px 8px; font-size:0.75rem;" download target="_blank">⬇ Open</a>
          </div>`;
      }).join('');
    });
  } catch (error) { console.error('Error fetching E-Resources:', error); }
}

// ── MY TIMETABLE GRID ────────────────────────────────────────────────────────
async function loadFacultyTimetable() {
  const tbody = document.getElementById('facTimetableBody');
  if (!tbody || !myFacultyProfile) return;

  try {
    const res = await fetch(`/api/academic/timetable?facultyId=${myFacultyProfile._id}`, { headers: authHeader() });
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
              <div class="timetable-slot" style="background-color:#eff6ff; border-left-color:#3b82f6;">
                <div class="timetable-subject">${escapeHTML(m.subjectId?.name || 'Subject')}</div>
                <div class="timetable-room">${escapeHTML(m.classroom)}</div>
                <div style="font-size:0.7rem;color:var(--text-muted); font-weight:600;">Sem: ${m.semester} · ${escapeHTML(m.branchId?.code.toUpperCase())}</div>
              </div>`).join('')}
          </td>`;
      }).join('');
      return `<tr><td><strong>${day}</strong></td>${cells}</tr>`;
    }).join('');
  } catch (error) { console.error('Error fetching faculty timetable:', error); }
}

// ── LEAVE MANAGEMENT ─────────────────────────────────────────────────────────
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
      await loadFacultyLeaves();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Error applying for leave.', 'danger'); }
}

async function loadFacultyLeaves() {
  const tbody = document.getElementById('leaveHistoryBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/leaves/my-history', { headers: authHeader() });
    if (!res.ok) return;
    const leaves = await res.json();
    if (!leaves.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-state">No leave applications found.</td></tr>`;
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
  } catch (error) { console.error('Error fetching leaves list:', error); }
}

// ── ANNOUNCEMENTS ALERTS ─────────────────────────────────────────────────────
async function handleFacNoticeSubmit(e) {
  e.preventDefault();
  const alertEl = document.getElementById('facNoticeAlert');
  const payload = {
    title: document.getElementById('facNoticeTitle').value.trim(),
    content: document.getElementById('facNoticeContent').value.trim(),
    category: document.getElementById('facNoticeCategory').value,
    targetAudience: 'student' // Faculty can only alert students
  };
  try {
    const res = await fetch('/api/notices', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('facNoticeForm').reset();
      await loadFacNotices();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server error publishing alert.', 'danger'); }
}

async function loadFacNotices() {
  const container = document.getElementById('facNoticeBulletin');
  if (!container) return;
  try {
    const res = await fetch('/api/notices/active', { headers: authHeader() });
    if (!res.ok) return;
    const notices = await res.json();
    if (!notices.length) {
      container.innerHTML = `<div class="empty-state">No notice board broadcasts.</div>`;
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
  } catch (error) { console.error('Error loading faculty notice board:', error); }
}

// ── EXAM TIMETABLES ──────────────────────────────────────────────────────────
async function loadFacDatesheet() {
  const tbody = document.getElementById('facDatesheetBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/datesheet', { headers: authHeader() });
    if (!res.ok) return;
    const dates = await res.json();
    if (!dates.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No exams scheduled.</td></tr>`;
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
          <td><span class="${badge}">${status}</span></td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error fetching datesheets:', error); }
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
