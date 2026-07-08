// Global Cached lists for searching and dropdown rendering
let branchesCache = [];
let subjectsCache = [];
let facultiesCache = [];
let studentsCache = [];
let timetablesCache = [];

document.addEventListener('DOMContentLoaded', () => {
  checkSession();

  document.getElementById('loginForm')?.addEventListener('submit', handleLogin);
  document.getElementById('facultyRegisterForm')?.addEventListener('submit', handleFacultyRegister);
  document.getElementById('studentRegisterForm')?.addEventListener('submit', handleStudentRegister);
  document.getElementById('branchForm')?.addEventListener('submit', handleBranchRegister);
  document.getElementById('subjectForm')?.addEventListener('submit', handleSubjectRegister);
  document.getElementById('timetableForm')?.addEventListener('submit', handleTimetableSchedule);
  document.getElementById('noticeForm')?.addEventListener('submit', handlePostNotice);
  document.getElementById('datesheetForm')?.addEventListener('submit', handlePostDatesheet);
});

// ── SESSION MANAGEMENT ────────────────────────────────────────────────────────
async function checkSession() {
  const token = localStorage.getItem('token');
  if (!token) { showLoginPortal(); return; }
  try {
    const res = await fetch('/api/auth/me', { headers: authHeader() });
    if (res.ok) { handleRoleRedirection(await res.json()); }
    else { logout(); }
  } catch { showLoginPortal(); }
}

function showLoginPortal() {
  document.getElementById('loginPortal').style.display = 'flex';
  document.getElementById('adminDashboard').style.display = 'none';
}

async function handleRoleRedirection(user) {
  if (user.role === 'admin') {
    document.getElementById('loginPortal').style.display = 'none';
    document.getElementById('adminDashboard').style.display = 'flex';
    document.getElementById('adminProfileName').textContent = user.name;
    
    // Initial data load bootstrap
    await loadInitialData();
  } else if (user.role === 'faculty') {
    window.location.href = '/faculty';
  } else if (user.role === 'student') {
    window.location.href = '/student';
  }
}

async function loadInitialData() {
  try {
    // 1. Fetch branches & subjects first for dependencies
    await loadBranches();
    await loadSubjects();

    // 2. Load other roster and administrative reports
    await loadFacultyRoster();
    await loadStudentRoster();
    await loadPendingLeaves();
    await loadAdminNotices();
    await loadAdminDatesheet();
    await loadAuditLogs();

    // 3. Load active timetable grid
    await browseTimetables();
  } catch (error) {
    console.error('Error bootstrapping admin portal:', error);
  }
}

// ── Login handler ─────────────────────────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const alertEl = document.getElementById('loginAlert');
  const btn = document.getElementById('loginSubmitBtn');

  alertEl.style.display = 'none';
  btn.disabled = true;
  btn.textContent = 'Verifying credentials...';

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.user.role);
      handleRoleRedirection(data.user);
    } else {
      showAlert(alertEl, data.message || 'Authentication failed.', 'danger');
      btn.disabled = false;
      btn.textContent = 'Sign In securely';
    }
  } catch {
    showAlert(alertEl, 'Server connection failed.', 'danger');
    btn.disabled = false;
    btn.textContent = 'Sign In securely';
  }
}

// ── Navigation ───────────────────────────────────────────────────────────────
function switchSection(sectionId) {
  document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  document.getElementById(sectionId).classList.add('active');
  const navMap = {
    facultySection: 'navFaculty',
    studentSection: 'navStudent',
    branchesSection: 'navBranches',
    timetableSection: 'navTimetable',
    leavesSection: 'navLeaves',
    noticeSection: 'navNotices',
    datesheetSection: 'navDatesheet',
    auditSection: 'navAudit'
  };
  document.getElementById(navMap[sectionId])?.classList.add('active');

  // Trigger specific reloads if needed
  if (sectionId === 'auditSection') loadAuditLogs();
  if (sectionId === 'leavesSection') loadPendingLeaves();
}

// ── BRANCH MANAGEMENT ────────────────────────────────────────────────────────
async function loadBranches() {
  try {
    const res = await fetch('/api/academic/branches', { headers: authHeader() });
    if (res.ok) {
      branchesCache = await res.json();
      renderBranchesList();
      populateBranchDropdowns();
    }
  } catch (error) { console.error('Error fetching branches:', error); }
}

