// admin.js — Trang quản lý Admin & Giáo viên trực quan (1.3.1)

let currentAdminTab = 'classes';
let adminSelectedClass = null;
let adminStudentClassFilter = '';
let cachedAdminSettingsSnapshot = null;

function initAdminPage() {
  if (!isStaff()) {
    document.getElementById('staff-command-banner-wrap').innerHTML = '';
    document.getElementById('admin-content').innerHTML = `<div class="empty-state">${rmIconBadge('lock', 'amber', 26)}<p>Bạn không có quyền truy cập trang này!</p></div>`;
    return;
  }
  const defaultTab = currentUser?.role === 'teacher' ? 'grades-manage' : 'classes';
  renderStaffCommandBanner();
  switchAdminTab(currentAdminTab || defaultTab);
}

function updateAdminTabBadges() {
  const clsCount = Object.keys(allClasses).length;
  const stuCount = Object.values(allUsers).filter(u => u.role === 'student').length;
  const subCount = Object.keys(allSubjects).length;
  const accCount = Object.keys(allUsers).length;

  const setLabel = (atab, icon, text, badgeCount) => {
    const el = document.querySelector(`.admin-tab[data-atab="${atab}"]`);
    if (el) {
      el.innerHTML = `<i class="fas ${icon}"></i> ${text}${badgeCount !== null ? ` <span class="badge badge-primary" style="font-size:10px;padding:1px 6px">${badgeCount}</span>` : ''}`;
    }
  };
  setLabel('classes', 'fa-chalkboard', 'Lớp học', clsCount);
  setLabel('students', 'fa-users', 'Học sinh', stuCount);
  setLabel('subjects', 'fa-book', 'Môn học', subCount);
  setLabel('accounts', 'fa-user-shield', 'Tài khoản', accCount);
}

async function renderStaffCommandBanner() {
  const wrap = document.getElementById('staff-command-banner-wrap');
  if (!wrap || !isStaff()) return;

  updateAdminTabBadges();

  if (isAdmin() && !cachedAdminSettingsSnapshot) {
    try {
      const r = await apiCall('/api/admin/settings');
      if (r.success && r.settings) cachedAdminSettingsSnapshot = r.settings;
    } catch {}
  }

  const classesCount = Object.keys(allClasses).length;
  const studentsCount = Object.values(allUsers).filter(u => u.role === 'student').length;
  const unassignedCount = Object.values(allUsers).filter(u => u.role === 'student' && !u.classId).length;
  const pendingReports = typeof gradeReportsPendingCount === 'number' ? gradeReportsPendingCount : 0;
  const isAdm = isAdmin();
  const isMod = isModOrAdmin() && !isAdm;
  const roleTitle = isAdm ? `${rmRoleIcon('admin', 20)} Trung Tâm Điều Hành Admin` : isMod ? `${rmRoleIcon('modder', 20)} Bảng Điều Hành Modder` : `${rmRoleIcon('teacher', 20)} Không Gian Làm Việc Giáo Viên`;
  const roleDesc = isAdm
    ? 'Quản trị toàn hệ thống, bật/tắt nhanh chế độ vận hành, bộ đếm bảo trì, xác minh email & kiểm soát tài khoản tập trung.'
    : isMod
      ? 'Hỗ trợ điều hành lớp học, ban cán sự, môn học & xem danh sách tài khoản (Modder chỉ xem, mọi thao tác chỉnh sửa tài khoản dành riêng cho Admin).'
      : 'Nhập điểm nhanh trực quan, theo dõi tiến độ lớp học, xuất báo cáo Excel/Word & quản lý thông báo.';

  const s = cachedAdminSettingsSnapshot || {};

  wrap.innerHTML = `
    <div class="staff-command-banner">
      <div class="staff-command-top">
        <div>
          <h2 style="margin:0 0 4px;font-size:21px;font-weight:800;color:white">${roleTitle}</h2>
          <p style="font-size:13px;opacity:0.92;margin:0">${roleDesc}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn-sm" style="background:#FFF8E1;color:#1A233A;font-weight:800;border:none;padding:8px 13px;border-radius:10px;cursor:pointer" onclick="switchAdminTab('grades-manage')">
            <i class="fas fa-edit"></i> Nhập điểm nhanh
          </button>
          <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.2);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.38);padding:8px 13px;border-radius:10px;cursor:pointer" onclick="openClassExportModal('excel')">
            <i class="fas fa-file-excel"></i> Xuất Excel lớp
          </button>
          <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.2);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.38);padding:8px 13px;border-radius:10px;cursor:pointer" onclick="openClassExportModal('word')">
            <i class="fas fa-file-word"></i> Xuất Word lớp
          </button>
        </div>
      </div>

      <div class="staff-command-pills">
        <span class="staff-status-chip" onclick="switchAdminTab('classes')">${rmIcon('school', 13)} ${classesCount} Lớp học</span>
        <span class="staff-status-chip" onclick="switchAdminTab('students')">${rmIcon('student', 13)} ${studentsCount} Học sinh ${unassignedCount ? `(${unassignedCount} chưa xếp lớp)` : ''}</span>
        <span class="staff-status-chip ${pendingReports > 0 ? 'warn' : ''}" onclick="openGradeReportsModal()">
          ${rmIcon('report', 13)} ${pendingReports} Báo cáo sai điểm chờ xử lý
        </span>
        <span class="staff-status-chip" onclick="navigateTo('seating')">${rmIcon('seating', 13)} Mở Sơ đồ lớp</span>
        ${isAdm ? `
          <span class="staff-status-chip ${s.maintenanceMode ? 'warn' : ''}" onclick="switchAdminTab('admin-tools')">
            ${rmIcon('warning', 13)} Bảo trì: ${s.maintenanceMode ? 'ĐANG BẬT' : 'Tắt'}
          </span>
          <span class="staff-status-chip ${s.lockPrivilegedRegister ? 'warn' : ''}" onclick="switchAdminTab('admin-tools')">
            ${rmIcon('lock', 13)} Cổng TK: ${s.lockPrivilegedRegister ? 'Đang KHÓA' : 'Đang Mở'}
          </span>
          <span class="staff-status-chip" onclick="openAdminAuditLogsModal()">${rmIcon('list', 13)} Nhật ký Admin</span>
        ` : ''}
      </div>
    </div>
  `;
}

function switchAdminTab(tab) {
  currentAdminTab = tab;
  document.querySelectorAll('.admin-tab[data-atab]').forEach(el => {
    el.classList.toggle('active', el.dataset.atab === tab);
  });
  renderStaffCommandBanner();

  switch (tab) {
    case 'classes': renderAdminClasses(); break;
    case 'students': renderAdminStudents(); break;
    case 'accounts': renderAdminAccounts(); break;
    case 'groups': renderAdminGroups(); break;
    case 'subjects': renderAdminSubjects(); break;
    case 'grades-manage': renderAdminGrades(); break;
    case 'teacher-tools': renderTeacherTools(); break;
    case 'admin-tools': renderAdminTools(); break;
  }
}