function renderBranchesList() {
  const tbody = document.getElementById('branchTableBody');
  if (!tbody) return;
  if (!branchesCache.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="empty-state">No academic branches defined.</td></tr>`;
    return;
  }
  tbody.innerHTML = branchesCache.map(b => `
    <tr>
      <td><strong>${escapeHTML(b.name)}</strong></td>
      <td><span class="badge badge-info">${escapeHTML(b.code)}</span></td>
      <td><button class="btn btn-danger" style="padding:6px 12px;font-size:0.8rem;" onclick="deleteBranch('${b._id}')">Delete</button></td>
    </tr>`).join('');
}

function populateBranchDropdowns() {
  const dropdowns = ['subjBranch', 'studentBranch', 'ttBranch', 'ttFilterBranch', 'noticeBranch', 'promoteBranchSelect'];
  dropdowns.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const initialOption = id === 'noticeBranch' ? '<option value="">-- Apply to All Branches --</option>' : '';
    el.innerHTML = initialOption + branchesCache.map(b => `<option value="${b._id}">${b.name} (${b.code.toUpperCase()})</option>`).join('');
  });

  // Populate Department Designation dropdown
  const facDept = document.getElementById('facultyDept');
  if (facDept) {
    facDept.innerHTML = branchesCache.map(b =>
      `<option value="${b.name}" data-branch-id="${b._id}">${b.name}</option>`
    ).join('');
    // Trigger initial subject filter for first option
    if (branchesCache.length > 0) {
      filterSubjectsByBranch(branchesCache[0].name);
    }
  }
}

// ── Filter subjects multi-select by department branch name ────────────────────
function filterSubjectsByBranch(selectedBranchName) {
  const sel = document.getElementById('facultyAssignSubjects');
  const hint = document.getElementById('noSubjectsHint');
  if (!sel) return;

  // Find the branch object matching the name selected
  const branch = branchesCache.find(b => b.name === selectedBranchName);
  if (!branch) return;

  const filtered = subjectsCache.filter(s =>
    s.branchId?._id === branch._id || s.branchId === branch._id
  );

  sel.innerHTML = filtered.map(s =>
    `<option value="${s._id}">${s.name} (${s.code})</option>`
  ).join('');

  if (hint) {
    hint.style.display = filtered.length === 0 ? 'block' : 'none';
  }
}

async function handleBranchRegister(e) {
  e.preventDefault();
  const alertEl = document.getElementById('branchFormAlert');
  const payload = {
    name: document.getElementById('branchName').value.trim(),
    code: document.getElementById('branchCode').value.trim(),
    description: document.getElementById('branchDesc').value.trim()
  };
  try {
    const res = await fetch('/api/academic/branches', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('branchForm').reset();
      await loadBranches();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server connection failed.', 'danger'); }
}

async function deleteBranch(id) {
  if (!confirm('Are you sure you want to delete this branch? All linked subjects, students and classes will lose references.')) return;
  try {
    const res = await fetch(`/api/academic/branches/${id}`, { method: 'DELETE', headers: authHeader() });
    if (res.ok) {
      await loadBranches();
    } else {
      const data = await res.json();
      alert(data.message);
    }
  } catch { alert('Server connection error.'); }
}

// ── SUBJECT MANAGEMENT ───────────────────────────────────────────────────────
async function loadSubjects() {
  try {
    const res = await fetch('/api/academic/subjects', { headers: authHeader() });
    if (res.ok) {
      subjectsCache = await res.json();
      renderSubjectsList();
      populateSubjectsDropdowns();
    }
  } catch (error) { console.error('Error fetching subjects:', error); }
}

function renderSubjectsList() {
  const tbody = document.getElementById('subjectTableBody');
  if (!tbody) return;
  if (!subjectsCache.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No academic subjects defined.</td></tr>`;
    return;
  }
  tbody.innerHTML = subjectsCache.map(s => `
    <tr>
      <td><strong>${escapeHTML(s.name)}</strong></td>
      <td><span class="badge badge-info">${escapeHTML(s.code)}</span></td>
      <td>${escapeHTML(s.branchId?.name || '—')}</td>
      <td>Semester ${s.semester}</td>
      <td><button class="btn btn-danger" style="padding:6px 12px;font-size:0.8rem;" onclick="deleteSubject('${s._id}')">Delete</button></td>
    </tr>`).join('');
}