// ===== QUẢN LÝ LỚP =====
function renderAdminClasses() {
  const classes = sortClassesAZ(Object.values(allClasses));
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-chalkboard"></i> Danh sách lớp học</div>
          <button class="btn-primary btn-sm" onclick="openCreateClass()"><i class="fas fa-plus"></i> Tạo lớp mới</button>
        </div>
        ${classes.length === 0 ? `<div class="empty-state">${rmIconBadge('school', 'blue', 26)}<p>Chưa có lớp nào</p></div>` : `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Tên lớp</th><th>Mã lớp (GV+)</th><th>Năm học</th><th>Học sinh</th><th>Mô tả</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody>
              ${classes.map(cls => `
                <tr>
                  <td><strong>${escapeHtml(cls.name)}</strong></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                      <span class="badge badge-warning" style="font-family:monospace;font-size:12px;letter-spacing:1px">${escapeHtml(cls.joinCode || '—')}</span>
                      ${cls.joinCode ? `<button class="btn-icon" title="Copy mã lớp" onclick="copyClassCode('${escapeHtml(cls.joinCode)}')"><i class="fas fa-copy" style="color:var(--primary);font-size:12px"></i></button>` : ''}
                      <button class="btn-icon" title="Đổi mã lớp mới" onclick="regenerateClassCode('${cls.id}')"><i class="fas fa-sync-alt" style="color:var(--success);font-size:12px"></i></button>
                    </div>
                  </td>
                  <td>${cls.year || '—'}–${(cls.year||0)+1}</td>
                  <td>${Object.keys(cls.students||{}).length} học sinh</td>
                  <td>${escapeHtml(cls.description || '—')}</td>
                  <td class="actions">
                    <button class="btn-secondary btn-sm" onclick="openEditClass('${cls.id}')"><i class="fas fa-edit"></i></button>
                    ${isModOrAdmin() ? `<button class="btn-danger btn-sm" onclick="deleteClass('${cls.id}')"><i class="fas fa-trash"></i></button>` : ''}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`}
      </div>
    </div>
  `;
}

function copyClassCode(code) {
  navigator.clipboard?.writeText(code).then(() => {
    showToast(`Đã sao chép mã lớp: ${code}`, 'success');
  }).catch(() => {
    showToast(`Mã lớp: ${code}`, 'info');
  });
}

async function regenerateClassCode(classId) {
  const cls = allClasses[classId];
  const ok = await confirmDialog({
    title: 'Đổi mã lớp học mới',
    icon: 'fa-sync-alt',
    tone: 'warning',
    targetLabel: `Lớp ${cls?.name || ''}`,
    message: `Mã lớp hiện tại (${cls?.joinCode || '—'}) sẽ hết hiệu lực ngay lập tức sau khi đổi.`,
    confirmText: 'Tạo mã mới'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/class/${classId}/regenerate-code`, 'POST');
    if (res.success) {
      allClasses[classId].joinCode = res.joinCode;
      showToast(`Đã đổi mã lớp mới: ${res.joinCode}`, 'success');
      renderAdminClasses();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openCreateClass() {
  openModal(`
    <div class="modal-title"><i class="fas fa-chalkboard"></i> Tạo lớp học mới</div>
    <div class="form-group"><label>Tên lớp *</label><input type="text" id="cls-name" class="form-input" placeholder="VD: 7A1, 8B2..."/></div>
    <div class="form-row">
      <div class="form-group"><label>Năm học</label><input type="number" id="cls-year" class="form-input" value="${new Date().getFullYear()}" min="2020" max="2040"/></div>
      <div class="form-group"><label>Mã lớp (để trống = tự tạo ngẫu nhiên)</label><input type="text" id="cls-joincode" class="form-input" placeholder="VD: RM7A1" style="text-transform:uppercase"/></div>
    </div>
    <div class="form-group"><label>Mô tả</label><input type="text" id="cls-desc" class="form-input" placeholder="Lớp chọn, lớp thường..."/></div>
    <div class="form-actions">
      <button class="btn-primary" onclick="createClass()"><i class="fas fa-plus"></i> Tạo lớp</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function createClass() {
  const name = document.getElementById('cls-name').value.trim();
  const year = document.getElementById('cls-year').value;
  const description = document.getElementById('cls-desc').value.trim();
  const joinCode = document.getElementById('cls-joincode')?.value.trim() || '';
  if (!name) { showToast('Nhập tên lớp!', 'warning'); return; }
  
  try {
    const res = await apiCall('/api/class', 'POST', { name, year: Number(year), description, joinCode });
    if (res.success) {
      allClasses[res.id] = res.class;
      showToast(`Tạo lớp "${name}" thành công! Mã lớp: ${res.class.joinCode || ''}`, 'success');
      closeModal();
      renderAdminClasses();
      renderHome();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

function openEditClass(classId) {
  const cls = allClasses[classId];
  if (!cls) return;
  openModal(`
    <div class="modal-title"><i class="fas fa-edit"></i> Chỉnh sửa lớp</div>
    <div class="form-group"><label>Tên lớp</label><input type="text" id="edit-cls-name" class="form-input" value="${cls.name}"/></div>
    <div class="form-row">
      <div class="form-group"><label>Năm học</label><input type="number" id="edit-cls-year" class="form-input" value="${cls.year||''}"/></div>
      <div class="form-group"><label>Mô tả</label><input type="text" id="edit-cls-desc" class="form-input" value="${cls.description||''}"/></div>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="updateClass('${classId}')"><i class="fas fa-save"></i> Lưu</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function updateClass(classId) {
  const name = document.getElementById('edit-cls-name').value.trim();
  const year = Number(document.getElementById('edit-cls-year').value);
  const description = document.getElementById('edit-cls-desc').value.trim();
  try {
    const res = await apiCall(`/api/class/${classId}`, 'PUT', { name, year, description });
    if (res.success) {
      allClasses[classId] = { ...allClasses[classId], name, year, description };
      showToast('Cập nhật lớp thành công!', 'success');
      closeModal(); renderAdminClasses();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

async function deleteClass(classId) {
  const cls = allClasses[classId];
  if (!cls) return;
  const stuCount = Object.keys(cls.students || {}).length;
  const grpCount = Object.keys(cls.groups || {}).length;

  const { confirmed, extras } = await showConfirmModal({
    title: 'Xóa lớp học khỏi hệ thống',
    icon: 'fa-trash-alt',
    tone: 'danger',
    targetLabel: `Lớp ${cls.name} (${cls.year || ''}–${(cls.year || 0) + 1})`,
    message: `Bạn chuẩn bị xóa vĩnh viễn lớp "${cls.name}". Thao tác này không thể hoàn tác!`,
    details: [
      `Hiện có ${stuCount} học sinh và ${grpCount} tổ nhóm trong lớp.`,
      'Mã lớp, sơ đồ chỗ ngồi và báo cáo sai điểm của lớp sẽ bị xóa.',
      'Hồ sơ các học sinh trong lớp sẽ tự động được gỡ liên kết lớp để có thể vào lớp mới.'
    ],
    extraCheckboxes: [
      {
        id: 'confirm-purge-class-data',
        label: 'Xóa kèm toàn bộ điểm số, điểm trật tự và tin nhắn chat của lớp này',
        checked: false
      }
    ],
    requireCheck: true,
    checkLabel: `Tôi xác nhận muốn xóa vĩnh viễn lớp "${cls.name}"`,
    confirmText: 'Xác nhận Xóa lớp'
  });
  if (!confirmed) return;

  const purge = Boolean(extras['confirm-purge-class-data']);
  try {
    const res = await apiCall(`/api/class/${classId}?purgeData=${purge ? '1' : '0'}`, 'DELETE');
    if (res.success) {
      delete allClasses[classId];
      Object.values(allUsers).forEach(u => {
        if (u && u.classId === classId) u.classId = '';
      });
      if (currentUser && currentUser.classId === classId) {
        currentUser.classId = '';
      }
      showToast(`Đã xóa lớp "${cls.name}"${purge ? ' và toàn bộ dữ liệu liên quan' : ''}!`, 'success');
      renderAdminClasses();
      renderHome();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

// ===== QUẢN LÝ HỌC SINH =====
function buildAdminStudentsRowsHtml(filtered) {
  if (filtered.length === 0) {
    return `<div class="empty-state">${rmIconBadge('student', 'blue', 26)}<p>Không tìm thấy học sinh phù hợp bộ lọc</p></div>`;
  }
  return `
    <div class="table-responsive">
      <table class="data-table">
        <thead><tr><th>Học sinh</th><th>Mã HS</th><th>Email</th><th>Lớp</th><th>Chức vụ</th><th>Biệt danh</th><th style="text-align:right">Thao tác</th></tr></thead>
        <tbody>
          ${filtered.map(u => `
            <tr>
              <td><strong>${rmIcon('student', 13)} ${escapeHtml(u.fullName || '—')}</strong></td>
              <td>${escapeHtml(u.studentCode || '—')}</td>
              <td><small>${escapeHtml(u.email)}</small></td>
              <td>${u.classId && allClasses[u.classId] ? `<span class="badge badge-primary">${rmIcon('school', 12)} ${escapeHtml(allClasses[u.classId].name)}</span>` : '<span class="badge badge-warning">Chưa có lớp</span>'}</td>
              <td>${u.classRole ? getClassRoleBadge(u.classRole) : '<span class="text-muted">Thành viên</span>'}</td>
              <td>${u.nickname ? `<span class="nickname-badge">${rmIcon('tag', 11)} ${escapeHtml(u.nickname)}</span>` : '—'}</td>
              <td class="actions">
                <button class="btn-secondary btn-sm" title="Xem nhanh bảng điểm" onclick="jumpToStudentGrades('${u.classId || ''}','${u.uid}')" ${!u.classId ? 'disabled style="opacity:0.4"' : ''}><i class="fas fa-table"></i></button>
                ${isModOrAdmin() ? `<button class="btn-secondary btn-sm" title="Phân quyền ban cán sự" onclick="openSetClassRole('${u.uid}')"><i class="fas fa-user-tie"></i></button>` : ''}
                <button class="btn-secondary btn-sm" title="Đặt biệt danh" onclick="openSetNickname('${u.uid}')"><i class="fas fa-tag"></i></button>
                <button class="btn-secondary btn-sm" title="Sửa thông tin" onclick="openEditStudent('${u.uid}')"><i class="fas fa-edit"></i></button>
                ${u.classId ? `<button class="btn-danger btn-sm" onclick="removeStudentFromClass('${u.uid}', '${u.classId}')"><i class="fas fa-sign-out-alt"></i> Xóa khỏi lớp</button>` : ''}
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function getFilteredAdminStudents() {
  const allStudents = sortUsersAZ(Object.values(allUsers).filter(u => u.role === 'student'));
  const q = (document.getElementById('stu-search')?.value || '').trim().toLowerCase();
  const classFilter = adminStudentClassFilter;
  const filtered = allStudents.filter(u => {
    if (classFilter === '__none__' && u.classId) return false;
    if (classFilter && classFilter !== '__none__' && u.classId !== classFilter) return false;
    if (q) {
      const clsName = u.classId && allClasses[u.classId]?.name ? allClasses[u.classId].name : '';
      const hay = `${u.fullName || ''} ${u.nickname || ''} ${u.studentCode || ''} ${u.email || ''} ${clsName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return { allStudents, filtered };
}

function filterAdminStudentsTable() {
  const wrap = document.getElementById('admin-students-table-wrap');
  if (!wrap) {
    renderAdminStudents();
    return;
  }
  const { allStudents, filtered } = getFilteredAdminStudents();
  const countEl = document.getElementById('stu-filter-count');
  if (countEl) countEl.textContent = `${filtered.length}/${allStudents.length}`;
  wrap.innerHTML = buildAdminStudentsRowsHtml(filtered);
}

function renderAdminStudents() {
  const prevQ = document.getElementById('stu-search')?.value || '';
  const allStudents = sortUsersAZ(Object.values(allUsers).filter(u => u.role === 'student'));
  const sortedClasses = sortClassesAZ(Object.values(allClasses));
  const classFilter = adminStudentClassFilter;
  const assignedCount = allStudents.filter(u => u.classId && allClasses[u.classId]).length;
  const unassignedCount = allStudents.length - assignedCount;

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-kpi-bar" style="margin-bottom:14px">
        <div class="admin-kpi-pill"><strong>${allStudents.length}</strong><span>Tổng học sinh</span></div>
        <div class="admin-kpi-pill"><strong style="color:var(--success)">${assignedCount}</strong><span>${rmIcon('school', 13)} Đã xếp lớp</span></div>
        <div class="admin-kpi-pill"><strong style="color:${unassignedCount ? '#E65100' : 'var(--success)'}">${unassignedCount}</strong><span>${rmIcon('clock', 13)} Chưa vào lớp</span></div>
      </div>

      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-users"></i> Danh sách học sinh (<span id="stu-filter-count">${allStudents.length}/${allStudents.length}</span>)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input type="text" id="stu-search" class="form-input" style="width:205px;padding:7px 11px" placeholder="Tìm tên, mã HS, biệt danh..." value="${escapeHtml(prevQ)}" oninput="filterAdminStudentsTable()"/>
            <select id="filter-class-students" class="form-select" onchange="adminStudentClassFilter=this.value; filterAdminStudentsTable()">
              <option value="">Tất cả lớp</option>
              <option value="__none__" ${classFilter === '__none__' ? 'selected' : ''}>Chưa xếp lớp (${unassignedCount})</option>
              ${sortedClasses.map(c => `<option value="${c.id}" ${classFilter === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        
        <div class="admin-section-header" style="background:#EEF6FF;padding:14px 16px;border-radius:var(--radius-sm);margin-bottom:16px;border:1px solid #CFE2F7">
          <div class="admin-section-title" style="font-size:14px"><i class="fas fa-user-plus"></i> Thêm nhanh học sinh vào lớp</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="add-student-uid" class="form-select">
              <option value="">-- Chọn học sinh --</option>
              ${allStudents.map(u => `<option value="${u.uid}">${escapeHtml(u.fullName || u.email)} ${u.classId ? `(đang ở ${escapeHtml(allClasses[u.classId]?.name || '')})` : '(chưa có lớp)'}</option>`).join('')}
            </select>
            <select id="add-student-class" class="form-select">
              <option value="">-- Chọn lớp --</option>
              ${sortedClasses.map(c => `<option value="${c.id}" ${classFilter === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <button class="btn-primary btn-sm" onclick="addStudentToClass()"><i class="fas fa-plus"></i> Thêm vào lớp</button>
          </div>
        </div>
        
        <div id="admin-students-table-wrap"></div>
      </div>
    </div>
  `;

  filterAdminStudentsTable();
}

function jumpToStudentGrades(classId, uid) {
  if (!classId || !uid) return;
  navigateTo('grades');
  setTimeout(() => {
    const cSel = document.getElementById('grades-class-select');
    if (cSel) {
      cSel.value = classId;
      loadGradesForClass().then(() => {
        const sSel = document.getElementById('grades-student-select');
        if (sSel) { sSel.value = uid; loadStudentGrades(); }
      });
    }
  }, 150);
}

async function addStudentToClass() {
  const uid = document.getElementById('add-student-uid').value;
  const classId = document.getElementById('add-student-class').value;
  if (!uid || !classId) { showToast('Chọn học sinh và lớp!', 'warning'); return; }
  
  try {
    const res = await apiCall(`/api/class/${classId}/students`, 'POST', { uid });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], classId };
      if (allClasses[classId].students) allClasses[classId].students[uid] = { uid, joinedAt: Date.now() };
      else allClasses[classId].students = { [uid]: { uid, joinedAt: Date.now() } };
      showToast('Đã thêm học sinh vào lớp!', 'success');
      renderAdminStudents();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

async function removeStudentFromClass(uid, classId) {
  const u = allUsers[uid] || {};
  const cls = allClasses[classId] || {};
  const ok = await confirmDialog({
    title: 'Xóa học sinh khỏi lớp',
    icon: 'fa-sign-out-alt',
    tone: 'warning',
    targetLabel: `${u.fullName || u.email || uid} — Lớp ${cls.name || ''}`,
    message: 'Học sinh sẽ được gỡ khỏi danh sách lớp này (tài khoản vẫn được giữ nguyên).',
    confirmText: 'Xóa khỏi lớp'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/class/${classId}/students/${uid}`, 'DELETE');
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], classId: null };
      delete allClasses[classId]?.students?.[uid];
      showToast('Đã xóa khỏi lớp!', 'success');
      renderAdminStudents();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

function openSetClassRole(uid) {
  const u = allUsers[uid];
  if (!u) return;
  const presetKeys = Object.keys(CLASS_ROLES);
  const isCustom = u.classRole && !presetKeys.includes(u.classRole);

  openModal(`
    <div class="modal-title"><i class="fas fa-user-tie"></i> Phân quyền Ban cán sự</div>
    <p style="margin-bottom:14px;color:var(--text-secondary)">Học sinh: <strong>${u.fullName || u.email}</strong></p>
    <div class="form-group">
      <label>Chọn chức vụ</label>
      <select id="class-role-select" class="form-select" style="width:100%" onchange="document.getElementById('class-role-custom-wrap').style.display = this.value==='__custom__' ? 'block' : 'none'">
        ${presetKeys.map(k => `<option value="${k}" ${u.classRole === k ? 'selected' : ''}>${CLASS_ROLES[k]}</option>`).join('')}
        <option value="__custom__" ${isCustom ? 'selected' : ''}>Chức vụ khác (tự nhập)...</option>
      </select>
    </div>
    <div class="form-group" id="class-role-custom-wrap" style="display:${isCustom ? 'block' : 'none'}">
      <label>Tên chức vụ tùy chỉnh</label>
      <input type="text" id="class-role-custom" class="form-input" value="${isCustom ? u.classRole : ''}" placeholder="VD: Tổ phó, Sao đỏ..."/>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="saveClassRole('${uid}')"><i class="fas fa-save"></i> Lưu chức vụ</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function saveClassRole(uid) {
  const sel = document.getElementById('class-role-select').value;
  const classRole = sel === '__custom__' ? document.getElementById('class-role-custom').value.trim() : sel;
  try {
    const res = await apiCall(`/api/admin/users/${uid}`, 'PUT', { classRole });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], classRole };
      showToast('Đã cập nhật chức vụ ban cán sự!', 'success');
      closeModal();
      renderAdminStudents();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openEditStudent(uid) {
  const u = allUsers[uid];
  if (!u) return;
  openModal(`
    <div class="modal-title"><i class="fas fa-user-edit"></i> Sửa thông tin học sinh</div>
    <div class="form-group"><label>Họ và tên</label><input type="text" id="edit-stu-name" class="form-input" value="${u.fullName||''}"/></div>
    <div class="form-group"><label>Mã học sinh</label><input type="text" id="edit-stu-code" class="form-input" value="${u.studentCode||''}"/></div>
    <div class="form-group"><label>Biệt danh</label><input type="text" id="edit-stu-nick" class="form-input" value="${u.nickname||''}"/></div>
    <div class="form-actions">
      <button class="btn-primary" onclick="saveEditStudent('${uid}')"><i class="fas fa-save"></i> Lưu</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function saveEditStudent(uid) {
  const fullName = document.getElementById('edit-stu-name').value.trim();
  const studentCode = document.getElementById('edit-stu-code').value.trim();
  const nickname = document.getElementById('edit-stu-nick').value.trim();
  try {
    const res = await apiCall(`/api/admin/users/${uid}`, 'PUT', { fullName, studentCode, nickname });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], fullName, studentCode, nickname };
      showToast('Cập nhật thành công!', 'success');
      closeModal(); renderAdminStudents();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

// ===== QUẢN LÝ TỔ NHÓM =====
function renderAdminGroups() {
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-layer-group"></i> Quản lý tổ nhóm</div>
          <select id="group-class-select" class="form-select" onchange="loadGroupsForClass()">
            <option value="">-- Chọn lớp --</option>
            ${sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
          </select>
        </div>
        <div id="groups-content"><div class="empty-state">${rmIconBadge('users', 'blue', 26)}<p>Chọn lớp để quản lý tổ nhóm</p></div></div>
      </div>
    </div>
  `;
}

function loadGroupsForClass() {
  const classId = document.getElementById('group-class-select').value;
  if (!classId) return;
  adminSelectedClass = classId;
  const cls = allClasses[classId];
  const groups = sortGroupsAZ(Object.values(cls.groups || {}));
  const students = sortUsersAZ(Object.keys(cls.students || {}).map(uid => allUsers[uid]).filter(Boolean));
  const groupedUids = new Set();
  groups.forEach(g => Object.keys(g.members || {}).forEach(uid => groupedUids.add(uid)));
  const unassignedStudents = students.filter(s => !groupedUids.has(s.uid));

  document.getElementById('groups-content').innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
      <span class="badge badge-primary">${rmIcon('student', 12)} Tổng HS lớp: ${students.length}</span>
      <span class="badge badge-success">${rmIcon('users', 12)} Đã xếp tổ: ${groupedUids.size}</span>
      <span class="badge ${unassignedStudents.length ? 'badge-warning' : 'badge-success'}">${rmIcon('clock', 12)} Chưa có tổ: ${unassignedStudents.length}</span>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">
      <input type="text" id="new-group-name" class="form-input" style="flex:1;min-width:180px" placeholder="Tên tổ (VD: Tổ 1, Tổ 2...)"/>
      <button class="btn-primary btn-sm" onclick="createGroup('${classId}')"><i class="fas fa-plus"></i> Thêm tổ</button>
      <button class="btn-success btn-sm" onclick="openAutoDivideGroups('${classId}')"><i class="fas fa-random"></i> Chia tổ tự động</button>
    </div>
    ${unassignedStudents.length > 0 ? `
      <div style="background:#FFF8E1;border:1px solid #FFE082;border-radius:10px;padding:10px 12px;margin-bottom:14px">
        <div style="font-size:12.5px;font-weight:700;color:#92400E;margin-bottom:6px">${rmIcon('warning', 13)} Học sinh chưa được xếp vào tổ (${unassignedStudents.length}):</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${unassignedStudents.map(s => `<span class="badge" style="background:white;color:#78350F;border:1px solid #FDE68A">${escapeHtml(s.fullName || s.email)}</span>`).join('')}
        </div>
      </div>
    ` : ''}
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px">
      ${groups.map(group => {
        const members = sortUsersAZ(Object.keys(group.members || {}).map(uid => allUsers[uid]).filter(Boolean));
        return `
          <div class="card" style="border-left:4px solid var(--primary)">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <strong style="font-size:15px">${rmIcon('users', 15)} ${escapeHtml(group.name)} <span class="badge badge-primary" style="font-size:10.5px">${members.length} HS</span></strong>
              <div style="display:flex;gap:6px">
                <button class="btn-icon" onclick="openEditGroup('${classId}','${group.id}','${escapeHtml(group.name)}')"><i class="fas fa-edit" style="color:var(--primary)"></i></button>
                <button class="btn-icon" onclick="deleteGroup('${classId}','${group.id}')"><i class="fas fa-trash" style="color:var(--danger)"></i></button>
              </div>
            </div>
            <div style="margin-bottom:10px;max-height:220px;overflow-y:auto">
              ${members.length === 0 ? '<p class="text-muted">Chưa có thành viên</p>' : 
                members.map(m => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--border-light)">
                    <span style="font-size:13px">${rmIcon('student', 13)} ${escapeHtml(m.fullName||m.email)}</span>
                    <button class="btn-icon" onclick="removeMemberFromGroup('${classId}','${group.id}','${m.uid}')">
                      <i class="fas fa-times" style="color:var(--danger);font-size:12px"></i>
                    </button>
                  </div>`).join('')}
            </div>
            <div style="display:flex;gap:6px">
              <select id="add-member-${group.id}" class="form-select" style="flex:1;font-size:12px">
                <option value="">Thêm thành viên...</option>
                ${students.filter(s => !group.members?.[s.uid]).map(s => `<option value="${s.uid}">${escapeHtml(s.fullName||s.email)}</option>`).join('')}
              </select>
              <button class="btn-success btn-sm" onclick="addMemberToGroup('${classId}','${group.id}')"><i class="fas fa-plus"></i></button>
            </div>
          </div>
        `;
      }).join('')}
      ${groups.length === 0 ? `<div class="empty-state">${rmIconBadge('users', 'blue', 26)}<p>Chưa có tổ nào</p></div>` : ''}
    </div>
  `;
}

async function createGroup(classId) {
  const name = document.getElementById('new-group-name').value.trim();
  if (!name) { showToast('Nhập tên tổ!', 'warning'); return; }
  try {
    const res = await apiCall(`/api/class/${classId}/groups`, 'POST', { name });
    if (res.success) {
      if (!allClasses[classId].groups) allClasses[classId].groups = {};
      allClasses[classId].groups[res.id] = { id: res.id, name, members: {} };
      showToast(`Tạo ${name} thành công!`, 'success');
      loadGroupsForClass();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

function openEditGroup(classId, groupId, currentName) {
  openModal(`
    <div class="modal-title"><i class="fas fa-edit"></i> Sửa tên tổ</div>
    <div class="form-group"><label>Tên tổ</label><input type="text" id="edit-group-name" class="form-input" value="${currentName}"/></div>
    <div class="form-actions">
      <button class="btn-primary" onclick="updateGroup('${classId}','${groupId}')"><i class="fas fa-save"></i> Lưu</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function updateGroup(classId, groupId) {
  const name = document.getElementById('edit-group-name').value.trim();
  if (!name) return;
  try {
    const res = await apiCall(`/api/class/${classId}/groups/${groupId}`, 'PUT', { name });
    if (res.success) {
      allClasses[classId].groups[groupId].name = name;
      showToast('Cập nhật tên tổ!', 'success');
      closeModal(); loadGroupsForClass();
    }
  } catch { showToast('Lỗi!', 'error'); }
}

async function deleteGroup(classId, groupId) {
  const grp = allClasses[classId]?.groups?.[groupId] || {};
  const memCount = Object.keys(grp.members || {}).length;
  const ok = await confirmDialog({
    title: 'Xóa tổ nhóm',
    icon: 'fa-layer-group',
    tone: 'danger',
    targetLabel: grp.name || 'Tổ nhóm',
    message: `Xóa tổ "${grp.name || ''}" (${memCount} thành viên)? Các thành viên trong tổ sẽ không còn thuộc tổ nào.`
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/class/${classId}/groups/${groupId}`, 'DELETE');
    if (res.success) {
      delete allClasses[classId].groups[groupId];
      showToast('Đã xóa tổ!', 'success');
      loadGroupsForClass();
    }
  } catch { showToast('Lỗi!', 'error'); }
}

async function addMemberToGroup(classId, groupId) {
  const uid = document.getElementById(`add-member-${groupId}`).value;
  if (!uid) { showToast('Chọn học sinh!', 'warning'); return; }
  try {
    const res = await apiCall(`/api/class/${classId}/groups/${groupId}/members`, 'POST', { uid });
    if (res.success) {
      if (!allClasses[classId].groups[groupId].members) allClasses[classId].groups[groupId].members = {};
      allClasses[classId].groups[groupId].members[uid] = true;
      showToast('Đã thêm vào tổ!', 'success');
      loadGroupsForClass();
    }
  } catch { showToast('Lỗi!', 'error'); }
}

async function removeMemberFromGroup(classId, groupId, uid) {
  try {
    const res = await apiCall(`/api/class/${classId}/groups/${groupId}/members/${uid}`, 'DELETE');
    if (res.success) {
      delete allClasses[classId].groups[groupId].members[uid];
      showToast('Đã xóa khỏi tổ!', 'success');
      loadGroupsForClass();
    }
  } catch { showToast('Lỗi!', 'error'); }
}

// ===== QUẢN LÝ MÔN HỌC =====
function renderAdminSubjects() {
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-book"></i> Môn học (${subjects.length})</div>
          <div style="display:flex;gap:8px">
            ${subjects.length === 0 ? `<button class="btn-success" onclick="initDefaultSubjectsAdmin()"><i class="fas fa-magic"></i> Khởi tạo môn học mặc định</button>` : ''}
          </div>
        </div>
        ${subjects.length === 0 ? `
          <div class="empty-state">
            ${rmIconBadge('subjects', 'blue', 26)}
            <p>Chưa có môn học. Nhấn "Khởi tạo môn học mặc định" để thêm tất cả môn theo chương trình!</p>
          </div>` :
          `<div class="table-responsive"><table class="data-table">
            <thead><tr><th>Môn học</th><th>Loại đánh giá</th><th>Kỳ 1 — TX/GK/CK</th><th>Kỳ 2 — TX/GK/CK</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody>
              ${subjects.map(sub => `
                <tr>
                  <td><strong>${sub.name}</strong></td>
                  <td>${sub.type === 'score' ? `<span class="badge badge-primary">${rmIcon('grades', 12)} Điểm số</span>` : `<span class="badge badge-success">${rmIcon('check', 12)} Đạt/Chưa đạt</span>`}</td>
                  <td>${formatSubjectCols(sub, 1)}</td>
                  <td>${formatSubjectCols(sub, 2)}</td>
                  <td class="actions">
                    ${isModOrAdmin() ? `<button class="btn-danger btn-sm" onclick="deleteSubject('${sub.id}')"><i class="fas fa-trash"></i></button>` : '<span class="text-muted">Chỉ đọc</span>'}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table></div>`
        }
      </div>
    </div>
  `;
}

function formatSubjectCols(sub, sem) {
  const sc = sub[`semester${sem}`] || {};
  const parts = [];
  if (sc.thuongXuyen) parts.push(`${sc.thuongXuyen} TX`);
  if (sc.giuaKy) parts.push(`${sc.giuaKy} GK`);
  if (sc.cuoiKy) parts.push(`${sc.cuoiKy} CK`);
  return parts.join(' / ') || '—';
}

async function initDefaultSubjectsAdmin() {
  try {
    const res = await apiCall('/api/admin/init-subjects', 'POST');
    if (res.success) {
      showToast('Khởi tạo 11 môn học thành công!', 'success');
      const subRes = await fetch('/api/admin/subjects');
      if (subRes.ok) { const d = await subRes.json(); allSubjects = d.subjects || {}; }
      renderAdminSubjects();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi kết nối!', 'error'); }
}

async function deleteSubject(id) {
  const sub = allSubjects[id] || {};
  const ok = await confirmDialog({
    title: 'Xóa môn học',
    icon: 'fa-book',
    tone: 'danger',
    targetLabel: sub.name || 'Môn học',
    message: 'Xóa môn học này sẽ làm mất toàn bộ điểm số liên quan của tất cả các lớp!',
    requireCheck: true,
    checkLabel: `Tôi xác nhận muốn xóa môn "${sub.name || ''}"`,
    confirmText: 'Xóa môn học'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/subjects/${id}`, 'DELETE');
    if (res.success) {
      delete allSubjects[id];
      showToast('Đã xóa môn học!', 'success');
      renderAdminSubjects();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi!', 'error'); }
}

// ===== NHẬP ĐIỂM NHANH TRỰC QUAN THEO TỪNG MÔN HỌC (1.3.1) =====
let quickSubjectId = '';
let cachedQuickTableMeta = null; // { classId, sem, sub, studentUids }

function renderAdminGrades() {
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  if (!quickSubjectId && subjects.length > 0) quickSubjectId = subjects[0].id;
  const classList = sortClassesAZ(Object.values(allClasses));
  const defaultClassId = adminSelectedClass || classList[0]?.id || '';

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-edit"></i> Nhập điểm nhanh theo Môn học</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select id="ag-class" class="form-select" onchange="loadQuickSubjectGradeTable()">
              <option value="">-- Chọn lớp --</option>
              ${classList.map(c => `<option value="${c.id}" ${c.id === defaultClassId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <select id="ag-sem" class="form-select" onchange="loadQuickSubjectGradeTable()">
              <option value="1">Học kỳ 1</option>
              <option value="2">Học kỳ 2</option>
            </select>
            <button type="button" class="btn-success btn-sm" onclick="openClassExportModal('excel', document.getElementById('ag-class')?.value)">
              <i class="fas fa-file-excel"></i> Xuất Excel lớp
            </button>
            <button type="button" class="btn-secondary btn-sm" onclick="openClassExportModal('word', document.getElementById('ag-class')?.value)">
              <i class="fas fa-file-word"></i> Xuất Word lớp
            </button>
          </div>
        </div>

        ${subjects.length === 0 ? `<div class="empty-state">${rmIconBadge('subjects', 'blue', 26)}<p>Chưa có môn học. Hãy sang tab Môn học để khởi tạo!</p></div>` : `
          <div class="subject-pill-bar" id="ag-subject-pills">
            ${subjects.map(s => `
              <button type="button" class="subject-pill ${s.id === quickSubjectId ? 'active' : ''}" onclick="selectQuickSubject('${s.id}')">
                ${s.type === 'pass_fail' ? rmIcon('check', 13) : rmIcon('grades', 13)} ${escapeHtml(s.name)}
              </button>
            `).join('')}
          </div>
        `}

        <div id="ag-progress-wrap"></div>
        <div id="ag-grades-area">
          <div class="empty-state">${rmIconBadge('edit', 'blue', 26)}<p>Chọn lớp và môn học để nhập điểm từ trên xuống dưới</p></div>
        </div>
      </div>
    </div>
  `;

  if (defaultClassId && quickSubjectId) {
    loadQuickSubjectGradeTable();
  }
}

function selectQuickSubject(subId) {
  quickSubjectId = subId;
  document.querySelectorAll('#ag-subject-pills .subject-pill').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('onclick')?.includes(`'${subId}'`));
  });
  loadQuickSubjectGradeTable();
}

function refreshQuickGradeStats() {
  const wrap = document.getElementById('ag-progress-wrap');
  const meta = cachedQuickTableMeta;
  if (!wrap || !meta) return;

  const { sub, studentUids, cls, sem } = meta;
  const rows = Array.from(document.querySelectorAll('#quick-grade-table tbody tr'));
  const total = studentUids.length;
  let gradedCount = 0;
  let sumAvg = 0;
  let gioi = 0;
  let kha = 0;
  let dat = 0;
  let chuaDat = 0;

  if (sub.type === 'pass_fail') {
    rows.forEach(tr => {
      const ckSel = tr.querySelector('select[data-col="cuoiKy"]');
      const val = ckSel?.value || '';
      if (val === 'D') { gradedCount++; dat++; }
      else if (val === 'CD') { gradedCount++; chuaDat++; }
    });
    const pct = total ? Math.round((gradedCount / total) * 100) : 0;
    wrap.innerHTML = `
      <div class="grade-progress-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px">
          <strong>${rmIcon('grades', 14)} Tiến độ ${escapeHtml(sub.name)} — Lớp ${escapeHtml(cls.name)} (HK${sem}): ${gradedCount}/${total} HS (${pct}%)</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-success">${rmIcon('check', 12)} Đạt: ${dat}</span>
            <span class="badge badge-danger">${rmIcon('cross', 12)} Chưa đạt: ${chuaDat}</span>
            <span class="badge">${rmIcon('clock', 12)} Chưa đánh giá: ${Math.max(0, total - gradedCount)}</span>
          </div>
        </div>
        <div class="grade-progress-track"><div class="grade-progress-fill" style="width:${pct}%"></div></div>
      </div>
    `;
    return;
  }

  rows.forEach(tr => {
    const avgEl = tr.querySelector('.grade-avg');
    const txt = (avgEl?.textContent || '').trim();
    const n = Number(txt);
    if (txt && txt !== '—' && !isNaN(n)) {
      gradedCount++;
      sumAvg += n;
      if (n >= 8.0) gioi++;
      else if (n >= 6.5) kha++;
      else if (n >= 5.0) dat++;
      else chuaDat++;
    }
  });

  const pct = total ? Math.round((gradedCount / total) * 100) : 0;
  const classAvg = gradedCount ? (sumAvg / gradedCount).toFixed(2) : '—';
  wrap.innerHTML = `
    <div class="grade-progress-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px">
        <strong>${rmIcon('grades', 14)} Tiến độ ${escapeHtml(sub.name)} — Lớp ${escapeHtml(cls.name)} (HK${sem}): ${gradedCount}/${total} HS (${pct}%) • TB Lớp: <span style="color:var(--primary)">${classAvg}</span></strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <span class="badge badge-success">${rmIcon('star', 12)} ≥8.0: ${gioi}</span>
          <span class="badge badge-primary">6.5–7.9: ${kha}</span>
          <span class="badge badge-warning">5.0–6.4: ${dat}</span>
          <span class="badge badge-danger">&lt;5.0: ${chuaDat}</span>
        </div>
      </div>
      <div class="grade-progress-track"><div class="grade-progress-fill" style="width:${pct}%"></div></div>
    </div>
  `;
}

function filterQuickGradeRows() {
  const q = (document.getElementById('ag-student-search')?.value || '').trim().toLowerCase();
  const missingOnly = Boolean(document.getElementById('ag-missing-only')?.checked);
  const rows = document.querySelectorAll('#quick-grade-table tbody tr');
  rows.forEach(tr => {
    const hay = (tr.dataset.hay || '').toLowerCase();
    const avgTxt = (tr.querySelector('.grade-avg')?.textContent || '').trim();
    const ckSel = tr.querySelector('select[data-col="cuoiKy"]');
    const isMissing = ckSel ? !ckSel.value : (!avgTxt || avgTxt === '—');
    const matchText = !q || hay.includes(q);
    const matchMissing = !missingOnly || isMissing;
    tr.style.display = (matchText && matchMissing) ? '' : 'none';
  });
}

async function loadQuickSubjectGradeTable() {
  const classId = document.getElementById('ag-class')?.value;
  const sem = Number(document.getElementById('ag-sem')?.value || 1);
  const sub = allSubjects[quickSubjectId];
  const area = document.getElementById('ag-grades-area');
  const progWrap = document.getElementById('ag-progress-wrap');
  if (!area) return;

  if (!classId || !sub) {
    if (progWrap) progWrap.innerHTML = '';
    area.innerHTML = `<div class="empty-state">${rmIconBadge('edit', 'blue', 26)}<p>Vui lòng chọn lớp và môn học</p></div>`;
    return;
  }

  adminSelectedClass = classId;
  currentGradesClassId = classId;
  const cls = allClasses[classId];
  const studentUids = typeof getValidClassStudentUids === 'function'
    ? getValidClassStudentUids(cls)
    : Object.keys(cls?.students || {});

  if (studentUids.length === 0) {
    if (progWrap) progWrap.innerHTML = '';
    area.innerHTML = `<div class="empty-state">${rmIconBadge('student', 'blue', 26)}<p>Lớp ${escapeHtml(cls?.name || '')} chưa có học sinh nào!</p></div>`;
    return;
  }

  area.innerHTML = `<div class="empty-state">${rmIconBadge('refresh', 'blue', 26)}<p>Đang tải danh sách điểm môn ${escapeHtml(sub.name)}...</p></div>`;

  const res = await apiCall(`/api/grades/${classId}`);
  const allGrades = res.grades || {};
  const sc = sub[`semester${sem}`] || {};
  const txMax = sc.thuongXuyen || 0;
  cachedQuickTableMeta = { classId, sem, sub, cls, studentUids };

  let rowsHtml = '';
  studentUids.forEach((uid, rowIndex) => {
    const u = allUsers[uid] || {};
    const displayName = typeof formatStudentDisplayName === 'function'
      ? formatStudentDisplayName(uid)
      : (u.fullName || u.email || 'Thành viên');
    const g = ((allGrades[uid] || {})[sub.id] || {})[`ky${sem}`] || {};
    const hay = escapeHtml(`${displayName} ${u.nickname || ''} ${u.studentCode || ''}`);

    if (sub.type === 'pass_fail') {
      rowsHtml += `<tr data-hay="${hay}">
        <td>${rowIndex + 1}</td>
        <td style="text-align:left;font-weight:700;white-space:nowrap">${escapeHtml(displayName)}</td>
        <td><small>${escapeHtml(u.studentCode || '—')}</small></td>
        ${[0, 1].map(i => `<td>${renderPassFailCell(sub.id, sem, 'thuongXuyen', i, g.thuongXuyen?.[i] ?? '', uid, true, false)}</td>`).join('')}
        ${[0, 1].map(i => `<td>${renderPassFailCell(sub.id, sem, 'duPhong', i, g.duPhong?.[i] ?? '', uid, true, false)}</td>`).join('')}
        <td>${renderPassFailCell(sub.id, sem, 'cuoiKy', null, g.cuoiKy ?? '', uid, true, false)}</td>
      </tr>`;
    } else {
      rowsHtml += `<tr data-hay="${hay}">
        <td>${rowIndex + 1}</td>
        <td style="text-align:left;font-weight:700;white-space:nowrap">${escapeHtml(displayName)}</td>
        <td><small>${escapeHtml(u.studentCode || '—')}</small></td>
        ${[0, 1, 2, 3].map(i => i < txMax
          ? `<td>${renderScoreCell(sub.id, sem, 'thuongXuyen', i, g.thuongXuyen?.[i] ?? '', uid, true, false, 'grade-input')}</td>`
          : `<td style="color:var(--text-light);background:#FAFAFA">—</td>`).join('')}
        ${[0, 1].map(i => `<td>${renderScoreCell(sub.id, sem, 'duPhong', i, g.duPhong?.[i] ?? '', uid, true, false, 'grade-input grade-input-backup')}</td>`).join('')}
        <td>${renderScoreCell(sub.id, sem, 'diemCong', null, g.diemCong ?? '', uid, true, false, 'grade-input grade-input-bonus', 5)}</td>
        <td>${renderScoreCell(sub.id, sem, 'giuaKy', null, g.giuaKy ?? '', uid, true, false, 'grade-input')}</td>
        <td>${renderScoreCell(sub.id, sem, 'cuoiKy', null, g.cuoiKy ?? '', uid, true, false, 'grade-input')}</td>
        <td class="grade-avg" id="quick-avg-${uid}" style="${getScoreColor(g.trungBinh)}">${formatScore(g.trungBinh)}</td>
      </tr>`;
    }
  });

  area.innerHTML = `
    <div class="smas-notice"><i class="fas fa-exclamation-triangle"></i><span>${SMAS_DISCLAIMER}</span></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <input type="text" id="ag-student-search" class="form-input" style="width:190px;padding:6px 10px" placeholder="Tìm tên hoặc Mã HS..." oninput="filterQuickGradeRows()"/>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer">
          <input type="checkbox" id="ag-missing-only" onchange="filterQuickGradeRows()"/> Chỉ hiện HS chưa có kết quả
        </label>
      </div>
      <span class="badge badge-success">${rmIcon('lightbulb', 12)} Enter: xuống dòng cùng cột • Tab: sang ô kế</span>
    </div>
    <div class="grades-wrapper">
      <table class="grades-table" id="quick-grade-table">
        <thead>
          ${sub.type === 'pass_fail'
            ? `<tr><th>STT</th><th style="text-align:left">Họ và tên</th><th>Mã HS</th><th>TX1</th><th>TX2</th><th style="background:#1976D2">DP1</th><th style="background:#1976D2">DP2</th><th>Cuối kỳ</th></tr>`
            : `<tr><th>STT</th><th style="text-align:left">Họ và tên</th><th>Mã HS</th><th>TX1</th><th>TX2</th><th>TX3</th><th>TX4</th><th style="background:#1976D2">DP1</th><th style="background:#1976D2">DP2</th><th style="background:#E65100">Điểm +</th><th>GK</th><th>CK</th><th style="background:#0A3D7A">TB HK${sem}</th></tr>`}
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;

  refreshQuickGradeStats();

  // Hỗ trợ nhấn Enter trên bảng nhập nhanh sẽ chuyển focus xuống học sinh tiếp theo ở cùng cột!
  const table = document.getElementById('quick-grade-table');
  if (table) {
    table.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('grade-input')) {
        e.preventDefault();
        const td = e.target.closest('td');
        const tr = td?.closest('tr');
        const colIdx = td ? Array.from(tr.children).indexOf(td) : -1;
        e.target.blur();
        let nextTr = tr?.nextElementSibling;
        while (nextTr && nextTr.style.display === 'none') {
          nextTr = nextTr.nextElementSibling;
        }
        if (nextTr && colIdx >= 0) {
          const nextInp = nextTr.children[colIdx]?.querySelector('input.grade-input');
          if (nextInp) {
            nextInp.focus();
            nextInp.select();
          }
        }
      }
    });
  }
}

// ===== QUẢN LÝ TÀI KHOẢN TOÀN DIỆN (MODDER CHỈ XEM • CHỈ ADMIN CHỈNH SỬA) =====
let selectedAccountUids = new Set();
let lastFilteredAccounts = [];

function renderAdminAccounts() {
  if (!isModOrAdmin()) {
    document.getElementById('admin-content').innerHTML = `<div class="empty-state">${rmIconBadge('lock', 'amber', 26)}<p>Chỉ Admin hoặc Modder mới có quyền truy cập mục tài khoản!</p></div>`;
    return;
  }

  selectedAccountUids.clear();
  const canEditAccounts = isAdmin();
  const users = Object.values(allUsers);
  const stuCount = users.filter(u => u.role === 'student').length;
  const teacherCount = users.filter(u => u.role === 'teacher').length;
  const modCount = users.filter(u => u.role === 'modder').length;
  const adminCount = users.filter(u => u.role === 'admin').length;
  const lockedCount = users.filter(u => u.disabled).length;
  const unverifiedCount = users.filter(u => !u.emailVerified).length;

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      ${!canEditAccounts ? `
        <div class="admin-notice" style="background:linear-gradient(135deg,#FFF8E1,#FFF3E0);border-color:#FFB74D;color:#92400E;margin-bottom:14px">
          ${rmIcon('lock', 16)}
          <span><strong>Chế độ Chỉ xem (Modder):</strong> Bạn có thể tra cứu và xuất danh sách tài khoản, nhưng không được phép tạo, sửa, khóa, đổi mật khẩu, xác minh hay xóa bất kỳ tài khoản nào trong mục Tài khoản. Các thao tác chỉnh sửa chỉ dành riêng cho <strong>Admin</strong>.</span>
        </div>
      ` : ''}
      <div class="admin-kpi-bar">
        <div class="admin-kpi-pill"><strong>${users.length}</strong><span>Tổng tài khoản</span></div>
        <div class="admin-kpi-pill"><strong style="color:#0277BD">${stuCount}</strong><span>${rmIcon('student', 13)} Học sinh</span></div>
        <div class="admin-kpi-pill"><strong style="color:#00796B">${teacherCount}</strong><span>${rmIcon('teacher', 13)} Giáo viên</span></div>
        <div class="admin-kpi-pill"><strong style="color:#E65100">${modCount}</strong><span>${rmIcon('modder', 13)} Modder</span></div>
        <div class="admin-kpi-pill"><strong style="color:#4A148C">${adminCount}</strong><span>${rmIcon('crown', 13)} Admin</span></div>
        <div class="admin-kpi-pill"><strong style="color:${unverifiedCount ? '#D97706' : 'var(--success)'}">${unverifiedCount}</strong><span>${rmIcon('warning', 13)} Chưa Xác minh</span></div>
        <div class="admin-kpi-pill"><strong style="color:${lockedCount ? 'var(--danger)' : 'var(--success)'}">${lockedCount}</strong><span>${rmIcon('lock', 13)} Đang bị khóa</span></div>
      </div>

      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-user-shield"></i> Quản lý &amp; Bảo mật tài khoản</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input type="text" id="acc-search" class="form-input" style="width:170px;padding:7px 11px" placeholder="Tìm tên, mã, email..." oninput="filterAccountsTable()"/>
            <select id="acc-role-filter" class="form-select" onchange="filterAccountsTable()">
              <option value="">Tất cả vai trò</option>
              <option value="student">Học sinh</option>
              <option value="teacher">Giáo viên</option>
              <option value="modder">Modder</option>
              <option value="admin">Admin</option>
            </select>
            <select id="acc-class-filter" class="form-select" onchange="filterAccountsTable()">
              <option value="">Tất cả lớp</option>
              <option value="__none__">Chưa vào lớp</option>
              ${sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <select id="acc-status-filter" class="form-select" onchange="filterAccountsTable()">
              <option value="">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="locked">Đã khóa</option>
            </select>
            <select id="acc-verify-filter" class="form-select" onchange="filterAccountsTable()">
              <option value="">Tất cả xác minh</option>
              <option value="verified">Đã xác minh Email</option>
              <option value="unverified">Chưa xác minh Email</option>
            </select>
            <select id="acc-sort" class="form-select" onchange="filterAccountsTable()">
              <option value="name" selected>Sắp xếp: Tên A → Z</option>
              <option value="fullname">Sắp xếp: Họ &amp; Tên A → Z</option>
              <option value="login">Sắp xếp: Mới hoạt động</option>
              <option value="role">Sắp xếp: Theo vai trò</option>
            </select>
            <select id="acc-limit" class="form-select" onchange="filterAccountsTable()">
              <option value="30">Hiện 30</option>
              <option value="60">Hiện 60</option>
              <option value="9999">Tất cả</option>
            </select>
            <button type="button" class="btn-primary btn-sm" onclick="openExportAccountsModal()" title="Xuất danh sách tài khoản ra Excel, Word hoặc CSV">
              ${rmIcon('download', 13)} Xuất file TK
            </button>
            ${canEditAccounts ? `<button type="button" class="btn-success btn-sm" onclick="openAdminCreateUserModal()"><i class="fas fa-user-plus"></i> Tạo TK mới</button>` : ''}
          </div>
        </div>

        ${canEditAccounts ? `
          <div id="acc-bulk-bar" class="bulk-action-bar" style="display:none">
            <strong style="font-size:13px;color:var(--primary-dark)">${rmIcon('check', 14)} Đã chọn <span id="acc-selected-count">0</span> tài khoản</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <button type="button" class="btn-success btn-sm" onclick="runBulkAccountAction('verify')">${rmIcon('check', 12)} Xác minh Email</button>
              <button type="button" class="btn-secondary btn-sm" onclick="openBulkAssignClassModal()">${rmIcon('school', 12)} Gán lớp</button>
              <button type="button" class="btn-secondary btn-sm" onclick="openBulkAssignRoleModal()">${rmIcon('key', 12)} Đổi vai trò</button>
              <button type="button" class="btn-secondary btn-sm" onclick="runBulkAccountAction('revoke')"><i class="fas fa-sign-out-alt"></i> Thu hồi phiên</button>
              <button type="button" class="btn-secondary btn-sm" onclick="runBulkAccountAction('unlock')"><i class="fas fa-unlock"></i> Mở khóa</button>
              <button type="button" class="btn-danger btn-sm" onclick="runBulkAccountAction('lock')"><i class="fas fa-lock"></i> Khóa hàng loạt</button>
              <button type="button" class="btn-secondary btn-sm" onclick="selectedAccountUids.clear(); filterAccountsTable()">Bỏ chọn</button>
            </div>
          </div>
        ` : ''}

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                ${canEditAccounts ? `<th style="width:36px;text-align:center"><input type="checkbox" id="acc-select-all" onchange="toggleSelectAllAccounts(this.checked)"/></th>` : ''}
                <th>Tài khoản &amp; Lớp</th>
                <th>Email &amp; Xác minh</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th style="text-align:right">${canEditAccounts ? 'Thao tác quản trị (Admin)' : 'Chi tiết'}</th>
              </tr>
            </thead>
            <tbody id="acc-table-body"></tbody>
          </table>
        </div>
        <div id="acc-table-footer" class="text-muted" style="margin-top:10px;font-size:12px"></div>
      </div>
    </div>
  `;
  filterAccountsTable();
}

function filterAccountsTable() {
  const q = (document.getElementById('acc-search')?.value || '').trim().toLowerCase();
  const roleFilter = document.getElementById('acc-role-filter')?.value || '';
  const classFilter = document.getElementById('acc-class-filter')?.value || '';
  const statusFilter = document.getElementById('acc-status-filter')?.value || '';
  const verifyFilter = document.getElementById('acc-verify-filter')?.value || '';
  const sortMode = document.getElementById('acc-sort')?.value || 'name';
  const limitVal = Number(document.getElementById('acc-limit')?.value || 30);
  const tbody = document.getElementById('acc-table-body');
  if (!tbody) return;

  const currentIsAdmin = isAdmin();
  const colSpan = currentIsAdmin ? 6 : 5;

  const filtered = Object.values(allUsers).filter(u => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (classFilter === '__none__' && u.classId) return false;
    if (classFilter && classFilter !== '__none__' && u.classId !== classFilter) return false;
    if (statusFilter === 'active' && u.disabled) return false;
    if (statusFilter === 'locked' && !u.disabled) return false;
    if (verifyFilter === 'verified' && !u.emailVerified) return false;
    if (verifyFilter === 'unverified' && u.emailVerified) return false;
    if (q) {
      const clsName = u.classId && allClasses[u.classId]?.name ? allClasses[u.classId].name : '';
      const hay = `${u.fullName || ''} ${u.nickname || ''} ${u.email || ''} ${u.studentCode || ''} ${clsName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const roleWeight = { admin: 0, modder: 1, teacher: 2, student: 3 };
  filtered.sort((a, b) => {
    if (sortMode === 'fullname') return compareUserNameAZ(a, b, true);
    if (sortMode === 'role') return (roleWeight[a.role] ?? 9) - (roleWeight[b.role] ?? 9) || compareUserNameAZ(a, b, false);
    if (sortMode === 'login') return (b.lastLoginAt || b.createdAt || 0) - (a.lastLoginAt || a.createdAt || 0);
    return compareUserNameAZ(a, b, false);
  });

  lastFilteredAccounts = filtered;
  const visible = filtered.slice(0, limitVal);

  const footerEl = document.getElementById('acc-table-footer');
  if (footerEl) {
    footerEl.textContent = `Đang hiển thị ${visible.length} / ${filtered.length} tài khoản khớp bộ lọc.`;
  }

  if (visible.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${colSpan}" class="text-center text-muted" style="padding:24px">Không tìm thấy tài khoản phù hợp</td></tr>`;
    updateBulkAccountBar();
    return;
  }

  tbody.innerHTML = visible.map(u => {
    const isSelf = u.uid === currentUser?.uid;
    const targetProtected = !currentIsAdmin && (u.role === 'admin' || u.role === 'modder');
    const clsName = u.classId && allClasses[u.classId]?.name ? allClasses[u.classId].name : '';
    const lastLoginStr = u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('vi-VN') : 'Chưa ghi nhận';
    const selectable = currentIsAdmin && !isSelf;
    const checked = selectable && selectedAccountUids.has(u.uid);

    const roleBadge = u.role === 'admin'
      ? `<span class="role-badge role-admin">${rmRoleIcon('admin', 11)} Admin</span>`
      : u.role === 'modder'
        ? `<span class="role-badge role-modder">${rmRoleIcon('modder', 11)} Modder</span>`
        : u.role === 'teacher'
          ? `<span class="role-badge role-teacher">${rmRoleIcon('teacher', 11)} Giáo viên</span>`
          : `<span class="role-badge role-student">${rmRoleIcon('student', 11)} Học sinh</span>`;

    const verifyBadge = u.emailVerified
      ? `<span class="badge badge-success" style="font-size:10.5px">${rmIcon('check', 10)} Đã xác minh</span>`
      : `<span class="badge badge-warning" style="font-size:10.5px">${rmIcon('warning', 10)} Chưa xác minh</span>`;

    return `
      <tr>
        ${currentIsAdmin ? `
          <td style="text-align:center">
            ${selectable ? `<input type="checkbox" class="acc-row-cb" data-uid="${u.uid}" ${checked ? 'checked' : ''} onchange="onAccountRowSelect('${u.uid}', this.checked)"/>` : '—'}
          </td>
        ` : ''}
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="clickable-user-trigger" onclick="openUserProfileModal('${u.uid}')" title="Xem hồ sơ &amp; nhạc chủ đề" style="width:32px;height:32px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0">${renderAvatarHtml(u, 'student')}</span>
            <div>
              <strong class="clickable-user-trigger" onclick="openUserProfileModal('${u.uid}')" title="Xem hồ sơ &amp; nhạc chủ đề">${escapeHtml(u.fullName || '—')}</strong> ${isSelf ? '<span class="badge badge-primary">Bạn</span>' : ''}
              ${u.nickname ? `<span class="nickname-badge" style="margin-left:4px">${rmIcon('tag', 11)} ${escapeHtml(u.nickname)}</span>` : ''}
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px">
                ${clsName ? `<span class="badge badge-primary" style="font-size:10px">${rmIcon('school', 10)} ${escapeHtml(clsName)}</span>` : ''}
                ${u.classRole ? getClassRoleBadge(u.classRole) : ''}
              </div>
            </div>
          </div>
        </td>
        <td>
          <small style="display:block">${escapeHtml(u.email || '—')}</small>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:3px">
            ${verifyBadge}
            <small class="text-muted" style="font-size:10.5px">${rmIcon('clock', 10)} ${lastLoginStr}</small>
          </div>
        </td>
        <td>${roleBadge}</td>
        <td>
          ${u.disabled
            ? `<span class="badge badge-danger" title="${escapeHtml(u.lockReason || '')}">${rmIcon('lock', 11)} Đã khóa</span>${u.lockReason ? `<div style="font-size:10.5px;color:var(--danger);margin-top:2px">${escapeHtml(u.lockReason)}</div>` : ''}`
            : `<span class="badge badge-success">${rmIcon('check', 11)} Hoạt động</span>`}
        </td>
        <td class="actions" style="flex-wrap:wrap">
          ${!targetProtected ? `<button class="btn-secondary btn-sm" title="Chi tiết bảo mật &amp; phiên" onclick="openAdminAccountDetailModal('${u.uid}')"><i class="fas fa-shield-alt"></i></button>` : `<span class="text-muted" style="font-size:11.5px">Chỉ xem</span>`}
          ${currentIsAdmin ? `
            <button class="btn-secondary btn-sm" title="Đổi tên tài khoản" onclick="openAdminRenameModal('${u.uid}')"><i class="fas fa-pen"></i> Đổi tên</button>
            <button class="btn-secondary btn-sm" title="${u.emailVerified ? 'Gỡ xác minh email' : 'Xác minh email ngay'}" onclick="adminToggleEmailVerified('${u.uid}', ${!u.emailVerified})">
              <i class="fas ${u.emailVerified ? 'fa-envelope-open' : 'fa-check-circle'}" style="color:${u.emailVerified ? '#1565C0' : '#2E7D32'}"></i>
            </button>
          ` : ''}
          ${(currentIsAdmin && !isSelf) ? `
            <button class="btn-secondary btn-sm" title="Đặt lại mật khẩu" onclick="openResetPasswordModal('${u.uid}')"><i class="fas fa-key"></i></button>
            <button class="btn-secondary btn-sm" title="Thu hồi phiên / Đăng xuất mọi thiết bị" onclick="adminRevokeUserSessions('${u.uid}')"><i class="fas fa-sign-out-alt"></i></button>
            <button class="btn-secondary btn-sm" title="${u.disabled ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}" onclick="${u.disabled ? `toggleAccountLock('${u.uid}', false)` : `openLockAccountModal('${u.uid}')`}">
              <i class="fas ${u.disabled ? 'fa-unlock' : 'fa-lock'}"></i>
            </button>
            <button class="btn-danger btn-sm" title="Xóa tài khoản" onclick="deleteAccount('${u.uid}')"><i class="fas fa-trash"></i></button>
          ` : ''}
        </td>
      </tr>
    `;
  }).join('');

  updateBulkAccountBar();
}

function onAccountRowSelect(uid, checked) {
  if (checked) selectedAccountUids.add(uid);
  else selectedAccountUids.delete(uid);
  updateBulkAccountBar();
}

function toggleSelectAllAccounts(checked) {
  document.querySelectorAll('.acc-row-cb').forEach(cb => {
    cb.checked = checked;
    const uid = cb.dataset.uid;
    if (uid) {
      if (checked) selectedAccountUids.add(uid);
      else selectedAccountUids.delete(uid);
    }
  });
  updateBulkAccountBar();
}

function updateBulkAccountBar() {
  const bar = document.getElementById('acc-bulk-bar');
  const countEl = document.getElementById('acc-selected-count');
  if (!bar || !countEl) return;
  countEl.textContent = String(selectedAccountUids.size);
  bar.style.display = selectedAccountUids.size > 0 ? 'flex' : 'none';
}

async function runBulkAccountAction(action, extraPayload = {}) {
  if (!isAdmin()) {
    showToast('Chỉ Admin mới có quyền chỉnh sửa tài khoản!', 'error');
    return;
  }
  const uids = Array.from(selectedAccountUids);
  if (uids.length === 0) return;

  const actionMeta = {
    lock: { title: `Khóa ${uids.length} tài khoản hàng loạt`, tone: 'danger', icon: 'fa-lock', msg: 'Các tài khoản được chọn sẽ bị khóa và đăng xuất ngay lập tức.' },
    unlock: { title: `Mở khóa ${uids.length} tài khoản`, tone: 'primary', icon: 'fa-unlock', msg: 'Khôi phục quyền đăng nhập cho các tài khoản đã chọn.' },
    revoke: { title: `Thu hồi phiên ${uids.length} tài khoản`, tone: 'warning', icon: 'fa-sign-out-alt', msg: 'Buộc đăng xuất trên mọi thiết bị của các tài khoản đã chọn.' },
    verify: { title: `Xác minh Email ${uids.length} tài khoản`, tone: 'primary', icon: 'fa-check-circle', msg: 'Đánh dấu Email đã xác minh cho toàn bộ tài khoản đã chọn.' },
    unverify: { title: `Gỡ xác minh Email ${uids.length} tài khoản`, tone: 'warning', icon: 'fa-envelope-open', msg: 'Đặt lại trạng thái chưa xác minh Email.' },
    'assign-class': { title: `Gán lớp cho ${uids.length} tài khoản`, tone: 'primary', icon: 'fa-school', msg: 'Cập nhật lớp học cho các tài khoản đã chọn.' },
    'assign-role': { title: `Đổi vai trò ${uids.length} tài khoản`, tone: 'warning', icon: 'fa-key', msg: 'Cập nhật vai trò hệ thống cho các tài khoản đã chọn.' }
  }[action];

  if (!extraPayload.skipConfirm) {
    const ok = await confirmDialog({
      title: actionMeta.title,
      icon: actionMeta.icon,
      tone: actionMeta.tone,
      message: actionMeta.msg,
      confirmText: 'Thực hiện ngay'
    });
    if (!ok) return;
  }

  try {
    const res = await apiCall('/api/admin/users/bulk-action', 'POST', {
      uids,
      action,
      lockReason: action === 'lock' ? 'Khóa hàng loạt bởi Admin' : '',
      ...extraPayload
    });
    if (res.success) {
      uids.forEach(uid => {
        if (!allUsers[uid]) return;
        if (action === 'lock') {
          allUsers[uid].disabled = true;
          allUsers[uid].lockReason = 'Khóa hàng loạt bởi Admin';
        } else if (action === 'unlock') {
          allUsers[uid].disabled = false;
          allUsers[uid].lockReason = '';
        } else if (action === 'verify') {
          allUsers[uid].emailVerified = true;
        } else if (action === 'unverify') {
          allUsers[uid].emailVerified = false;
        } else if (action === 'assign-class') {
          const oldCid = allUsers[uid].classId;
          if (oldCid && allClasses[oldCid]?.students) delete allClasses[oldCid].students[uid];
          allUsers[uid].classId = extraPayload.classId || '';
          if (extraPayload.classId && allClasses[extraPayload.classId]) {
            allClasses[extraPayload.classId].students = allClasses[extraPayload.classId].students || {};
            allClasses[extraPayload.classId].students[uid] = { uid, joinedAt: Date.now() };
          }
        } else if (action === 'assign-role' && allUsers[uid].role !== 'admin') {
          allUsers[uid].role = extraPayload.role;
        }
      });
      selectedAccountUids.clear();
      showToast(`Hoàn tất thao tác trên ${res.affected} tài khoản!`, 'success');
      if (currentAdminTab === 'accounts') renderAdminAccounts();
      else renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openBulkAssignClassModal() {
  if (!isAdmin()) return;
  openModal(`
    <div class="modal-title">${rmIcon('school', 17)} Gán lớp hàng loạt (${selectedAccountUids.size} tài khoản)</div>
    <div class="form-group">
      <label>Chọn lớp đích</label>
      <select id="bulk-assign-class-select" class="form-select" style="width:100%">
        <option value="">-- Gỡ khỏi tất cả lớp --</option>
        ${sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="const cid=document.getElementById('bulk-assign-class-select').value; closeModal(); runBulkAccountAction('assign-class', { classId: cid, skipConfirm: true })">Áp dụng</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

function openBulkAssignRoleModal() {
  if (!isAdmin()) return;
  openModal(`
    <div class="modal-title">${rmIcon('key', 17)} Đổi vai trò hàng loạt (${selectedAccountUids.size} tài khoản)</div>
    <div class="form-group">
      <label>Chọn vai trò mới</label>
      <select id="bulk-assign-role-select" class="form-select" style="width:100%">
        <option value="student">Học sinh</option>
        <option value="teacher">Giáo viên</option>
        <option value="modder">Modder</option>
      </select>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="const r=document.getElementById('bulk-assign-role-select').value; closeModal(); runBulkAccountAction('assign-role', { role: r, skipConfirm: true })">Áp dụng</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

function getAccountsForExport(scope = 'filtered') {
  if (scope === 'selected' && selectedAccountUids.size > 0) {
    return sortUsersAZ(Array.from(selectedAccountUids).map(uid => allUsers[uid]).filter(Boolean));
  }
  if (scope === 'all') {
    return sortUsersAZ(Object.values(allUsers));
  }
  return lastFilteredAccounts.length > 0 ? lastFilteredAccounts : sortUsersAZ(Object.values(allUsers));
}

function openExportAccountsModal() {
  const selCount = selectedAccountUids.size;
  const filtCount = lastFilteredAccounts.length || Object.keys(allUsers).length;
  const totalCount = Object.keys(allUsers).length;
  openModal(`
    <div class="modal-title">${rmIcon('download', 18)} Xuất Danh Sách Tài Khoản</div>
    <p class="text-muted" style="margin-bottom:12px">Xuất danh sách tài khoản theo thứ tự A → Z (không bao gồm mật khẩu hay mã bí mật).</p>
    <div class="form-group">
      <label>Phạm vi tài khoản xuất</label>
      <select id="export-acc-scope" class="form-select" style="width:100%">
        <option value="filtered" selected>Danh sách đang lọc (${filtCount} tài khoản)</option>
        <option value="all">Toàn bộ hệ thống (${totalCount} tài khoản)</option>
        ${selCount > 0 ? `<option value="selected">Các tài khoản đang tích chọn (${selCount})</option>` : ''}
      </select>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:8px">
      <input type="checkbox" id="export-acc-uid" style="width:16px;height:16px"/>
      <label for="export-acc-uid" style="margin:0;cursor:pointer">Kèm cột UID hệ thống</label>
    </div>
    <div class="form-actions" style="flex-wrap:wrap">
      <button type="button" class="btn-success" onclick="exportAccountsSpreadsheet('xlsx', document.getElementById('export-acc-scope').value, document.getElementById('export-acc-uid').checked); closeModal()">
        <i class="fas fa-file-excel"></i> Xuất Excel (.xlsx)
      </button>
      <button type="button" class="btn-primary" onclick="exportAccountsWordDoc(document.getElementById('export-acc-scope').value, document.getElementById('export-acc-uid').checked); closeModal()">
        <i class="fas fa-file-word"></i> Xuất Word (.doc)
      </button>
      <button type="button" class="btn-secondary" onclick="exportAccountsSpreadsheet('csv', document.getElementById('export-acc-scope').value, document.getElementById('export-acc-uid').checked); closeModal()">
        <i class="fas fa-file-csv"></i> Xuất CSV (.csv)
      </button>
      <button type="button" class="btn-secondary" style="margin-left:auto" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

function buildAccountsExportRows(list, includeUid = false) {
  const roleLabel = { admin: 'Admin', modder: 'Modder', teacher: 'Giáo viên', student: 'Học sinh' };
  const headers = ['STT', 'Họ và tên', 'Biệt danh', 'Email', 'Xác minh Email', 'Vai trò', 'Lớp', 'Chức vụ', 'Mã HS', 'Trạng thái', 'Đăng nhập gần nhất', 'Ngày tạo'];
  if (includeUid) headers.push('UID');

  const dataRows = list.map((u, i) => {
    const clsName = u.classId && allClasses[u.classId]?.name ? allClasses[u.classId].name : '—';
    const row = [
      i + 1,
      u.fullName || '',
      u.nickname || '',
      u.email || '',
      u.emailVerified ? 'Đã xác minh' : 'Chưa xác minh',
      roleLabel[u.role] || u.role || '',
      clsName,
      u.classRole ? getClassRoleLabel(u.classRole) : '',
      u.studentCode || '',
      u.disabled ? `Đã khóa (${u.lockReason || ''})` : 'Hoạt động',
      u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('vi-VN') : 'Chưa ghi nhận',
      u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'
    ];
    if (includeUid) row.push(u.uid || '');
    return row;
  });
  return { headers, dataRows };
}

function exportAccountsSpreadsheet(format = 'xlsx', scope = 'filtered', includeUid = false) {
  const list = getAccountsForExport(scope);
  if (list.length === 0) {
    showToast('Không có tài khoản nào để xuất!', 'warning');
    return;
  }
  const { headers, dataRows } = buildAccountsExportRows(list, includeUid);
  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === 'csv') {
    const escCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvLines = [headers.map(escCsv).join(','), ...dataRows.map(r => r.map(escCsv).join(','))];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DanhSach_TaiKhoan_${dateTag}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Đã xuất ${list.length} tài khoản ra file CSV!`, 'success');
    return;
  }

  if (typeof XLSX === 'undefined') {
    showToast('Thư viện Excel đang tải, vui lòng đợi chút!', 'warning');
    return;
  }
  const rows = [
    ['DANH SÁCH TÀI KHOẢN HỆ THỐNG RMCLASS MANAGER'],
    [`Ngày xuất: ${new Date().toLocaleString('vi-VN')} • Tổng cộng: ${list.length} tài khoản`],
    [],
    headers,
    ...dataRows
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  if (typeof applyExcelSheetLayout === 'function') applyExcelSheetLayout(ws, rows, headers.length, [0, 1]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tai Khoan');
  XLSX.writeFile(wb, `DanhSach_TaiKhoan_${dateTag}.xlsx`);
  showToast(`Đã xuất ${list.length} tài khoản ra file Excel!`, 'success');
}

function exportAccountsWordDoc(scope = 'filtered', includeUid = false) {
  const list = getAccountsForExport(scope);
  if (list.length === 0) {
    showToast('Không có tài khoản nào để xuất!', 'warning');
    return;
  }
  if (typeof buildWordDocumentHtml !== 'function' || typeof downloadWordBlob !== 'function') {
    showToast('Chưa sẵn sàng trình xuất Word!', 'error');
    return;
  }
  const { headers, dataRows } = buildAccountsExportRows(list, includeUid);
  const bodyHtml = `
    <p style="font-size:10.5pt;margin:0 0 10px">Tổng số tài khoản: <strong>${list.length}</strong> • Ngày xuất: ${escapeHtml(new Date().toLocaleString('vi-VN'))}</p>
    <table>
      <thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
      <tbody>
        ${dataRows.map(r => `<tr>${r.map((cell, idx) => `<td style="text-align:${idx === 1 || idx === 3 ? 'left' : 'center'}">${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
  const docHtml = buildWordDocumentHtml({
    title: 'DANH SÁCH TÀI KHOẢN HỆ THỐNG',
    subtitle: `Tổng hợp ${list.length} tài khoản RMClass Manager (V.1.5.1)`,
    landscape: true,
    bodyHtml,
    showSignature: false
  });
  downloadWordBlob(docHtml, `DanhSach_TaiKhoan_${new Date().toISOString().slice(0, 10)}.doc`);
  showToast(`Đã xuất ${list.length} tài khoản ra file Word (.doc)!`, 'success');
}

function exportFilteredAccountsExcel() {
  openExportAccountsModal();
}

async function adminToggleEmailVerified(uid, verified) {
  if (!isAdmin()) {
    showToast('Chỉ Admin mới có quyền thay đổi xác minh email!', 'error');
    return;
  }
  const u = allUsers[uid] || {};
  try {
    const res = await apiCall(`/api/admin/users/${uid}/email-verified`, 'PUT', { verified: Boolean(verified) });
    if (res.success) {
      if (allUsers[uid]) allUsers[uid].emailVerified = Boolean(verified);
      showToast(verified ? `Đã đánh dấu xác minh Email cho ${u.fullName || u.email}!` : `Đã gỡ xác minh Email của ${u.fullName || u.email}`, 'success');
      if (currentAdminTab === 'accounts') filterAccountsTable();
      if (document.getElementById('admin-user-sec-box')) openAdminAccountDetailModal(uid);
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function adminGenerateVerifyLink(uid) {
  if (!isAdmin()) return;
  try {
    const res = await apiCall(`/api/admin/users/${uid}/verification-link`, 'POST');
    if (res.success && res.link) {
      try { await navigator.clipboard?.writeText(res.link); } catch {}
      openModal(`
        <div class="modal-title">${rmIcon('check', 17)} Liên Kết Xác Minh Email</div>
        <p class="text-muted" style="margin-bottom:10px">Gửi liên kết dưới đây cho <strong>${escapeHtml(res.email || '')}</strong> (đã tự động copy vào clipboard nếu trình duyệt hỗ trợ):</p>
        <textarea id="admin-verify-link-ta" class="form-input" rows="3" readonly onclick="this.select()">${escapeHtml(res.link)}</textarea>
        <div class="form-actions">
          <button class="btn-primary btn-sm" onclick="navigator.clipboard?.writeText(document.getElementById('admin-verify-link-ta')?.value || '').then(()=>showToast('Đã copy link!','success'))">Copy liên kết</button>
          <button class="btn-secondary btn-sm" onclick="closeModal()">Đóng</button>
        </div>
      `);
    } else {
      showToast('Lỗi: ' + (res.message || 'Không tạo được liên kết!'), 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function openAdminAccountDetailModal(uid) {
  const u = allUsers[uid];
  if (!u) return;
  const clsName = u.classId && allClasses[u.classId]?.name ? allClasses[u.classId].name : 'Chưa vào lớp';
  openModal(`
    <div class="modal-title"><i class="fas fa-user-shield"></i> Hồ Sơ &amp; Bảo Mật Tài Khoản</div>
    <div style="display:flex;align-items:center;gap:12px;background:var(--card-surface);padding:12px;border-radius:10px;border:1.5px solid #CFE2F7;margin-bottom:14px">
      <div class="podium-avatar" style="width:52px;height:52px;font-size:24px">${renderAvatarHtml(u, 'student')}</div>
      <div style="min-width:0;flex:1">
        <div style="font-weight:800;font-size:16px;color:var(--primary-dark)">${escapeHtml(u.fullName || u.email)}</div>
        <div class="text-muted" style="font-size:12px">${escapeHtml(u.email || '—')} • Lớp: <strong>${escapeHtml(clsName)}</strong></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
          <span class="badge badge-primary">${escapeHtml(u.role)}</span>
          ${u.nickname ? `<span class="nickname-badge" style="margin:0">${rmIcon('tag', 11)} ${escapeHtml(u.nickname)}</span>` : ''}
          ${u.disabled ? `<span class="badge badge-danger">${rmIcon('lock', 11)} Đã khóa</span>` : `<span class="badge badge-success">${rmIcon('check', 11)} Hoạt động</span>`}
        </div>
      </div>
    </div>
    <div id="admin-user-sec-box" style="margin-bottom:14px"><p class="text-muted">${rmIcon('refresh', 13)} Đang tải thông tin bảo mật...</p></div>
    <div class="form-actions" style="flex-wrap:wrap">
      ${isAdmin() ? `
        <button class="btn-secondary btn-sm" onclick="openAdminRenameModal('${uid}')"><i class="fas fa-pen"></i> Đổi tên</button>
        <button class="btn-secondary btn-sm" onclick="adminToggleEmailVerified('${uid}', ${!u.emailVerified})"><i class="fas fa-envelope-open"></i> ${u.emailVerified ? 'Gỡ xác minh' : 'Xác minh Email'}</button>
        <button class="btn-secondary btn-sm" onclick="adminGenerateVerifyLink('${uid}')"><i class="fas fa-link"></i> Link xác minh</button>
      ` : ''}
      ${(isAdmin() && uid !== currentUser?.uid) ? `
        <button class="btn-secondary btn-sm" onclick="openResetPasswordModal('${uid}')"><i class="fas fa-key"></i> Đặt lại MK</button>
        <button class="btn-secondary btn-sm" onclick="adminRevokeUserSessions('${uid}')"><i class="fas fa-sign-out-alt"></i> Thu hồi phiên</button>
        <button class="btn-danger btn-sm" onclick="${u.disabled ? `toggleAccountLock('${uid}', false)` : `openLockAccountModal('${uid}')`}">
          <i class="fas ${u.disabled ? 'fa-unlock' : 'fa-lock'}"></i> ${u.disabled ? 'Mở khóa' : 'Khóa TK'}
        </button>
      ` : ''}
      <button class="btn-primary btn-sm" style="margin-left:auto" onclick="closeModal()">Đóng</button>
    </div>
  `);

  try {
    const res = await apiCall(`/api/admin/users/${uid}/security`);
    const box = document.getElementById('admin-user-sec-box');
    if (!box) return;
    if (!res.success || !res.security) {
      box.innerHTML = `<p class="text-muted">Không tải được chi tiết bảo mật.</p>`;
      return;
    }
    const sec = res.security;
    const hist = sec.history || [];
    box.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <span class="badge ${sec.emailVerified ? 'badge-success' : 'badge-warning'}">${sec.emailVerified ? `${rmIcon('check', 12)} Email đã xác minh` : `${rmIcon('warning', 12)} Email chưa xác minh`}</span>
        <span class="badge badge-primary">${rmIcon('clock', 12)} Login gần nhất: ${sec.lastLoginAt ? new Date(sec.lastLoginAt).toLocaleString('vi-VN') : 'Chưa có'}</span>
      </div>
      ${sec.lockReason ? `<div class="error-msg" style="margin-bottom:10px">${rmIcon('lock', 13)} Lý do khóa: ${escapeHtml(sec.lockReason)}</div>` : ''}
      <div style="font-size:12px;font-weight:700;color:var(--primary-dark);margin-bottom:6px">Nhật ký đăng nhập &amp; bảo mật gần đây:</div>
      ${hist.length === 0 ? `<p class="text-muted">Chưa có bản ghi.</p>` : `
        <div style="max-height:170px;overflow-y:auto">
          ${hist.map(h => `
            <div class="security-hist-item">
              <div>
                <strong>${escapeHtml(h.action || 'Hoạt động')}</strong>
                ${h.ip ? `<small class="text-muted"> • IP: ${escapeHtml(h.ip)}</small>` : ''}
                ${h.device ? `<div class="text-muted" style="font-size:10.5px">${escapeHtml(h.device)}</div>` : ''}
              </div>
              <small class="text-muted">${h.timestamp ? new Date(h.timestamp).toLocaleString('vi-VN') : ''}</small>
            </div>
          `).join('')}
        </div>
      `}
    `;
  } catch {}
}

function openAdminCreateUserModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-user-plus"></i> Tạo Tài Khoản Mới (Admin)</div>
    <div class="form-row">
      <div class="form-group">
        <label>Họ và tên *</label>
        <input type="text" id="admin-new-fullname" class="form-input" maxlength="80" placeholder="VD: Nguyễn Văn B"/>
      </div>
      <div class="form-group">
        <label>Mã học sinh (nếu có)</label>
        <input type="text" id="admin-new-code" class="form-input" maxlength="30" placeholder="HS012..."/>
      </div>
    </div>
    <div class="form-group">
      <label>Email đăng nhập *</label>
      <input type="email" id="admin-new-email" class="form-input" placeholder="user@example.com"/>
    </div>
    <div class="form-group">
      <label>Mật khẩu (≥ 6 ký tự) *</label>
      <input type="password" id="admin-new-pass" class="form-input" placeholder="Nhập mật khẩu khởi tạo..."/>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Vai trò hệ thống</label>
        <select id="admin-new-role" class="form-select" style="width:100%">
          <option value="student">Học sinh</option>
          <option value="teacher">Giáo viên</option>
          <option value="modder">Modder</option>
        </select>
      </div>
      <div class="form-group">
        <label>Gán vào lớp (tùy chọn)</label>
        <select id="admin-new-class" class="form-select" style="width:100%">
          <option value="">-- Chưa xếp lớp --</option>
          ${sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn-success" onclick="submitAdminCreateUser()"><i class="fas fa-check"></i> Tạo tài khoản</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitAdminCreateUser() {
  const fullName = document.getElementById('admin-new-fullname')?.value.trim() || '';
  const studentCode = document.getElementById('admin-new-code')?.value.trim() || '';
  const email = document.getElementById('admin-new-email')?.value.trim() || '';
  const password = document.getElementById('admin-new-pass')?.value || '';
  const role = document.getElementById('admin-new-role')?.value || 'student';
  const classId = document.getElementById('admin-new-class')?.value || '';

  if (!fullName || !email || password.length < 6) {
    showToast('Vui lòng nhập đầy đủ Họ tên, Email và Mật khẩu ≥ 6 ký tự!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/admin/users/create', 'POST', { fullName, studentCode, email, password, role, classId });
    if (res.success && res.user) {
      allUsers[res.user.uid] = res.user;
      if (classId && allClasses[classId]) {
        if (!allClasses[classId].students) allClasses[classId].students = {};
        allClasses[classId].students[res.user.uid] = { uid: res.user.uid, joinedAt: Date.now() };
      }
      closeModal();
      showToast(`Đã tạo tài khoản "${fullName}" thành công!`, 'success');
      renderAdminAccounts();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function adminRevokeUserSessions(uid) {
  const u = allUsers[uid] || {};
  const ok = await confirmDialog({
    title: 'Thu hồi phiên & Ép đăng xuất',
    icon: 'fa-sign-out-alt',
    tone: 'warning',
    targetLabel: `${u.fullName || u.email || uid}`,
    message: 'Tài khoản này sẽ bị đăng xuất khỏi tất cả điện thoại và trình duyệt ngay lập tức để bảo vệ an toàn.',
    confirmText: 'Thu hồi phiên ngay'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/users/${uid}/revoke-sessions`, 'POST');
    if (res.success) {
      showToast('Đã thu hồi toàn bộ phiên đăng nhập của tài khoản!', 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openLockAccountModal(uid) {
  const u = allUsers[uid] || {};
  openModal(`
    <div class="modal-title" style="color:var(--danger)"><i class="fas fa-lock"></i> Khóa Tài Khoản Người Dùng</div>
    <p style="margin-bottom:12px;color:var(--text-secondary)">Đối tượng: <strong>${escapeHtml(u.fullName || u.email || uid)}</strong> (${escapeHtml(u.email || '')})</p>
    <div class="error-msg" style="margin-bottom:14px">Người này sẽ bị đăng xuất tức thì và không thể truy cập hệ thống cho tới khi được mở khóa.</div>
    <div class="form-group">
      <label>Lý do khóa (tùy chọn — sẽ hiển thị cho người dùng biết)</label>
      <input type="text" id="lock-reason-input" class="form-input" maxlength="160" placeholder="VD: Vi phạm nội quy Forum, nghi ngờ lộ mật khẩu..."/>
    </div>
    <div class="form-actions">
      <button class="btn-danger" onclick="submitLockAccountWithReason('${uid}')"><i class="fas fa-lock"></i> Xác nhận khóa tài khoản</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitLockAccountWithReason(uid) {
  const lockReason = document.getElementById('lock-reason-input')?.value.trim() || '';
  try {
    const res = await apiCall(`/api/admin/users/${uid}/status`, 'PUT', { disabled: true, lockReason });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], disabled: true, lockReason };
      closeModal();
      showToast('Đã khóa tài khoản thành công!', 'success');
      renderAdminAccounts();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function assignRoleFromAdminTools() {
  const uid = document.getElementById('at-role-uid')?.value;
  const role = document.getElementById('at-role-value')?.value;
  if (!uid || !role) {
    showToast('Vui lòng chọn tài khoản và vai trò cần gán!', 'warning');
    return;
  }
  try {
    const res = await apiCall(`/api/admin/users/${uid}/role`, 'PUT', { role });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], role };
      showToast(`Đã gán vai trò mới cho ${allUsers[uid]?.fullName || 'tài khoản'}!`, 'success');
      renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openAdminRenameModal(uid) {
  const u = allUsers[uid] || {};
  openModal(`
    <div class="modal-title"><i class="fas fa-pen"></i> Đổi tên tài khoản (Admin)</div>
    <p style="margin-bottom:14px;color:var(--text-secondary)">Tài khoản: <strong>${escapeHtml(u.fullName || u.email || uid)}</strong> (${escapeHtml(u.email || '')})</p>
    <div class="form-group">
      <label>Tên tài khoản mới *</label>
      <input type="text" id="admin-rename-input" class="form-input" value="${escapeHtml(u.fullName || '')}" maxlength="80" placeholder="Nhập họ và tên mới..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); submitAdminRename('${uid}'); }"/>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitAdminRename('${uid}')"><i class="fas fa-save"></i> Lưu tên mới</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitAdminRename(uid) {
  const fullName = document.getElementById('admin-rename-input')?.value.trim() || '';
  if (!fullName) {
    showToast('Tên tài khoản mới không được để trống!', 'warning');
    return;
  }
  try {
    const res = await apiCall(`/api/admin/users/${uid}/name`, 'PUT', { fullName });
    if (res.success) {
      const savedName = res.fullName || fullName;
      if (allUsers[uid]) allUsers[uid].fullName = savedName;
      if (currentUser && currentUser.uid === uid) {
        currentUser.fullName = savedName;
        updateNavbar(currentUser);
      }
      showToast(`Đã đổi tên tài khoản thành "${savedName}"!`, 'success');
      closeModal();
      if (currentAdminTab === 'accounts') filterAccountsTable();
      if (currentAdminTab === 'admin-tools') renderAdminTools();
      if (currentAdminTab === 'students') renderAdminStudents();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function onAdminToolsRenameSelectChange() {
  const uid = document.getElementById('at-rename-uid')?.value;
  const inp = document.getElementById('at-rename-input');
  if (!inp) return;
  inp.value = uid && allUsers[uid] ? (allUsers[uid].fullName || '') : '';
}

async function renameAccountFromAdminTools() {
  const uid = document.getElementById('at-rename-uid')?.value;
  const fullName = document.getElementById('at-rename-input')?.value.trim() || '';
  if (!uid || !fullName) {
    showToast('Vui lòng chọn tài khoản và nhập tên mới!', 'warning');
    return;
  }
  try {
    const res = await apiCall(`/api/admin/users/${uid}/name`, 'PUT', { fullName });
    if (res.success) {
      const savedName = res.fullName || fullName;
      if (allUsers[uid]) allUsers[uid].fullName = savedName;
      if (currentUser && currentUser.uid === uid) {
        currentUser.fullName = savedName;
        updateNavbar(currentUser);
      }
      showToast(`Đã đổi tên tài khoản thành "${savedName}"!`, 'success');
      renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openResetPasswordModal(uid) {
  const u = allUsers[uid] || {};
  openModal(`
    <div class="modal-title"><i class="fas fa-key"></i> Đặt lại mật khẩu tài khoản</div>
    <p style="margin-bottom:14px;color:var(--text-secondary)">Tài khoản: <strong>${u.fullName || u.email}</strong> (${u.email || ''})</p>
    <div class="form-group">
      <label>Mật khẩu mới (ít nhất 6 ký tự)</label>
      <input type="password" id="reset-pass-input" class="form-input" placeholder="Nhập mật khẩu mới..."/>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitResetPassword('${uid}')"><i class="fas fa-save"></i> Cập nhật mật khẩu</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitResetPassword(uid) {
  const newPassword = document.getElementById('reset-pass-input').value;
  if (!newPassword || newPassword.length < 6) {
    showToast('Mật khẩu phải ít nhất 6 ký tự!', 'warning');
    return;
  }
  try {
    const res = await apiCall(`/api/admin/users/${uid}/password`, 'PUT', { newPassword });
    if (res.success) {
      showToast('Đã đặt lại mật khẩu thành công!', 'success');
      closeModal();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function toggleAccountLock(uid, disabled) {
  const actionLabel = disabled ? 'khóa' : 'mở khóa';
  const u = allUsers[uid] || {};
  const ok = await confirmDialog({
    title: disabled ? 'Khóa tài khoản người dùng' : 'Mở khóa tài khoản',
    icon: disabled ? 'fa-lock' : 'fa-unlock',
    tone: disabled ? 'danger' : 'primary',
    targetLabel: `${u.fullName || u.email || uid} (${u.email || ''})`,
    message: disabled
      ? 'Người dùng này sẽ bị đăng xuất ngay và không thể truy cập hệ thống cho đến khi được mở khóa.'
      : 'Khôi phục quyền đăng nhập và sử dụng hệ thống cho tài khoản này.',
    confirmText: disabled ? 'Khóa tài khoản' : 'Mở khóa'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/users/${uid}/status`, 'PUT', { disabled });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], disabled };
      showToast(`Đã ${actionLabel} tài khoản!`, 'success');
      filterAccountsTable();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteAccount(uid) {
  const u = allUsers[uid] || {};
  const ok = await confirmDialog({
    title: 'Xóa vĩnh viễn tài khoản',
    icon: 'fa-user-times',
    tone: 'danger',
    targetLabel: `${u.fullName || u.email || uid} (${u.email || ''})`,
    message: 'Tài khoản sẽ bị xóa vĩnh viễn khỏi cả Firebase Authentication và cơ sở dữ liệu. Không thể khôi phục!',
    requireCheck: true,
    checkLabel: 'Tôi xác nhận xóa vĩnh viễn tài khoản này',
    confirmText: 'Xóa vĩnh viễn'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/users/${uid}`, 'DELETE');
    if (res.success) {
      delete allUsers[uid];
      showToast('Đã xóa tài khoản!', 'success');
      filterAccountsTable();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== CHIA TỔ TỰ ĐỘNG (GIÁO VIÊN & ADMIN) =====
function openAutoDivideGroups(classId) {
  const cls = allClasses[classId];
  if (!cls) return;
  const countStudents = Object.keys(cls.students || {}).length;
  openModal(`
    <div class="modal-title"><i class="fas fa-random"></i> Chia tổ tự động — Lớp ${cls.name}</div>
    <p style="margin-bottom:14px;color:var(--text-secondary)">Hiện có <strong>${countStudents}</strong> học sinh trong lớp. Hệ thống sẽ tự động chia đều thành các tổ (Tổ 1 → Tổ N).</p>
    <div class="form-group">
      <label>Số lượng tổ muốn chia (2 - 12)</label>
      <input type="number" id="auto-group-count" class="form-input" value="4" min="2" max="12"/>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:8px">
      <input type="checkbox" id="auto-group-shuffle" checked style="width:16px;height:16px"/>
      <label for="auto-group-shuffle" style="margin:0;cursor:pointer">Trộn ngẫu nhiên danh sách trước khi chia</label>
    </div>
    <div class="form-actions">
      <button class="btn-success" onclick="submitAutoDivideGroups('${classId}')"><i class="fas fa-check"></i> Thực hiện chia tổ</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitAutoDivideGroups(classId) {
  const groupCount = Number(document.getElementById('auto-group-count').value) || 4;
  const shuffle = document.getElementById('auto-group-shuffle').checked;
  try {
    const res = await apiCall(`/api/class/${classId}/groups/auto-divide`, 'POST', { groupCount, shuffle });
    if (res.success) {
      allClasses[classId].groups = res.groups;
      showToast(`Đã chia lớp thành ${groupCount} tổ thành công!`, 'success');
      closeModal();
      if (document.getElementById('group-class-select')) {
        document.getElementById('group-class-select').value = classId;
        loadGroupsForClass();
      }
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== TOOLS QUẢN LÝ TRỰC QUAN CHO GIÁO VIÊN (1.3.1) =====
function renderTeacherTools() {
  const classes = sortClassesAZ(Object.values(allClasses));
  if (!adminSelectedClass && classes.length > 0) adminSelectedClass = classes[0].id;
  const classesOpts = classes.map(c => `<option value="${c.id}" ${c.id === adminSelectedClass ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('');
  const subjectsOpts = sortSubjectsAZ(Object.values(allSubjects)).map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

  const focusCls = adminSelectedClass ? allClasses[adminSelectedClass] : classes[0];
  const stuCount = focusCls ? Object.keys(focusCls.students || {}).length : 0;
  const grpCount = focusCls ? Object.keys(focusCls.groups || {}).length : 0;

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      ${classes.length > 0 ? `
        <div class="teacher-snapshot-card">
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:4px">${rmIcon('star', 12)} LỚP TRỌNG TÂM ĐANG CHỌN</div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <select id="tt-focus-class" class="form-select" style="font-weight:800" onchange="onTeacherFocusClassChange(this.value)">
                ${classesOpts}
              </select>
              <span class="badge badge-primary">${rmIcon('student', 12)} ${stuCount} học sinh</span>
              <span class="badge badge-success">${rmIcon('users', 12)} ${grpCount} tổ</span>
              ${focusCls?.joinCode ? `<span class="badge badge-warning" style="font-family:monospace;cursor:pointer" title="Bấm để copy mã lớp" onclick="copyClassCode('${escapeHtml(focusCls.joinCode)}')">${rmIcon('key', 12)} Mã lớp: ${escapeHtml(focusCls.joinCode)}</span>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn-secondary btn-sm" onclick="navigateTo('seating')"><i class="fas fa-th"></i> Sơ đồ lớp</button>
            <button type="button" class="btn-secondary btn-sm" onclick="navigateTo('conduct')"><i class="fas fa-star"></i> Chấm trật tự</button>
            <button type="button" class="btn-secondary btn-sm" onclick="navigateTo('grades')"><i class="fas fa-table"></i> Xem bảng điểm</button>
          </div>
        </div>
      ` : ''}

      <div class="tools-grid">
        <div class="tool-card">
          <div>
            <h4><i class="fas fa-edit" style="color:var(--primary)"></i> Nhập điểm nhanh cả lớp theo Môn</h4>
            <p>Mở bảng điểm trực tiếp bên dưới hoặc sang tab Nhập điểm có thanh tiến độ hoàn thành lớp.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="tt-class" class="form-select">${classesOpts}</select>
            <select id="tt-subject" class="form-select">${subjectsOpts}</select>
            <select id="tt-sem" class="form-select">
              <option value="1">Học kỳ 1</option>
              <option value="2">Học kỳ 2</option>
            </select>
            <button class="btn-primary btn-sm" onclick="openClassSubjectBulkGrades()"><i class="fas fa-table"></i> Mở bảng nhập nhanh ngay</button>
          </div>
        </div>

        <div class="tool-card green">
          <div>
            <h4><i class="fas fa-file-export" style="color:var(--success)"></i> Xuất Báo Cáo Excel &amp; Word Cả Lớp</h4>
            <p>Xuất bảng điểm đầy đủ (kèm thống kê chất lượng lớp, Đạt/Chưa đạt, Xếp loại &amp; SMAS) ra Excel hoặc Word A4.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="tt-export-class" class="form-select">${classesOpts}</select>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn-success btn-sm" style="flex:1" onclick="openClassExportModal('excel', document.getElementById('tt-export-class')?.value)"><i class="fas fa-file-excel"></i> Xuất Excel (.xlsx)</button>
              <button class="btn-primary btn-sm" style="flex:1" onclick="openClassExportModal('word', document.getElementById('tt-export-class')?.value)"><i class="fas fa-file-word"></i> Xuất Word (.doc)</button>
            </div>
          </div>
        </div>

        <div class="tool-card gold">
          <div>
            <h4><i class="fas fa-layer-group" style="color:#E65100"></i> Tạo lớp &amp; Chia tổ nhanh</h4>
            <p>Tạo lớp học mới (tự sinh mã bảo mật) hoặc chia đều học sinh trong lớp vào các tổ tự động.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn-secondary btn-sm" onclick="openCreateClass()"><i class="fas fa-plus"></i> Tạo lớp học mới</button>
            <select id="tt-divide-class" class="form-select">${classesOpts}</select>
            <button class="btn-primary btn-sm" onclick="const cid=document.getElementById('tt-divide-class').value; if(cid) openAutoDivideGroups(cid);"><i class="fas fa-random"></i> Chia tổ tự động</button>
          </div>
        </div>

        <div class="tool-card red">
          <div>
            <h4><i class="fas fa-bullhorn" style="color:var(--danger)"></i> Thông báo, Vinh danh &amp; Báo cáo</h4>
            <p>Đăng thông báo lên Bảng tin, ghim vinh danh Trang chủ hoặc kiểm tra báo cáo sai điểm từ Tổ trưởng.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn-danger btn-sm" onclick="openCreateAnnouncementModal()"><i class="fas fa-bullhorn"></i> Đăng thông báo lớp</button>
            <button class="btn-primary btn-sm" onclick="openPinHonorModal()"><i class="fas fa-thumbtack"></i> Ghim vinh danh học sinh</button>
            <button class="btn-secondary btn-sm" onclick="openGradeReportsModal()"><i class="fas fa-flag"></i> Xem Báo cáo sai điểm</button>
          </div>
        </div>
      </div>
      <div id="tt-bulk-area" style="margin-top:20px"></div>
    </div>
  `;
}

function onTeacherFocusClassChange(classId) {
  adminSelectedClass = classId;
  renderTeacherTools();
}

async function openClassSubjectBulkGrades() {
  const classId = document.getElementById('tt-class')?.value;
  const subjectId = document.getElementById('tt-subject')?.value;
  const sem = Number(document.getElementById('tt-sem')?.value || 1);
  if (!classId || !subjectId) {
    showToast('Vui lòng chọn đầy đủ Lớp và Môn học!', 'warning');
    return;
  }

  const cls = allClasses[classId];
  const sub = allSubjects[subjectId];
  if (!cls || !sub) return;

  const res = await apiCall(`/api/grades/${classId}`);
  const allGrades = res.grades || {};
  const studentUids = typeof getValidClassStudentUids === 'function'
    ? getValidClassStudentUids(cls)
    : Object.keys(cls.students || {});

  if (studentUids.length === 0) {
    document.getElementById('tt-bulk-area').innerHTML = `<div class="empty-state">${rmIconBadge('student', 'blue', 26)}<p>Lớp chưa có học sinh!</p></div>`;
    return;
  }

  currentGradesClassId = classId;
  const sc = sub[`semester${sem}`] || {};
  const txMax = sc.thuongXuyen || 0;

  let rows = '';
  studentUids.forEach(uid => {
    const u = allUsers[uid] || {};
    const g = ((allGrades[uid] || {})[subjectId] || {})[`ky${sem}`] || {};

    if (sub.type === 'pass_fail') {
      rows += `<tr>
        <td style="text-align:left;font-weight:700">${u.fullName || u.email}</td>
        ${[0, 1].map(i => `<td>${renderPassFailCell(subjectId, sem, 'thuongXuyen', i, g.thuongXuyen?.[i] ?? '', uid, true, false)}</td>`).join('')}
        ${[0, 1].map(i => `<td>${renderPassFailCell(subjectId, sem, 'duPhong', i, g.duPhong?.[i] ?? '', uid, true, false)}</td>`).join('')}
        <td>${renderPassFailCell(subjectId, sem, 'cuoiKy', null, g.cuoiKy ?? '', uid, true, false)}</td>
      </tr>`;
    } else {
      rows += `<tr>
        <td style="text-align:left;font-weight:700;white-space:nowrap">${u.fullName || u.email}</td>
        ${[0, 1, 2, 3].map(i => i < txMax
          ? `<td>${renderScoreCell(subjectId, sem, 'thuongXuyen', i, g.thuongXuyen?.[i] ?? '', uid, true, false, 'grade-input')}</td>`
          : `<td style="color:var(--text-light)">—</td>`).join('')}
        ${[0, 1].map(i => `<td>${renderScoreCell(subjectId, sem, 'duPhong', i, g.duPhong?.[i] ?? '', uid, true, false, 'grade-input grade-input-backup')}</td>`).join('')}
        <td>${renderScoreCell(subjectId, sem, 'diemCong', null, g.diemCong ?? '', uid, true, false, 'grade-input grade-input-bonus', 5)}</td>
        <td>${renderScoreCell(subjectId, sem, 'giuaKy', null, g.giuaKy ?? '', uid, true, false, 'grade-input')}</td>
        <td>${renderScoreCell(subjectId, sem, 'cuoiKy', null, g.cuoiKy ?? '', uid, true, false, 'grade-input')}</td>
        <td class="grade-avg" style="${getScoreColor(g.trungBinh)}">${formatScore(g.trungBinh)}</td>
      </tr>`;
    }
  });

  document.getElementById('tt-bulk-area').innerHTML = `
    <div class="admin-section">
      <div class="admin-section-header">
        <div class="admin-section-title">${rmIcon('list', 15)} Nhập nhanh: ${sub.name} — Lớp ${cls.name} (Học kỳ ${sem})</div>
        <span class="badge badge-primary">Tự động lưu ngay khi nhập</span>
      </div>
      <div class="smas-notice"><i class="fas fa-exclamation-triangle"></i><span>${SMAS_DISCLAIMER}</span></div>
      <div class="grades-wrapper">
        <table class="grades-table">
          <thead>
            ${sub.type === 'pass_fail'
              ? `<tr><th style="text-align:left">Học sinh</th><th>TX1</th><th>TX2</th><th>DP1</th><th>DP2</th><th>Cuối kỳ</th></tr>`
              : `<tr><th style="text-align:left">Học sinh</th><th>TX1</th><th>TX2</th><th>TX3</th><th>TX4</th><th>DP1</th><th>DP2</th><th>Điểm +</th><th>GK</th><th>CK</th><th>TB</th></tr>`}
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

async function exportFullClassExcel() {
  const classId = document.getElementById('tt-export-class')?.value || adminSelectedClass;
  if (typeof openClassExportModal === 'function') {
    openClassExportModal('excel', classId);
  }
}

// ===== TRUNG TÂM QUẢN TRỊ TỐI ƯU CHO ADMIN (1.3.1) =====
async function renderAdminTools() {
  if (!isAdmin()) {
    document.getElementById('admin-content').innerHTML = `<div class="empty-state">${rmIconBadge('lock', 'amber', 26)}<p>Chỉ Admin mới có quyền sử dụng Tools Admin!</p></div>`;
    return;
  }

  let settings = { allowStudentGradeInput: true, lockChat: false, lockForum: false, lockPrivilegedRegister: false, requireEmailVerification: false, maintenanceMode: false, maintenanceEndAt: null, maintenanceAutoDisable: false, maintenanceMessage: '' };
  let recentAudit = [];
  let secCount = 0;
  let sysStats = null;

  const [setRes, auditRes, secRes, statsRes] = await Promise.allSettled([
    apiCall('/api/admin/settings'),
    apiCall('/api/admin/audit-logs'),
    apiCall('/api/admin/security-logs'),
    apiCall('/api/admin/system-stats')
  ]);
  if (setRes.status === 'fulfilled' && setRes.value?.success && setRes.value.settings) {
    settings = setRes.value.settings;
    cachedAdminSettingsSnapshot = settings;
  }
  if (auditRes.status === 'fulfilled' && auditRes.value?.success && Array.isArray(auditRes.value.logs)) {
    recentAudit = auditRes.value.logs.slice(0, 5);
  }
  if (secRes.status === 'fulfilled' && secRes.value?.success && Array.isArray(secRes.value.logs)) {
    secCount = secRes.value.logs.length;
  }
  if (statsRes.status === 'fulfilled' && statsRes.value?.success && statsRes.value.stats) {
    sysStats = statsRes.value.stats;
  }

  const classesOpts = sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  const allAccountsList = sortUsersAZ(Object.values(allUsers));
  const assignableUsers = allAccountsList.filter(u => u.role !== 'admin' && u.uid !== currentUser?.uid);

  const switchItem = (key, title, desc, isGoodWhenTrue, labelTrue, labelFalse) => {
    const val = Boolean(settings[key]);
    const nextVal = !val;
    const activeGood = isGoodWhenTrue ? val : !val;
    return `
      <div class="admin-switch-card ${!activeGood ? 'is-alert' : ''}">
        <div>
          <strong style="font-size:13.5px;color:var(--primary-dark);display:block">${title}</strong>
          <small class="text-muted">${desc}</small>
        </div>
        <button type="button" class="admin-switch-btn ${activeGood ? 'on' : 'off'}" onclick="toggleAdminSetting('${key}', ${nextVal})">
          ${val ? labelTrue : labelFalse}
        </button>
      </div>
    `;
  };

  const maintEtaText = settings.maintenanceMode && settings.maintenanceEndAt
    ? `Hẹn giờ tới ${new Date(settings.maintenanceEndAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}`
    : 'Chưa đặt bộ đếm';

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel" style="display:flex;flex-direction:column;gap:18px">
      ${sysStats ? `
        <div class="admin-kpi-bar">
          <div class="admin-kpi-pill"><strong>${sysStats.totalUsers}</strong><span>${rmIcon('users', 13)} Tài khoản</span></div>
          <div class="admin-kpi-pill"><strong style="color:var(--success)">${sysStats.verifiedUsers}</strong><span>${rmIcon('check', 13)} Email Đã xác minh</span></div>
          <div class="admin-kpi-pill"><strong style="color:${sysStats.unverifiedUsers ? '#D97706' : 'var(--success)'}">${sysStats.unverifiedUsers}</strong><span>${rmIcon('warning', 13)} Email Chưa xác minh</span></div>
          <div class="admin-kpi-pill"><strong style="color:${sysStats.lockedUsers ? 'var(--danger)' : 'var(--success)'}">${sysStats.lockedUsers}</strong><span>${rmIcon('lock', 13)} Bị khóa</span></div>
          <div class="admin-kpi-pill"><strong style="color:${sysStats.orphanReferences ? 'var(--danger)' : 'var(--success)'}">${sysStats.orphanReferences}</strong><span>${rmIcon('wrench', 13)} UID mồ côi</span></div>
        </div>
      ` : ''}

      <!-- Panel 1: Công tắc điều khiển hệ thống + Bộ đếm Bảo trì + Thông báo hệ thống -->
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-sliders-h"></i> 1. Bảng Công Tắc Điều Khiển Hệ Thống Real-time</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn-secondary btn-sm" onclick="openSystemNoticeEditorModal()">${rmIcon('megaphone', 13)} Thông báo hệ thống (${settings.systemNotice?.active ? 'Đang hiện' : 'Tắt'})</button>
            <button type="button" class="btn-primary btn-sm" onclick="openMaintenanceTimerModal()">${rmIcon('clock', 13)} Hẹn giờ Bảo trì (${escapeHtml(maintEtaText)})</button>
          </div>
        </div>
        <div class="admin-switch-grid">
          ${switchItem('allowStudentGradeInput', `${rmIcon('edit', 14)} Học sinh tự nhập điểm`, 'Cho phép HS nhập vào ô điểm trống', true, `${rmIcon('check', 12)} Đang MỞ`, `${rmIcon('lock', 12)} Đang KHÓA`)}
          ${switchItem('enableAiAssistant', `${rmIcon('robot', 14)} Trợ lý AI Robert Raumania`, 'Hỗ trợ giải bài tập, check lỗi & Web', true, `${rmIcon('check', 12)} Đang BẬT`, `${rmIcon('lock', 12)} Đang TẮT`)}
          ${switchItem('lockPrivilegedRegister', `${rmIcon('key', 14)} Cổng tạo TK đặc quyền`, 'Đăng ký TK Giáo viên / Admin', false, `${rmIcon('lock', 12)} Đang KHÓA`, `${rmIcon('check', 12)} Đang MỞ`)}
          ${switchItem('requireEmailVerification', `${rmIcon('check', 14)} Bắt buộc xác minh Email`, 'Chỉ cho phép đăng nhập khi đã xác minh email', true, `${rmIcon('check', 12)} Đang BẬT`, `${rmIcon('unlock', 12)} Tự chọn`)}
          ${switchItem('lockChat', `${rmIcon('chat', 14)} Khung Chat lớp`, 'Khóa nhắn tin toàn hệ thống', false, `${rmIcon('lock', 12)} Đang KHÓA`, `${rmIcon('check', 12)} Đang MỞ`)}
          ${switchItem('lockForum', `${rmIcon('forum', 14)} Diễn đàn (Forum)`, 'Khóa đăng bài & bình luận mới', false, `${rmIcon('lock', 12)} Đang KHÓA`, `${rmIcon('check', 12)} Đang MỞ`)}
          ${switchItem('maintenanceMode', `${rmIcon('warning', 14)} Chế độ Bảo trì`, 'Chỉ Admin truy cập API/Web', false, `${rmIcon('warning', 12)} ĐANG BẬT`, `${rmIcon('check', 12)} Bình thường`)}
        </div>
      </div>

      <!-- Panel 2: Thao tác nhanh Tài khoản & Phân quyền + Panel 3: An ninh, Dọn UID & Sao lưu -->
      <div class="tools-grid">
        <div class="tool-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
              <h4 style="margin:0"><i class="fas fa-user-cog" style="color:var(--primary)"></i> 2. Tài Khoản, Xác Minh &amp; Phân Quyền</h4>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn-primary btn-sm" onclick="openExportAccountsModal()">${rmIcon('download', 12)} Xuất TK</button>
                <button class="btn-success btn-sm" onclick="openAdminCreateUserModal()"><i class="fas fa-user-plus"></i> Tạo TK mới</button>
              </div>
            </div>
            <input type="text" id="at-user-filter" class="form-input" style="margin-bottom:10px;padding:7px 11px" placeholder="Lọc nhanh tên / email tài khoản..." oninput="filterAdminToolUserDropdowns()"/>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="font-size:12px;font-weight:700;color:var(--primary-dark)">Đổi tên hoặc xác minh email nhanh:</div>
            <select id="at-rename-uid" class="form-select" onchange="onAdminToolsRenameSelectChange()">
              <option value="">-- Chọn tài khoản --</option>
              ${allAccountsList.map(u => {
                const tag = u.role === 'admin' ? 'Admin' : u.role === 'modder' ? 'Modder' : u.role === 'teacher' ? 'GV' : 'HS';
                const vMark = u.emailVerified ? '✓' : 'Chưa XM';
                return `<option value="${u.uid}" data-hay="${escapeHtml((u.fullName || '') + ' ' + (u.email || ''))}">${escapeHtml(u.fullName || u.email)} (${tag} • ${vMark})</option>`;
              }).join('')}
            </select>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <input type="text" id="at-rename-input" class="form-input" style="flex:1;min-width:140px" maxlength="80" placeholder="Tên hiển thị mới..."/>
              <button class="btn-primary btn-sm" onclick="renameAccountFromAdminTools()"><i class="fas fa-save"></i> Đổi tên</button>
              <button class="btn-success btn-sm" onclick="const uid=document.getElementById('at-rename-uid')?.value; if(uid) adminToggleEmailVerified(uid, true); else showToast('Chọn tài khoản trước!','warning');"><i class="fas fa-check-circle"></i> Xác minh Email</button>
            </div>

            <div style="font-size:12px;font-weight:700;color:#E65100;margin-top:4px">Gán vai trò (HS / GV / Modder):</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <select id="at-role-uid" class="form-select" style="flex:1;min-width:160px">
                <option value="">-- Chọn tài khoản --</option>
                ${assignableUsers.map(u => {
                  const tag = u.role === 'modder' ? 'Modder' : u.role === 'teacher' ? 'GV' : 'HS';
                  return `<option value="${u.uid}" data-hay="${escapeHtml((u.fullName || '') + ' ' + (u.email || ''))}">${escapeHtml(u.fullName || u.email)} (${tag})</option>`;
                }).join('')}
              </select>
              <select id="at-role-value" class="form-select">
                <option value="student">Học sinh</option>
                <option value="teacher">Giáo viên</option>
                <option value="modder">Modder</option>
              </select>
              <button class="btn-primary btn-sm" onclick="assignRoleFromAdminTools()"><i class="fas fa-check"></i> Gán</button>
            </div>
          </div>
        </div>

        <div class="tool-card green">
          <div>
            <h4><i class="fas fa-shield-alt" style="color:var(--success)"></i> 3. An Ninh, Dọn Dẹp DB &amp; Sao Lưu</h4>
            <p>Theo dõi 5 thao tác Admin mới nhất, cảnh báo dò mã (${secCount} sự kiện), dọn UID mồ côi &amp; sao lưu dữ liệu JSON.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="background:white;border:1px solid #C8E6C9;border-radius:8px;padding:8px 10px;max-height:135px;overflow-y:auto">
              ${recentAudit.length === 0 ? `<small class="text-muted">Chưa có thao tác kiểm toán mới.</small>` : recentAudit.map(l => `
                <div style="font-size:11.5px;padding:3px 0;border-bottom:1px dashed #E2E8F0;display:flex;justify-content:space-between;gap:6px">
                  <span><strong style="color:var(--primary-dark)">${escapeHtml(l.action || '')}</strong>: ${escapeHtml(l.detail || '')}</span>
                  <small class="text-muted">${l.timestamp ? new Date(l.timestamp).toLocaleTimeString('vi-VN') : ''}</small>
                </div>
              `).join('')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn-secondary btn-sm" onclick="openAdminAuditLogsModal()"><i class="fas fa-clipboard-list"></i> Nhật ký Admin</button>
              <button class="btn-secondary btn-sm" onclick="openSecurityLogsModal()"><i class="fas fa-user-secret"></i> Bảo mật (${secCount})</button>
              <button class="btn-warning btn-sm" style="background:#FFF8E1;color:#92400E;border:1px solid #FCD34D" onclick="adminCleanupOrphanedData()"><i class="fas fa-broom"></i> Dọn UID mồ côi (${sysStats?.orphanReferences ?? 0})</button>
              <button class="btn-success btn-sm" onclick="downloadFullSystemBackup()"><i class="fas fa-download"></i> Backup JSON</button>
              <button class="btn-primary btn-sm" onclick="openAddUpdateLogModal()"><i class="fas fa-plus"></i> Update Log</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Panel 4: Bảo trì & Dọn dữ liệu lớp (gom chung 1 chỗ an toàn) -->
      <div class="admin-section" style="border-top-color:var(--danger);background:linear-gradient(175deg,#FFFDFD,#FFF2F2)">
        <div class="admin-section-header">
          <div class="admin-section-title" style="color:var(--danger)"><i class="fas fa-exclamation-triangle"></i> 4. Vùng Bảo Trì Dữ Liệu Theo Lớp (Danger Zone)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select id="at-clean-class" class="form-select">${classesOpts}</select>
            <button class="btn-secondary btn-sm" onclick="adminClearClassChat()"><i class="fas fa-comment-slash"></i> Xóa chat lớp</button>
            <button class="btn-secondary btn-sm" onclick="adminResetCurrentConduct()"><i class="fas fa-undo"></i> Reset trật tự tuần</button>
            <button class="btn-danger btn-sm" onclick="adminResetClassGrades()"><i class="fas fa-trash-alt"></i> Xóa toàn bộ điểm lớp</button>
          </div>
        </div>
        <p class="text-muted" style="margin:0;font-size:12.5px">Mọi thao tác dọn dẹp dữ liệu trên đều yêu cầu xác nhận 2 lớp để tránh bấm nhầm ngoài ý muốn.</p>
      </div>
    </div>
  `;
}

async function adminCleanupOrphanedData() {
  if (!isAdmin()) return;
  const ok = await confirmDialog({
    title: 'Quét & Dọn tham chiếu UID mồ côi',
    icon: 'fa-broom',
    tone: 'warning',
    message: 'Hệ thống sẽ rà soát toàn bộ Lớp, Tổ, Sơ đồ chỗ ngồi, Bảng điểm và Vinh danh để xóa các tham chiếu tới tài khoản đã bị xóa trước đây.',
    confirmText: 'Quét & Dọn ngay'
  });
  if (!ok) return;
  try {
    const res = await apiCall('/api/admin/cleanup-orphans', 'POST');
    if (res.success) {
      showToast(`Đã dọn sạch ${res.cleaned || 0} tham chiếu UID mồ côi!`, 'success');
      await loadGlobalData();
      renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function filterAdminToolUserDropdowns() {
  const q = (document.getElementById('at-user-filter')?.value || '').trim().toLowerCase();
  ['at-rename-uid', 'at-role-uid'].forEach(selId => {
    const sel = document.getElementById(selId);
    if (!sel) return;
    Array.from(sel.options).forEach((opt, idx) => {
      if (idx === 0) return;
      const hay = (opt.dataset.hay || opt.textContent || '').toLowerCase();
      opt.hidden = Boolean(q && !hay.includes(q));
    });
  });
}

async function toggleAdminSetting(key, val) {
  try {
    const res = await apiCall('/api/admin/settings', 'PUT', { [key]: val });
    if (res.success) {
      cachedAdminSettingsSnapshot = res.settings || { ...(cachedAdminSettingsSnapshot || {}), [key]: val };
      if (typeof systemSettings !== 'undefined') {
        systemSettings = { ...systemSettings, ...cachedAdminSettingsSnapshot };
        if (typeof applySystemSettingsUI === 'function') applySystemSettingsUI();
      }
      showToast('Đã cập nhật cấu hình hệ thống!', 'success');
      renderStaffCommandBanner();
      renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function openSecurityLogsModal() {
  openModal(`<div class="modal-title"><i class="fas fa-user-secret"></i> Nhật ký bảo mật 3 lớp</div><p class="text-muted">Đang tải nhật ký...</p>`);
  try {
    const res = await apiCall('/api/admin/security-logs');
    if (!res.success) {
      document.getElementById('modal-content').innerHTML = `<div class="modal-title">Lỗi</div><p>${escapeHtml(res.message)}</p>`;
      return;
    }
    const logs = res.logs || [];
    document.getElementById('modal-content').innerHTML = `
      <div class="modal-title"><i class="fas fa-user-secret"></i> Nhật ký bảo mật &amp; Cảnh báo dò mã</div>
      ${logs.length === 0 ? `<p class="text-muted">Chưa có sự kiện bảo mật nào được ghi nhận.</p>` : `
        <div class="table-responsive" style="max-height:55vh;overflow-y:auto">
          <table class="data-table">
            <thead><tr><th>Loại mã</th><th>Kết quả</th><th>Email / IP</th><th>Thời gian</th></tr></thead>
            <tbody>
              ${logs.map(l => {
                const badge = l.result === 'SUCCESS'
                  ? `<span class="badge badge-success">${rmIcon('check', 11)} Hợp lệ</span>`
                  : l.result === 'LOCKED_OUT'
                    ? `<span class="badge badge-danger">${rmIcon('lock', 11)} Khóa IP 15p</span>`
                    : l.result === 'BLOCKED_BY_GATE'
                      ? `<span class="badge badge-warning">${rmIcon('warning', 11)} Cổng khóa</span>`
                      : `<span class="badge badge-danger">${rmIcon('cross', 11)} Sai mã</span>`;
                return `
                  <tr>
                    <td><strong>${escapeHtml(l.scope || '—')}</strong></td>
                    <td>${badge}</td>
                    <td><small>${escapeHtml(l.email || 'N/A')}<br>${escapeHtml(l.ip || '')}</small></td>
                    <td><small>${l.timestamp ? new Date(l.timestamp).toLocaleString('vi-VN') : ''}</small></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
      <div class="form-actions" style="justify-content:space-between">
        ${isAdmin() && logs.length > 0 ? `<button class="btn-danger btn-sm" onclick="clearOldSecurityLogs()"><i class="fas fa-trash"></i> Dọn nhật ký cũ</button>` : '<span></span>'}
        <button class="btn-secondary" onclick="closeModal()">Đóng</button>
      </div>
    `;
  } catch {
    showToast('Lỗi tải nhật ký bảo mật!', 'error');
  }
}

async function clearOldSecurityLogs() {
  const ok = await confirmDialog({
    title: 'Dọn nhật ký bảo mật',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Xóa toàn bộ nhật ký cảnh báo bảo mật cũ sau khi đã kiểm tra?'
  });
  if (!ok) return;
  try {
    const res = await apiCall('/api/admin/security-logs', 'DELETE');
    if (res.success) {
      showToast('Đã dọn nhật ký bảo mật!', 'success');
      openSecurityLogsModal();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function openAdminAuditLogsModal() {
  openModal(`<div class="modal-title"><i class="fas fa-clipboard-list"></i> Nhật ký thao tác Quản trị (Audit Log)</div><p class="text-muted">Đang tải nhật ký...</p>`);
  try {
    const res = await apiCall('/api/admin/audit-logs');
    if (!res.success) {
      document.getElementById('modal-content').innerHTML = `<div class="modal-title">Lỗi</div><p>${escapeHtml(res.message)}</p>`;
      return;
    }
    const logs = res.logs || [];
    document.getElementById('modal-content').innerHTML = `
      <div class="modal-title"><i class="fas fa-clipboard-list"></i> Nhật ký thao tác Quản trị (Audit Log)</div>
      ${logs.length === 0 ? `<p class="text-muted">Chưa có thao tác quản trị nào được ghi nhận.</p>` : `
        <div class="table-responsive" style="max-height:55vh;overflow-y:auto">
          <table class="data-table">
            <thead><tr><th>Người thực hiện</th><th>Hành động</th><th>Chi tiết</th><th>Thời gian</th></tr></thead>
            <tbody>
              ${logs.map(l => `
                <tr>
                  <td><strong>${escapeHtml(l.actorName || 'Admin')}</strong><br><small class="text-muted">${escapeHtml(l.actorRole || '')}</small></td>
                  <td><span class="badge badge-primary">${escapeHtml(l.action || '')}</span></td>
                  <td><small>${escapeHtml(l.detail || '—')}</small></td>
                  <td><small>${l.timestamp ? new Date(l.timestamp).toLocaleString('vi-VN') : ''}</small></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
      <div class="form-actions">
        <button class="btn-secondary" onclick="closeModal()">Đóng</button>
      </div>
    `;
  } catch {
    showToast('Lỗi tải nhật ký Admin!', 'error');
  }
}

async function downloadFullSystemBackup() {
  try {
    const res = await apiCall('/api/admin/backup');
    if (res.success) {
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `RMClass_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Đã tải bản sao lưu hệ thống!', 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function adminClearClassChat() {
  const classId = document.getElementById('at-clean-class')?.value;
  if (!classId) return;
  const clsName = allClasses[classId]?.name || '';
  const ok = await confirmDialog({
    title: 'Dọn dẹp khung chat lớp',
    icon: 'fa-comment-slash',
    tone: 'danger',
    targetLabel: `Lớp ${clsName}`,
    message: `Toàn bộ lịch sử tin nhắn trong Phòng Chat Lớp ${clsName} sẽ bị xóa vĩnh viễn!`,
    requireCheck: true,
    confirmText: 'Xóa toàn bộ chat'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/chat/${classId}`, 'DELETE');
    if (res.success) showToast('Đã xóa toàn bộ chat lớp!', 'success');
    else showToast('Lỗi: ' + res.message, 'error');
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function adminResetCurrentConduct() {
  const classId = document.getElementById('at-clean-class')?.value;
  if (!classId) return;
  const conductRes = await apiCall(`/api/conduct/${classId}`);
  const weekKey = conductRes.currentWeek?.weekKey;
  if (!weekKey) return;
  const clsName = allClasses[classId]?.name || '';
  const ok = await confirmDialog({
    title: 'Reset điểm trật tự tuần',
    icon: 'fa-undo',
    tone: 'warning',
    targetLabel: `Lớp ${clsName} (${conductRes.currentWeek.label})`,
    message: 'Toàn bộ ghi chú cộng/trừ điểm trật tự tuần này của lớp sẽ bị xóa và quay về mốc 100 điểm gốc.',
    confirmText: 'Reset về 100đ'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/conduct/${classId}/${weekKey}`, 'DELETE');
    if (res.success) showToast('Đã reset điểm trật tự tuần về 100đ!', 'success');
    else showToast('Lỗi: ' + res.message, 'error');
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function adminResetClassGrades() {
  const classId = document.getElementById('at-clean-class')?.value;
  if (!classId) return;
  const clsName = allClasses[classId]?.name || '';
  const ok = await confirmDialog({
    title: 'Cảnh báo: Xóa toàn bộ điểm lớp',
    icon: 'fa-exclamation-triangle',
    tone: 'danger',
    targetLabel: `Lớp ${clsName}`,
    message: `Xóa sạch TOÀN BỘ điểm HK1, HK2, Tổng kết và lịch sử xếp hạng tuần của toàn bộ học sinh lớp ${clsName}!`,
    requireCheck: true,
    checkLabel: `Tôi hiểu mọi điểm số của lớp ${clsName} sẽ mất vĩnh viễn`,
    confirmText: 'Xóa sạch điểm lớp'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/admin/class-grades/${classId}`, 'DELETE');
    if (res.success) showToast(`Đã xóa toàn bộ điểm lớp ${clsName}!`, 'success');
    else showToast('Lỗi: ' + res.message, 'error');
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openSystemNoticeEditorModal() {
  if (!isAdmin()) return;
  const cur = (typeof systemSettings !== 'undefined' && systemSettings.systemNotice) || {};
  const level = cur.level || 'info';
  openModal(`
    <div class="modal-title">${rmIcon('megaphone', 18)} Thông Báo Hệ Thống Toàn Web</div>
    <p class="text-muted" style="margin-bottom:12px">Hiển thị thanh thông báo nổi thời gian thực cho toàn bộ Học sinh, Giáo viên &amp; Modder (có thể chọn tự bật Popup khi phát thông báo mới).</p>
    <div class="form-group">
      <label>Tiêu đề thông báo *</label>
      <input type="text" id="sys-notice-title" class="form-input" maxlength="100" value="${escapeHtml(cur.title || '')}" placeholder="VD: Thông báo lịch kiểm tra giữa kỳ..."/>
    </div>
    <div class="form-group">
      <label>Nội dung thông báo hệ thống *</label>
      <textarea id="sys-notice-msg" class="form-input" rows="4" maxlength="500" placeholder="Nhập nội dung cần gửi tới toàn bộ người dùng...">${escapeHtml(cur.message || '')}</textarea>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Mức độ hiển thị</label>
        <select id="sys-notice-level" class="form-select" style="width:100%">
          <option value="info" ${level === 'info' ? 'selected' : ''}>Thông tin (Xanh dương)</option>
          <option value="success" ${level === 'success' ? 'selected' : ''}>Tin vui / Hoàn tất (Xanh lá)</option>
          <option value="warning" ${level === 'warning' ? 'selected' : ''}>Lưu ý (Vàng cam)</option>
          <option value="important" ${level === 'important' ? 'selected' : ''}>Khẩn cấp (Đỏ)</option>
        </select>
      </div>
      <div class="form-group" style="display:flex;align-items:center;gap:8px;padding-top:22px">
        <input type="checkbox" id="sys-notice-popup" ${cur.showPopup !== false ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer"/>
        <label for="sys-notice-popup" style="margin:0;cursor:pointer;font-weight:600">Tự bật cửa sổ Popup nổi 1 lần</label>
      </div>
    </div>
    <div class="form-actions" style="justify-content:space-between;flex-wrap:wrap">
      ${cur.active ? `<button type="button" class="btn-danger btn-sm" onclick="clearSystemNoticeFromAdmin()">Tắt thông báo hiện tại</button>` : '<span></span>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
        <button type="button" class="btn-primary" onclick="saveSystemNoticeFromModal()">${rmIcon('megaphone', 14)} Phát thông báo ngay</button>
      </div>
    </div>
  `);
}

async function saveSystemNoticeFromModal() {
  const title = document.getElementById('sys-notice-title')?.value.trim() || '';
  const message = document.getElementById('sys-notice-msg')?.value.trim() || '';
  const level = document.getElementById('sys-notice-level')?.value || 'info';
  const showPopup = Boolean(document.getElementById('sys-notice-popup')?.checked);

  if (!title && !message) {
    showToast('Vui lòng nhập tiêu đề hoặc nội dung thông báo!', 'warning');
    return;
  }

  const noticePayload = {
    id: `notice_${Date.now()}`,
    active: true,
    title: title.slice(0, 100),
    message: message.slice(0, 500),
    level,
    showPopup,
    updatedAt: Date.now(),
    authorName: currentUser?.fullName || 'Admin'
  };

  try {
    const res = await apiCall('/api/admin/settings', 'PUT', { systemNotice: noticePayload });
    if (res.success) {
      if (typeof systemSettings !== 'undefined') {
        systemSettings.systemNotice = noticePayload;
        if (typeof applySystemSettingsUI === 'function') applySystemSettingsUI();
      }
      if (cachedAdminSettingsSnapshot) cachedAdminSettingsSnapshot.systemNotice = noticePayload;
      closeModal();
      showToast('Đã phát thông báo hệ thống tới toàn bộ người dùng!', 'success');
      if (currentPageName === 'admin' && currentAdminTab === 'admin-tools') renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function clearSystemNoticeFromAdmin() {
  try {
    const res = await apiCall('/api/admin/settings', 'PUT', { systemNotice: { active: false, updatedAt: Date.now() } });
    if (res.success) {
      if (typeof systemSettings !== 'undefined') {
        systemSettings.systemNotice = null;
        if (typeof applySystemSettingsUI === 'function') applySystemSettingsUI();
      }
      if (cachedAdminSettingsSnapshot) cachedAdminSettingsSnapshot.systemNotice = null;
      closeModal();
      showToast('Đã tắt thông báo hệ thống!', 'success');
      if (currentPageName === 'admin' && currentAdminTab === 'admin-tools') renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function cleanupAdminModule(clearDom = true) {
  if (clearDom) {
    const bannerWrap = document.getElementById('staff-command-banner-wrap');
    if (bannerWrap) bannerWrap.innerHTML = '';
    const adminContent = document.getElementById('admin-content');
    if (adminContent) adminContent.innerHTML = '';
  }
}