function populateSubjectsDropdowns() {
  // Populate faculty assignment selection
  const facultySel = document.getElementById('facultyAssignSubjects');
  if (facultySel) {
    facultySel.innerHTML = subjectsCache.map(s => `
      <option value="${s._id}">${s.name} (${s.code} · ${s.branchId?.code.toUpperCase() || ''})</option>
    `).join('');
  }
}

async function handleSubjectRegister(e) {
  e.preventDefault();
  const alertEl = document.getElementById('subjectFormAlert');
  const payload = {
    name: document.getElementById('subjName').value.trim(),
    code: document.getElementById('subjCode').value.trim(),
    branchId: document.getElementById('subjBranch').value,
    semester: Number(document.getElementById('subjSem').value)
  };
  try {
    const res = await fetch('/api/academic/subjects', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('subjectForm').reset();
      await loadSubjects();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server connection failed.', 'danger'); }
}

async function deleteSubject(id) {
  if (!confirm('Delete this subject?')) return;
  try {
    const res = await fetch(`/api/academic/subjects/${id}`, { method: 'DELETE', headers: authHeader() });
    if (res.ok) { await loadSubjects(); }
    else { const data = await res.json(); alert(data.message); }
  } catch { alert('Server connection error.'); }
}

// ── FACULTY CONTROL ──────────────────────────────────────────────────────────
async function loadFacultyRoster() {
  try {
    const res = await fetch('/api/auth/faculties', { headers: authHeader() });
    if (res.ok) {
      facultiesCache = await res.json();
      renderFacultyTable(facultiesCache);
      
      // Populate Timetable scheduling teacher dropdown
      const ttFac = document.getElementById('ttFaculty');
      if (ttFac) {
        ttFac.innerHTML = facultiesCache.map(f => `<option value="${f._id}">${f.name} (${f.department})</option>`).join('');
      }
    }
  } catch (error) { console.error('Error loading faculty roster:', error); }
}

function renderFacultyTable(faculties) {
  const tbody = document.getElementById('facultyTableBody');
  if (!tbody) return;
  if (!faculties.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-state">🎓 No faculty accounts created yet. Register the first instructor above.</td></tr>`;
    return;
  }
  tbody.innerHTML = faculties.map(f => {
    const initials = f.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

    // Resolve assigned subjects → compact horizontal chips
    const chips = (f.assignedSubjects && f.assignedSubjects.length > 0)
      ? f.assignedSubjects.map(subId => {
          const match = subjectsCache.find(s => s._id === subId);
          return match
            ? `<span class="subject-chip" title="${escapeHTML(match.name)}">${escapeHTML(match.code)}</span>`
            : '';
        }).join('')
      : `<span style="color:#94a3b8;font-style:italic;font-size:0.8rem;">None assigned</span>`;

    const deptShort = f.department
      ? f.department.replace('Artificial Intelligence &', 'AI &').replace('BTech ', '')
      : 'N/A';

    return `
      <tr>
        <td>
          <div class="fac-identity">
            <div class="fac-avatar">${initials}</div>
            <div>
              <div class="fac-name">${escapeHTML(f.name)}</div>
              <div class="fac-email">${escapeHTML(f.email)}</div>
            </div>
          </div>
        </td>
        <td><span class="dept-pill">🏫 ${escapeHTML(deptShort)}</span></td>
        <td><div class="subject-chips">${chips}</div></td>
        <td>
          <button class="btn-table-danger" onclick="wipeUser('${f._id}','faculty')">🗑 Remove</button>
        </td>
      </tr>`;
  }).join('');
}

// ── Real-time email duplicate checker (fires on blur) ────────────────────────
function checkFacultyEmailDuplicate(email) {
  const hint = document.getElementById('emailDuplicateHint');
  if (!hint || !email) return;
  const exists = facultiesCache.some(f => f.email.toLowerCase() === email.toLowerCase().trim());
  hint.style.display = exists ? 'block' : 'none';
}

// ── Duplicate-email modal helpers ─────────────────────────────────────────────
let pendingFacultyPayload = null;

function closeDupModal() {
  const modal = document.getElementById('dupFacultyModal');
  if (modal) modal.style.display = 'none';
  pendingFacultyPayload = null;
}

async function forceSaveFaculty() {
  closeDupModal();
  if (!pendingFacultyPayload) return;
  await submitFacultyPayload(pendingFacultyPayload);
  pendingFacultyPayload = null;
}

async function handleFacultyRegister(e) {
  e.preventDefault();
  const alertEl = document.getElementById('facultyFormAlert');
  const emailVal = document.getElementById('facultyEmail').value.trim();
  const selOptions = document.getElementById('facultyAssignSubjects').selectedOptions;
  const assignedSubjects = Array.from(selOptions).map(opt => opt.value);

  const payload = {
    name: document.getElementById('facultyName').value.trim(),
    email: emailVal,
    password: document.getElementById('facultyPassword').value,
    department: document.getElementById('facultyDept').value,
    assignedSubjects
  };

  // ── PRE-FLIGHT: check client-side cache for duplicate email ──────────────
  const duplicate = facultiesCache.find(f => f.email.toLowerCase() === emailVal.toLowerCase());
  if (duplicate) {
    pendingFacultyPayload = payload;
    const modal = document.getElementById('dupFacultyModal');
    const emailText = document.getElementById('dupModalEmailText');
    if (emailText) emailText.textContent = `"${duplicate.name}" is already using ${escapeHTML(duplicate.email)}`;
    if (modal) modal.style.display = 'flex';
    return; // Stop submit — let user decide via modal
  }

  await submitFacultyPayload(payload);
}

async function submitFacultyPayload(payload) {
  const alertEl = document.getElementById('facultyFormAlert');
  try {
    const res = await fetch('/api/auth/register-faculty', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, `✔ Faculty "${escapeHTML(payload.name)}" registered successfully.`, 'success');
      document.getElementById('facultyRegisterForm').reset();
      // Re-trigger subject filter for first branch
      if (branchesCache.length > 0) filterSubjectsByBranch(branchesCache[0].name);
      // Hide duplicate hint if previously shown
      const hint = document.getElementById('emailDuplicateHint');
      if (hint) hint.style.display = 'none';
      await loadFacultyRoster();
    } else {
      // Server-side duplicate or validation error
      if (res.status === 409 || data.message?.toLowerCase().includes('exist')) {
        showAlert(alertEl, `⚠ ${data.message} — This email is already taken.`, 'danger');
      } else {
        showAlert(alertEl, data.message, 'danger');
      }
    }
  } catch { showAlert(alertEl, 'Server connection failed.', 'danger'); }
}

// ── STUDENT CONTROL & PROMOTION ──────────────────────────────────────────────
async function loadStudentRoster() {
  try {
    const res = await fetch('/api/auth/students', { headers: authHeader() });
    if (res.ok) {
      studentsCache = await res.json();
      renderStudentTable(studentsCache);
    }
  } catch (error) { console.error('Error loading student roster:', error); }
}

function renderStudentTable(students) {
  const tbody = document.getElementById('studentTableBody');
  if (!tbody) return;
  if (!students.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-state">📚 No students onboarded yet.</td></tr>`;
    return;
  }

  // Color palette for avatars based on branch
  const branchColors = [
    'linear-gradient(135deg,#4f46e5,#7c3aed)',
    'linear-gradient(135deg,#0ea5e9,#0284c7)',
    'linear-gradient(135deg,#d97706,#b45309)',
    'linear-gradient(135deg,#dc2626,#b91c1c)',
    'linear-gradient(135deg,#059669,#047857)',
  ];
  const branchColorMap = {};
  branchesCache.forEach((b, i) => { branchColorMap[b._id] = branchColors[i % branchColors.length]; });

  tbody.innerHTML = students.map(s => {
    const initials = s.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const branchObj = branchesCache.find(b => b._id === (s.branchId?._id || s.branchId));
    const branchName = branchObj?.name || 'Unassigned';
    const branchShort = branchObj?.code.toUpperCase() || '—';
    const avatarBg = branchColorMap[s.branchId?._id || s.branchId] || branchColors[0];

    return `
      <tr>
        <td>
          <div class="stu-identity">
            <div class="stu-avatar" style="background:${avatarBg};">${initials}</div>
            <div>
              <div class="stu-name">${escapeHTML(s.name)}</div>
              <div class="stu-roll">${escapeHTML(s.email)}</div>
            </div>
          </div>
        </td>
        <td><span class="subject-chip" style="background:linear-gradient(135deg,#f0fdf4,#dcfce7);border-color:#86efac;color:#15803d;">${escapeHTML(s.rollNumber)}</span></td>
        <td><span class="dept-pill" style="background:linear-gradient(135deg,#f5f3ff,#ede9fe);border-color:#c4b5fd;color:#6d28d9;">🎓 ${escapeHTML(branchShort)}</span></td>
        <td><div class="sem-badge">${s.semester}</div></td>
        <td>
          <button class="btn-table-danger" onclick="wipeUser('${s._id}','student')">🗑 Remove</button>
        </td>
      </tr>`;
  }).join('');
}

async function handleStudentRegister(e) {
  e.preventDefault();
  const alertEl = document.getElementById('studentFormAlert');
  const payload = {
    name: document.getElementById('studentName').value.trim(),
    email: document.getElementById('studentEmail').value.trim(),
    password: document.getElementById('studentPassword').value,
    rollNumber: document.getElementById('studentRoll').value.trim(),
    branchId: document.getElementById('studentBranch').value,
    semester: Number(document.getElementById('studentSemester').value) || 1
  };
  try {
    const res = await fetch('/api/auth/register-student', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('studentRegisterForm').reset();
      await loadStudentRoster();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server connection failed.', 'danger'); }
}

async function promoteSemester() {
  const branchId = document.getElementById('promoteBranchSelect').value;
  const alertEl = document.getElementById('promotionAlert');
  if (!branchId) return;

  const branchName = branchesCache.find(b => b._id === branchId)?.name || 'selected branch';
  if (!confirm(`Are you absolutely sure you want to promote all students of branch "${branchName}" by 1 semester? This cannot be undone.`)) return;

  try {
    const res = await fetch('/api/academic/admin/promote-semester', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify({ branchId })
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      await loadStudentRoster();
    } else {
      showAlert(alertEl, data.message, 'danger');
    }
  } catch {
    showAlert(alertEl, 'Error executing promotion command.', 'danger');
  }
}

async function wipeUser(id, role) {
  if (!confirm(`Wipe this ${role} account?`)) return;
  try {
    const res = await fetch(`/api/auth/users/${id}`, { method: 'DELETE', headers: authHeader() });
    if (res.ok) {
      if (role === 'faculty') await loadFacultyRoster();
      if (role === 'student') await loadStudentRoster();
    }
  } catch { alert('Error wiping account.'); }
}

// ── TIMETABLE CONTROL ────────────────────────────────────────────────────────
function loadTtSubjects() {
  const branchId = document.getElementById('ttBranch').value;
  const sem = Number(document.getElementById('ttSem').value);
  const subjDropdown = document.getElementById('ttSubject');
  if (!subjDropdown) return;

  const filtered = subjectsCache.filter(s => s.branchId?._id === branchId && s.semester === sem);
  if (!filtered.length) {
    subjDropdown.innerHTML = `<option value="">-- No Subjects Configured for Sem ${sem} --</option>`;
  } else {
    subjDropdown.innerHTML = filtered.map(s => `<option value="${s._id}">${s.name} (${s.code})</option>`).join('');
  }
}

async function handleTimetableSchedule(e) {
  e.preventDefault();
  const alertEl = document.getElementById('timetableFormAlert');
  const payload = {
    branchId: document.getElementById('ttBranch').value,
    semester: Number(document.getElementById('ttSem').value),
    subjectId: document.getElementById('ttSubject').value,
    facultyId: document.getElementById('ttFaculty').value,
    classroom: document.getElementById('ttClassroom').value.trim(),
    day: document.getElementById('ttDay').value,
    timeSlot: document.getElementById('ttSlot').value
  };

  if (!payload.subjectId) {
    showAlert(alertEl, 'Please configure subjects for this branch and semester first.', 'danger');
    return;
  }

  try {
    const res = await fetch('/api/academic/timetable', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('timetableForm').reset();
      loadTtSubjects();
      await browseTimetables();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server connection error.', 'danger'); }
}

async function browseTimetables() {
  const branchId = document.getElementById('ttFilterBranch').value;
  const semester = Number(document.getElementById('ttFilterSem').value);
  const tbody = document.getElementById('timetableBody');
  if (!tbody || !branchId) return;

  try {
    const res = await fetch(`/api/academic/timetable?branchId=${branchId}&semester=${semester}`, { headers: authHeader() });
    if (!res.ok) return;
    const timetables = await res.json();
    timetablesCache = timetables;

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
                <button class="notice-delete-btn" style="margin-top:4px;" onclick="deleteTimetableSlot('${m._id}')">✕ Delete</button>
              </div>`).join('')}
          </td>`;
      }).join('');
      return `<tr><td><strong>${day}</strong></td>${cells}</tr>`;
    }).join('');
  } catch (error) { console.error('Error fetching timetable slots:', error); }
}

async function deleteTimetableSlot(id) {
  if (!confirm('Remove this timetable slot?')) return;
  try {
    const res = await fetch(`/api/academic/timetable/${id}`, { method: 'DELETE', headers: authHeader() });
    if (res.ok) { await browseTimetables(); }
  } catch { alert('Server error removing slot.'); }
}

// ── LEAVE APPROVALS ──────────────────────────────────────────────────────────
async function loadPendingLeaves() {
  const tbody = document.getElementById('adminLeavesBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/leaves/pending', { headers: authHeader() });
    if (!res.ok) return;
    const leaves = await res.json();
    if (!leaves.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No pending leave requests.</td></tr>`;
      return;
    }
    tbody.innerHTML = leaves.map(l => {
      const applicantName = l.applicantId?.name || 'Unknown';
      const role = l.role.charAt(0).toUpperCase() + l.role.slice(1);
      const details = `<strong>Reason:</strong> ${escapeHTML(l.reason)}`;
      const start = new Date(l.startDate).toLocaleDateString('en-IN', { day:'numeric', month:'short' });
      const end = new Date(l.endDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
      const duration = `${start} to ${end}`;
      return `
        <tr>
          <td><strong>${escapeHTML(applicantName)}</strong></td>
          <td><span class="badge ${l.role==='faculty'?'badge-warning':'badge-info'}">${role}</span></td>
          <td>${details}</td>
          <td>${duration}</td>
          <td>
            <button class="btn btn-primary" style="padding:6px 12px;font-size:0.8rem;background-color:var(--accent-green);" onclick="reviewLeave('${l._id}','Approved')">Approve</button>
            <button class="btn btn-danger" style="padding:6px 12px;font-size:0.8rem;" onclick="reviewLeave('${l._id}','Rejected')">Reject</button>
          </td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error loading pending leaves:', error); }
}

async function reviewLeave(id, status) {
  try {
    const res = await fetch(`/api/leaves/review/${id}`, {
      method: 'PUT',
      headers: jsonAuthHeader(),
      body: JSON.stringify({ status })
    });
    if (res.ok) { await loadPendingLeaves(); }
  } catch { alert('Error actioning leave request.'); }
}

// ── BROADCAST NOTICES ────────────────────────────────────────────────────────
async function handlePostNotice(e) {
  e.preventDefault();
  const alertEl = document.getElementById('noticeFormAlert');
  const payload = {
    title: document.getElementById('noticeTitle').value.trim(),
    content: document.getElementById('noticeContent').value.trim(),
    category: document.getElementById('noticeCategory').value,
    targetAudience: document.getElementById('noticeTarget').value,
    branchId: document.getElementById('noticeBranch').value || null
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
      document.getElementById('noticeForm').reset();
      await loadAdminNotices();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server connection error.', 'danger'); }
}

async function loadAdminNotices() {
  const container = document.getElementById('adminNoticeBulletin');
  if (!container) return;
  try {
    const res = await fetch('/api/notices/active', { headers: authHeader() });
    if (!res.ok) return;
    const notices = await res.json();
    if (!notices.length) {
      container.innerHTML = `<div class="empty-state">No announcements published.</div>`;
      return;
    }
    container.innerHTML = notices.map(n => {
      const isAdmin = n.senderRole === 'admin';
      const date = new Date(n.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
      const branchText = n.branchId ? ` · Dept: ${n.branchId.code.toUpperCase()}` : '';
      return `
        <div class="notice-item ${isAdmin ? 'from-admin' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <span class="badge badge-info" style="font-size:0.72rem;">${escapeHTML(n.category)}</span>
            <span style="font-size:0.75rem; color:var(--text-muted);">${date}</span>
          </div>
          <div class="notice-title">${escapeHTML(n.title)}</div>
          <div class="notice-content">${escapeHTML(n.content)}</div>
          <div class="notice-meta">
            <span>By <span class="notice-sender">${escapeHTML(n.senderId?.name || 'System')}</span> · Target: ${n.targetAudience}${branchText}</span>
            <button class="notice-delete-btn" onclick="deleteNotice('${n._id}')">✕ Delete</button>
          </div>
        </div>`;
    }).join('');
  } catch (error) { console.error('Error fetching admin notices:', error); }
}

async function deleteNotice(id) {
  if (!confirm('Delete this notice?')) return;
  try {
    const res = await fetch(`/api/notices/${id}`, { method: 'DELETE', headers: authHeader() });
    if (res.ok) { await loadAdminNotices(); }
  } catch { alert('Error deleting notice.'); }
}

// ── EXAMS DATESHEETS ──────────────────────────────────────────────────────────
async function handlePostDatesheet(e) {
  e.preventDefault();
  const alertEl = document.getElementById('datesheetFormAlert');
  const payload = {
    subjectName: document.getElementById('dsSubjectName').value.trim(),
    courseCode: document.getElementById('dsCourseCode').value.trim(),
    examDate: document.getElementById('dsExamDate').value,
    examTime: document.getElementById('dsExamTime').value.trim(),
    duration: document.getElementById('dsDuration').value.trim(),
    roomNumber: document.getElementById('dsRoom').value.trim(),
    instructions: document.getElementById('dsInstructions').value.trim()
  };
  try {
    const res = await fetch('/api/datesheet', {
      method: 'POST',
      headers: jsonAuthHeader(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok) {
      showAlert(alertEl, data.message, 'success');
      document.getElementById('datesheetForm').reset();
      await loadAdminDatesheet();
    } else { showAlert(alertEl, data.message, 'danger'); }
  } catch { showAlert(alertEl, 'Server connection failed.', 'danger'); }
}

async function loadAdminDatesheet() {
  const tbody = document.getElementById('adminDatesheetBody');
  if (!tbody) return;
  try {
    const res = await fetch('/api/datesheet', { headers: authHeader() });
    if (!res.ok) return;
    const datesheets = await res.json();
    if (!datesheets.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No exams scheduled.</td></tr>`;
      return;
    }
    tbody.innerHTML = datesheets.map(d => {
      const formattedDate = new Date(d.examDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
      return `
        <tr>
          <td><strong>${escapeHTML(d.subjectName)}</strong></td>
          <td><span class="badge badge-info">${escapeHTML(d.courseCode)}</span></td>
          <td>${formattedDate}</td>
          <td>${escapeHTML(d.examTime)}</td>
          <td>${escapeHTML(d.roomNumber)}</td>
          <td><button class="btn btn-danger" style="padding:6px 12px;font-size:0.8rem;" onclick="deleteDatesheet('${d._id}')">Delete</button></td>
        </tr>`;
    }).join('');
  } catch (error) { console.error('Error fetching datesheets:', error); }
}

async function deleteDatesheet(id) {
  if (!confirm('Remove this exam from the timetable?')) return;
  try {
    const res = await fetch(`/api/datesheet/${id}`, { method: 'DELETE', headers: authHeader() });
    if (res.ok) { await loadAdminDatesheet(); }
  } catch { alert('Error deleting datesheet entry.'); }
}

// ── AUDIT LOGS ───────────────────────────────────────────────────────────────
async function loadAuditLogs() {
  const container = document.getElementById('auditLogsContainer');
  if (!container) return;
  try {
    const res = await fetch('/api/auth/admin/audit-logs', { headers: authHeader() });
    if (!res.ok) return;
    const logs = await res.json();
    if (!logs.length) {
      container.innerHTML = `<div class="empty-state">No log entries recorded.</div>`;
      return;
    }
    container.innerHTML = logs.map(log => {
      const date = new Date(log.timestamp).toLocaleString('en-IN');
      const operator = log.userId ? `${escapeHTML(log.userId.name)} (${escapeHTML(log.userId.role.toUpperCase())})` : 'System';
      let actionClass = 'audit-badge-create';
      if (log.action.includes('UPDATE')) actionClass = 'audit-badge-update';
      if (log.action.includes('DELETE') || log.action.includes('WIPE')) actionClass = 'audit-badge-delete';
      if (log.action.includes('PROMOTION')) actionClass = 'audit-badge-promote';

      return `
        <div class="audit-log-item">
          <span class="audit-badge ${actionClass}">${escapeHTML(log.action)}</span>
          <span class="audit-details">${escapeHTML(log.details)}</span>
          <div class="audit-meta">
            <div>By: ${operator}</div>
            <div class="audit-time">${date} · IP: ${escapeHTML(log.ipAddress)}</div>
          </div>
        </div>`;
    }).join('');
  } catch (error) { console.error('Error loading audit logs:', error); }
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
