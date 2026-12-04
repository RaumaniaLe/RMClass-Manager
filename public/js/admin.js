// admin.js — Trang quản lý admin: lớp, học sinh, tổ nhóm, môn học, nhập điểm

let currentAdminTab = 'classes';
let adminSelectedClass = null;

function initAdminPage() {
  if (!isStaff()) {
    document.getElementById('admin-content').innerHTML = `<div class="empty-state"><span>🔒</span><p>Bạn không có quyền truy cập trang này!</p></div>`;
    return;
  }
  switchAdminTab('classes');
}

function switchAdminTab(tab) {
  currentAdminTab = tab;
  document.querySelectorAll('.admin-tab[data-atab]').forEach(el => {
    el.classList.toggle('active', el.dataset.atab === tab);
  });
  
  const content = document.getElementById('admin-content');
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
  const classes = Object.values(allClasses);
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-chalkboard"></i> Danh sách lớp học</div>
          <button class="btn-primary btn-sm" onclick="openCreateClass()"><i class="fas fa-plus"></i> Tạo lớp mới</button>
        </div>
        ${classes.length === 0 ? `<div class="empty-state"><span>🏫</span><p>Chưa có lớp nào</p></div>` : `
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
      showToast(`Đã đổi mã lớp mới: ${res.joinCode} 🔑`, 'success');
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
function renderAdminStudents() {
  const students = Object.values(allUsers).filter(u => u.role === 'student');
  
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-users"></i> Quản lý học sinh (${students.length})</div>
          <div style="display:flex;gap:8px">
            <select id="filter-class-students" class="form-select" onchange="renderAdminStudents()">
              <option value="">Tất cả lớp</option>
              ${Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
            </select>
          </div>
        </div>
        
        <div class="admin-section-header" style="background:#F8FBFF;padding:16px;border-radius:var(--radius-sm);margin-bottom:16px">
          <div class="admin-section-title" style="font-size:14px"><i class="fas fa-user-plus"></i> Thêm học sinh vào lớp</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="add-student-uid" class="form-select">
              <option value="">Chọn tài khoản</option>
              ${students.map(u => `<option value="${u.uid}">${u.fullName || u.email} ${u.classId ? `(đã ở lớp ${allClasses[u.classId]?.name||''})` : ''}</option>`).join('')}
            </select>
            <select id="add-student-class" class="form-select">
              <option value="">Chọn lớp</option>
              ${Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
            </select>
            <button class="btn-primary btn-sm" onclick="addStudentToClass()"><i class="fas fa-plus"></i> Thêm</button>
          </div>
        </div>
        
        ${students.length === 0 ? `<div class="empty-state"><span>🎓</span><p>Chưa có học sinh</p></div>` : `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Học sinh</th><th>Mã HS</th><th>Email</th><th>Lớp</th><th>Chức vụ</th><th>Biệt danh</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody>
              ${students.map(u => `
                <tr>
                  <td><strong>🎓 ${escapeHtml(u.fullName || '—')}</strong></td>
                  <td>${escapeHtml(u.studentCode || '—')}</td>
                  <td><small>${escapeHtml(u.email)}</small></td>
                  <td>${u.classId ? `<span class="badge badge-primary">🏫 ${escapeHtml(allClasses[u.classId]?.name||'?')}</span>` : '<span class="badge">Chưa có lớp</span>'}</td>
                  <td>${u.classRole ? getClassRoleBadge(u.classRole) : '<span class="text-muted">Thành viên</span>'}</td>
                  <td>${u.nickname ? `<span class="nickname-badge">🏷️ ${escapeHtml(u.nickname)}</span>` : '—'}</td>
                  <td class="actions">
                    ${isModOrAdmin() ? `<button class="btn-secondary btn-sm" title="Phân quyền ban cán sự" onclick="openSetClassRole('${u.uid}')"><i class="fas fa-user-tie"></i></button>` : ''}
                    <button class="btn-secondary btn-sm" title="Đặt biệt danh" onclick="openSetNickname('${u.uid}')"><i class="fas fa-tag"></i></button>
                    <button class="btn-secondary btn-sm" title="Sửa thông tin" onclick="openEditStudent('${u.uid}')"><i class="fas fa-edit"></i></button>
                    ${u.classId ? `<button class="btn-danger btn-sm" onclick="removeStudentFromClass('${u.uid}', '${u.classId}')"><i class="fas fa-sign-out-alt"></i> Xóa khỏi lớp</button>` : ''}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`}
      </div>
    </div>
  `;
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
      showToast('Đã thêm học sinh vào lớp! ✅', 'success');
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
        <option value="__custom__" ${isCustom ? 'selected' : ''}>✏️ Chức vụ khác (tự nhập)...</option>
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
      showToast('Đã cập nhật chức vụ ban cán sự! 🎖️', 'success');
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
            ${Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
          </select>
        </div>
        <div id="groups-content"><div class="empty-state"><span>👥</span><p>Chọn lớp để quản lý tổ nhóm</p></div></div>
      </div>
    </div>
  `;
}

function loadGroupsForClass() {
  const classId = document.getElementById('group-class-select').value;
  if (!classId) return;
  adminSelectedClass = classId;
  const cls = allClasses[classId];
  const groups = Object.values(cls.groups || {});
  const students = Object.keys(cls.students || {}).map(uid => allUsers[uid]).filter(Boolean);

  document.getElementById('groups-content').innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">
      <input type="text" id="new-group-name" class="form-input" style="flex:1;min-width:180px" placeholder="Tên tổ (VD: Tổ 1, Tổ 2...)"/>
      <button class="btn-primary btn-sm" onclick="createGroup('${classId}')"><i class="fas fa-plus"></i> Thêm tổ</button>
      <button class="btn-success btn-sm" onclick="openAutoDivideGroups('${classId}')"><i class="fas fa-random"></i> Chia tổ tự động</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px">
      ${groups.map(group => {
        const members = Object.keys(group.members || {}).map(uid => allUsers[uid]).filter(Boolean);
        return `
          <div class="card" style="border-left:4px solid var(--primary)">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <strong style="font-size:15px">👥 ${group.name}</strong>
              <div style="display:flex;gap:6px">
                <button class="btn-icon" onclick="openEditGroup('${classId}','${group.id}','${group.name}')"><i class="fas fa-edit" style="color:var(--primary)"></i></button>
                <button class="btn-icon" onclick="deleteGroup('${classId}','${group.id}')"><i class="fas fa-trash" style="color:var(--danger)"></i></button>
              </div>
            </div>
            <div style="margin-bottom:10px">
              ${members.length === 0 ? '<p class="text-muted">Chưa có thành viên</p>' : 
                members.map(m => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--border-light)">
                    <span style="font-size:13px">🎓 ${m.fullName||m.email}</span>
                    <button class="btn-icon" onclick="removeMemberFromGroup('${classId}','${group.id}','${m.uid}')">
                      <i class="fas fa-times" style="color:var(--danger);font-size:12px"></i>
                    </button>
                  </div>`).join('')}
            </div>
            <div style="display:flex;gap:6px">
              <select id="add-member-${group.id}" class="form-select" style="flex:1;font-size:12px">
                <option value="">Thêm thành viên...</option>
                ${students.filter(s => !group.members?.[s.uid]).map(s => `<option value="${s.uid}">${s.fullName||s.email}</option>`).join('')}
              </select>
              <button class="btn-success btn-sm" onclick="addMemberToGroup('${classId}','${group.id}')"><i class="fas fa-plus"></i></button>
            </div>
          </div>
        `;
      }).join('')}
      ${groups.length === 0 ? '<div class="empty-state"><span>👥</span><p>Chưa có tổ nào</p></div>' : ''}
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
  const subjects = Object.values(allSubjects);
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
            <span>📚</span>
            <p>Chưa có môn học. Nhấn "Khởi tạo môn học mặc định" để thêm tất cả môn theo chương trình!</p>
          </div>` :
          `<div class="table-responsive"><table class="data-table">
            <thead><tr><th>Môn học</th><th>Loại đánh giá</th><th>Kỳ 1 — TX/GK/CK</th><th>Kỳ 2 — TX/GK/CK</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody>
              ${subjects.map(sub => `
                <tr>
                  <td><strong>${sub.name}</strong></td>
                  <td>${sub.type === 'score' ? '<span class="badge badge-primary">📊 Điểm số</span>' : '<span class="badge badge-success">✅ Đạt/Chưa đạt</span>'}</td>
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
      showToast('Khởi tạo 11 môn học thành công! 🎉', 'success');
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

// ===== NHẬP ĐIỂM NHANH THEO TỪNG MÔN HỌC (DANH SÁCH HỌC SINH TỪ TRÊN XUỐNG DƯỚI) =====
let quickSubjectId = '';

function renderAdminGrades() {
  const subjects = Object.values(allSubjects);
  if (!quickSubjectId && subjects.length > 0) quickSubjectId = subjects[0].id;
  const classList = Object.values(allClasses);
  const defaultClassId = adminSelectedClass || classList[0]?.id || '';

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-edit"></i> Nhập điểm nhanh theo từng Môn học</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <select id="ag-class" class="form-select" onchange="loadQuickSubjectGradeTable()">
              <option value="">-- Chọn lớp --</option>
              ${classList.map(c => `<option value="${c.id}" ${c.id === defaultClassId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <select id="ag-sem" class="form-select" onchange="loadQuickSubjectGradeTable()">
              <option value="1">📘 Học kỳ 1</option>
              <option value="2">📗 Học kỳ 2</option>
            </select>
          </div>
        </div>

        ${subjects.length === 0 ? `<div class="empty-state"><span>📚</span><p>Chưa có môn học. Hãy sang tab Môn học để khởi tạo!</p></div>` : `
          <div class="subject-pill-bar" id="ag-subject-pills">
            ${subjects.map(s => `
              <button type="button" class="subject-pill ${s.id === quickSubjectId ? 'active' : ''}" onclick="selectQuickSubject('${s.id}')">
                ${s.type === 'pass_fail' ? '✅' : '📊'} ${escapeHtml(s.name)}
              </button>
            `).join('')}
          </div>
        `}

        <div id="ag-grades-area">
          <div class="empty-state"><span>✏️</span><p>Chọn lớp và môn học để nhập điểm từ trên xuống dưới</p></div>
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

async function loadQuickSubjectGradeTable() {
  const classId = document.getElementById('ag-class')?.value;
  const sem = Number(document.getElementById('ag-sem')?.value || 1);
  const sub = allSubjects[quickSubjectId];
  const area = document.getElementById('ag-grades-area');
  if (!area) return;

  if (!classId || !sub) {
    area.innerHTML = `<div class="empty-state"><span>✏️</span><p>Vui lòng chọn lớp và môn học</p></div>`;
    return;
  }

  adminSelectedClass = classId;
  currentGradesClassId = classId;
  const cls = allClasses[classId];
  const studentUids = Object.keys(cls?.students || {});

  if (studentUids.length === 0) {
    area.innerHTML = `<div class="empty-state"><span>🎓</span><p>Lớp ${escapeHtml(cls?.name || '')} chưa có học sinh nào!</p></div>`;
    return;
  }

  area.innerHTML = `<div class="empty-state"><span>⏳</span><p>Đang tải danh sách điểm môn ${escapeHtml(sub.name)}...</p></div>`;

  const res = await apiCall(`/api/grades/${classId}`);
  const allGrades = res.grades || {};
  const sc = sub[`semester${sem}`] || {};
  const txMax = sc.thuongXuyen || 0;

  let rowsHtml = '';
  studentUids.forEach((uid, rowIndex) => {
    const u = allUsers[uid] || {};
    const g = ((allGrades[uid] || {})[sub.id] || {})[`ky${sem}`] || {};

    if (sub.type === 'pass_fail') {
      rowsHtml += `<tr>
        <td>${rowIndex + 1}</td>
        <td style="text-align:left;font-weight:700;white-space:nowrap">${escapeHtml(u.fullName || u.email || uid)}</td>
        <td><small>${escapeHtml(u.studentCode || '—')}</small></td>
        ${[0, 1].map(i => `<td>${renderPassFailCell(sub.id, sem, 'thuongXuyen', i, g.thuongXuyen?.[i] ?? '', uid, true, false)}</td>`).join('')}
        ${[0, 1].map(i => `<td>${renderPassFailCell(sub.id, sem, 'duPhong', i, g.duPhong?.[i] ?? '', uid, true, false)}</td>`).join('')}
        <td>${renderPassFailCell(sub.id, sem, 'cuoiKy', null, g.cuoiKy ?? '', uid, true, false)}</td>
      </tr>`;
    } else {
      rowsHtml += `<tr>
        <td>${rowIndex + 1}</td>
        <td style="text-align:left;font-weight:700;white-space:nowrap">${escapeHtml(u.fullName || u.email || uid)}</td>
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
      <strong>📋 Môn: ${escapeHtml(sub.name)} — Lớp ${escapeHtml(cls.name)} (Học kỳ ${sem}) • ${studentUids.length} học sinh</strong>
      <span class="badge badge-success">💡 Nhập điểm và nhấn Enter / Tab để lưu tự động</span>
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
        const nextTr = tr?.nextElementSibling;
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

// ===== QUẢN LÝ TÀI KHOẢN (MODDER & ADMIN — KHÔNG GÁN QUYỀN TẠI ĐÂY) =====
function renderAdminAccounts() {
  if (!isModOrAdmin()) {
    document.getElementById('admin-content').innerHTML = `<div class="empty-state"><span>🔒</span><p>Chỉ Modder hoặc Admin mới có quyền quản lý tài khoản!</p></div>`;
    return;
  }

  const users = Object.values(allUsers);
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-user-shield"></i> Quản lý tài khoản (${users.length})</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input type="text" id="acc-search" class="form-input" style="width:200px;padding:7px 12px" placeholder="Tìm tên hoặc email..." oninput="filterAccountsTable()"/>
            <select id="acc-role-filter" class="form-select" onchange="filterAccountsTable()">
              <option value="">Tất cả vai trò</option>
              <option value="student">Học sinh</option>
              <option value="teacher">Giáo viên</option>
              <option value="modder">Modder</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>
        ${isAdmin() ? `<p class="text-muted" style="margin-bottom:12px">💡 Quyền Admin: bạn có thể <strong>Đổi tên</strong> bất kỳ tài khoản nào tại đây; chức năng <strong>Gán quyền / Thay đổi vai trò</strong> (Học sinh, Giáo viên, Modder) nằm trong mục <strong>Tools Admin</strong>.</p>` : `<p class="text-muted" style="margin-bottom:12px">🛡️ Quyền Modder: quản lý khóa, đặt lại mật khẩu và xóa tài khoản Học sinh / Giáo viên (không can thiệp vào Admin hoặc Modder khác).</p>`}
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th style="text-align:right">Thao tác quản trị</th>
              </tr>
            </thead>
            <tbody id="acc-table-body"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;
  filterAccountsTable();
}

function filterAccountsTable() {
  const q = (document.getElementById('acc-search')?.value || '').trim().toLowerCase();
  const roleFilter = document.getElementById('acc-role-filter')?.value || '';
  const tbody = document.getElementById('acc-table-body');
  if (!tbody) return;

  const filtered = Object.values(allUsers).filter(u => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (q) {
      const hay = `${u.fullName || ''} ${u.nickname || ''} ${u.email || ''} ${u.studentCode || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:24px">Không tìm thấy tài khoản phù hợp</td></tr>`;
    return;
  }

  const currentIsAdmin = isAdmin();

  tbody.innerHTML = filtered.map(u => {
    const isSelf = u.uid === currentUser?.uid;
    const targetProtected = !currentIsAdmin && (u.role === 'admin' || u.role === 'modder');
    const roleBadge = u.role === 'admin'
      ? '<span class="role-badge role-admin">👑 Admin</span>'
      : u.role === 'modder'
        ? '<span class="role-badge role-modder">🛡️ Modder</span>'
        : u.role === 'teacher'
          ? '<span class="role-badge role-teacher">👩‍🏫 Giáo viên</span>'
          : '<span class="role-badge role-student">🎓 Học sinh</span>';

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="width:30px;height:30px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(u, '🎓')}</span>
            <div>
              <strong>${escapeHtml(u.fullName || '—')}</strong> ${isSelf ? '<span class="badge badge-primary">Bạn</span>' : ''}
              ${u.nickname ? `<span class="nickname-badge" style="margin-left:4px">🏷️ ${escapeHtml(u.nickname)}</span>` : ''}
              ${u.classRole ? `<div>${getClassRoleBadge(u.classRole)}</div>` : ''}
            </div>
          </div>
        </td>
        <td><small>${escapeHtml(u.email || '—')}</small></td>
        <td>${roleBadge}</td>
        <td>${u.disabled ? '<span class="badge badge-danger">🔒 Đã khóa</span>' : '<span class="badge badge-success">✅ Hoạt động</span>'}</td>
        <td class="actions">
          ${currentIsAdmin ? `<button class="btn-secondary btn-sm" title="Đổi tên tài khoản" onclick="openAdminRenameModal('${u.uid}')"><i class="fas fa-pen"></i> Đổi tên</button>` : ''}
          ${(!isSelf && !targetProtected) ? `
            <button class="btn-secondary btn-sm" title="Đặt lại mật khẩu" onclick="openResetPasswordModal('${u.uid}')"><i class="fas fa-key"></i></button>
            <button class="btn-secondary btn-sm" title="${u.disabled ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}" onclick="toggleAccountLock('${u.uid}', ${!u.disabled})">
              <i class="fas ${u.disabled ? 'fa-unlock' : 'fa-lock'}"></i>
            </button>
            <button class="btn-danger btn-sm" title="Xóa tài khoản" onclick="deleteAccount('${u.uid}')"><i class="fas fa-trash"></i></button>
          ` : (!currentIsAdmin ? `<span class="text-muted">${isSelf ? 'Tài khoản hiện tại' : 'Được bảo vệ'}</span>` : '')}
        </td>
      </tr>
    `;
  }).join('');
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
      showToast(`Đã gán vai trò mới cho ${allUsers[uid]?.fullName || 'tài khoản'}! 🛡️`, 'success');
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
      showToast(`Đã đổi tên tài khoản thành "${savedName}"! ✏️`, 'success');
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
      showToast(`Đã đổi tên tài khoản thành "${savedName}"! ✏️`, 'success');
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
      showToast('Đã đặt lại mật khẩu thành công! 🔑', 'success');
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
      showToast(`Đã chia lớp thành ${groupCount} tổ thành công! 👥`, 'success');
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

// ===== TOOLS QUẢN LÝ CHO GIÁO VIÊN =====
function renderTeacherTools() {
  const classesOpts = Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  const subjectsOpts = Object.values(allSubjects).map(s => `<option value="${s.id}">${s.name}</option>`).join('');

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="tools-grid">
        <div class="tool-card">
          <div>
            <h4><i class="fas fa-edit" style="color:var(--primary)"></i> Nhập điểm nhanh cả lớp theo Môn</h4>
            <p>Chọn lớp, môn học và học kỳ để nhập điểm hàng loạt cho toàn bộ học sinh trên cùng 1 bảng.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="tt-class" class="form-select">${classesOpts}</select>
            <select id="tt-subject" class="form-select">${subjectsOpts}</select>
            <select id="tt-sem" class="form-select">
              <option value="1">Học kỳ 1</option>
              <option value="2">Học kỳ 2</option>
            </select>
            <button class="btn-primary btn-sm" onclick="openClassSubjectBulkGrades()"><i class="fas fa-table"></i> Mở bảng nhập nhanh</button>
          </div>
        </div>

        <div class="tool-card green">
          <div>
            <h4><i class="fas fa-file-excel" style="color:var(--success)"></i> Xuất Excel tổng hợp cả lớp</h4>
            <p>Xuất bảng điểm trung bình tất cả môn của toàn bộ học sinh trong lớp ra file Excel (.xlsx) kèm lưu ý SMAS.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="tt-export-class" class="form-select">${classesOpts}</select>
            <button class="btn-success btn-sm" onclick="exportFullClassExcel()"><i class="fas fa-download"></i> Xuất bảng điểm cả lớp</button>
          </div>
        </div>

        <div class="tool-card gold">
          <div>
            <h4><i class="fas fa-layer-group" style="color:#E65100"></i> Tạo lớp &amp; Chia tổ nhanh</h4>
            <p>Tạo lớp học mới hoặc chia đều tự động học sinh trong lớp vào các tổ để dễ theo dõi.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn-secondary btn-sm" onclick="openCreateClass()"><i class="fas fa-plus"></i> Tạo lớp học mới</button>
            <select id="tt-divide-class" class="form-select">${classesOpts}</select>
            <button class="btn-primary btn-sm" onclick="const cid=document.getElementById('tt-divide-class').value; if(cid) openAutoDivideGroups(cid);"><i class="fas fa-random"></i> Chia tổ tự động</button>
          </div>
        </div>

        <div class="tool-card red">
          <div>
            <h4><i class="fas fa-bullhorn" style="color:var(--danger)"></i> Thông báo &amp; Vinh danh nhanh</h4>
            <p>Đăng thông báo mới lên Bảng tin lớp hoặc ghim vinh danh học sinh tiêu biểu ở Trang chủ.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn-danger btn-sm" onclick="openCreateAnnouncementModal()"><i class="fas fa-bullhorn"></i> Đăng thông báo</button>
            <button class="btn-primary btn-sm" onclick="openPinHonorModal()"><i class="fas fa-thumbtack"></i> Ghim vinh danh học sinh</button>
          </div>
        </div>
      </div>
      <div id="tt-bulk-area" style="margin-top:20px"></div>
    </div>
  `;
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
  const studentUids = Object.keys(cls.students || {});

  if (studentUids.length === 0) {
    document.getElementById('tt-bulk-area').innerHTML = `<div class="empty-state"><span>🎓</span><p>Lớp chưa có học sinh!</p></div>`;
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
        <div class="admin-section-title">📋 Nhập nhanh: ${sub.name} — Lớp ${cls.name} (Học kỳ ${sem})</div>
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
  if (typeof XLSX === 'undefined') {
    showToast('Đang tải thư viện Excel!', 'warning');
    return;
  }
  const classId = document.getElementById('tt-export-class')?.value;
  if (!classId) { showToast('Chọn lớp cần xuất!', 'warning'); return; }
  const cls = allClasses[classId];
  const res = await apiCall(`/api/grades/${classId}`);
  const allGrades = res.grades || {};
  const scoreSubjects = Object.values(allSubjects).filter(s => s.type === 'score');

  const wb = XLSX.utils.book_new();
  for (const sem of [1, 2]) {
    const header = ['STT', 'Họ và tên', 'Mã HS', ...scoreSubjects.map(s => s.name), 'TB Chung'];
    const rows = [
      [`BẢNG TỔNG HỢP ĐIỂM HỌC KỲ ${sem} - LỚP ${cls.name}`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [],
      header
    ];
    Object.keys(cls.students || {}).forEach((uid, idx) => {
      const u = allUsers[uid] || {};
      const gStu = allGrades[uid] || {};
      const avgs = scoreSubjects.map(s => gStu[s.id]?.[`ky${sem}`]?.trungBinh ?? '');
      const validNums = avgs.filter(v => v !== '' && v !== null).map(Number);
      const overall = validNums.length ? Math.round((validNums.reduce((a, b) => a + b, 0) / validNums.length) * 10) / 10 : '';
      rows.push([idx + 1, u.fullName || u.email, u.studentCode || '', ...avgs, overall]);
    });
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, `Tong Hop HK${sem}`);
  }
  XLSX.writeFile(wb, `BangDiem_Lop_${cls.name.replace(/\s+/g, '_')}.xlsx`);
  showToast('Đã xuất Excel tổng hợp cả lớp! 📊', 'success');
}

// ===== TOOLS TOÀN QUYỀN CHO ADMIN =====
async function renderAdminTools() {
  if (!isAdmin()) {
    document.getElementById('admin-content').innerHTML = `<div class="empty-state"><span>🔒</span><p>Chỉ Admin mới có quyền sử dụng Tools Admin!</p></div>`;
    return;
  }

  let settings = { allowStudentGradeInput: true };
  try {
    const res = await apiCall('/api/admin/settings');
    if (res.success && res.settings) settings = res.settings;
  } catch {}

  const classesOpts = Object.values(allClasses).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  const allAccountsList = Object.values(allUsers);
  const assignableUsers = allAccountsList.filter(u => u.role !== 'admin' && u.uid !== currentUser?.uid);

  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="tools-grid">
        <div class="tool-card">
          <div>
            <h4><i class="fas fa-pen" style="color:var(--primary)"></i> Đổi tên tài khoản (Admin Only)</h4>
            <p>Đổi tên hiển thị &amp; tên xác thực của bất kỳ tài khoản nào (Học sinh, Giáo viên, Modder, Admin).</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="at-rename-uid" class="form-select" onchange="onAdminToolsRenameSelectChange()">
              <option value="">-- Chọn tài khoản --</option>
              ${allAccountsList.map(u => {
                const tag = u.role === 'admin' ? '👑 Admin' : u.role === 'modder' ? '🛡️ Modder' : u.role === 'teacher' ? '👩‍🏫 GV' : '🎓 HS';
                return `<option value="${u.uid}">${escapeHtml(u.fullName || u.email)} (${tag})</option>`;
              }).join('')}
            </select>
            <input type="text" id="at-rename-input" class="form-input" maxlength="80" placeholder="Nhập tên tài khoản mới..."/>
            <button class="btn-primary btn-sm" onclick="renameAccountFromAdminTools()"><i class="fas fa-save"></i> Đổi tên tài khoản</button>
          </div>
        </div>

        <div class="tool-card gold">
          <div>
            <h4><i class="fas fa-user-tag" style="color:#E65100"></i> Gán quyền tài khoản (Admin Only)</h4>
            <p>Phân quyền giữa Học sinh, Giáo viên và Modder (dưới quyền Admin, nhiều quyền hơn Giáo viên). Vai trò Admin không gán tại đây.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="at-role-uid" class="form-select">
              <option value="">-- Chọn tài khoản --</option>
              ${assignableUsers.map(u => {
                const tag = u.role === 'modder' ? '🛡️ Modder' : u.role === 'teacher' ? '👩‍🏫 GV' : '🎓 HS';
                return `<option value="${u.uid}">${escapeHtml(u.fullName || u.email)} (${tag})</option>`;
              }).join('')}
            </select>
            <select id="at-role-value" class="form-select">
              <option value="student">🎓 Học sinh</option>
              <option value="teacher">👩‍🏫 Giáo viên</option>
              <option value="modder">🛡️ Modder (Dưới Admin, trên Giáo viên)</option>
            </select>
            <button class="btn-primary btn-sm" onclick="assignRoleFromAdminTools()"><i class="fas fa-check"></i> Gán quyền</button>
          </div>
        </div>

        <div class="tool-card">
          <div>
            <h4><i class="fas fa-sliders-h" style="color:var(--primary)"></i> Quyền nhập điểm học sinh</h4>
            <p>Bật/tắt toàn cục quyền cho phép học sinh tự nhập điểm vào ô trống trên bảng điểm cá nhân.</p>
          </div>
          <div>
            <p style="margin-bottom:10px;font-size:13px">Trạng thái: <strong>${settings.allowStudentGradeInput !== false ? '✅ Đang MỞ cho học sinh nhập' : '🔒 Đang KHÓA học sinh nhập'}</strong></p>
            <button class="btn-primary btn-sm" onclick="toggleStudentGradeInputSetting(${settings.allowStudentGradeInput === false})">
              <i class="fas ${settings.allowStudentGradeInput === false ? 'fa-unlock' : 'fa-lock'}"></i>
              ${settings.allowStudentGradeInput === false ? 'Mở khóa nhập điểm HS' : 'Khóa nhập điểm HS'}
            </button>
          </div>
        </div>

        <div class="tool-card green">
          <div>
            <h4><i class="fas fa-database" style="color:var(--success)"></i> Sao lưu toàn bộ dữ liệu (JSON)</h4>
            <p>Tải về bản sao lưu toàn bộ lớp học, học sinh, bảng điểm, thông báo và điểm trật tự dưới dạng tệp JSON.</p>
          </div>
          <button class="btn-success btn-sm" onclick="downloadFullSystemBackup()"><i class="fas fa-download"></i> Tải bản sao lưu JSON</button>
        </div>

        <div class="tool-card gold">
          <div>
            <h4><i class="fas fa-broom" style="color:#E65100"></i> Dọn dẹp Chat &amp; Reset Trật tự</h4>
            <p>Xóa lịch sử khung chat của lớp hoặc đặt lại điểm trật tự tuần hiện tại của 1 lớp về 100đ.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="at-clean-class" class="form-select">${classesOpts}</select>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn-secondary btn-sm" onclick="adminClearClassChat()"><i class="fas fa-comment-slash"></i> Xóa chat lớp</button>
              <button class="btn-secondary btn-sm" onclick="adminResetCurrentConduct()"><i class="fas fa-undo"></i> Reset trật tự tuần</button>
            </div>
          </div>
        </div>

        <div class="tool-card red">
          <div>
            <h4><i class="fas fa-shield-alt" style="color:var(--danger)"></i> Bảo mật 3 lớp &amp; Cổng tạo TK Đặc quyền</h4>
            <p>Khóa/mở cổng tạo tài khoản Admin &amp; Giáo viên (Lớp 3) và kiểm tra nhật ký cảnh báo nhập sai mã.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="font-size:12.5px">Cổng tạo TK đặc quyền: <strong>${settings.lockPrivilegedRegister ? '🔒 Đang KHÓA' : '✅ Đang MỞ'}</strong></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn-primary btn-sm" onclick="togglePrivilegedGateSetting(${!settings.lockPrivilegedRegister})">
                <i class="fas ${settings.lockPrivilegedRegister ? 'fa-unlock' : 'fa-lock'}"></i>
                ${settings.lockPrivilegedRegister ? 'Mở cổng tạo TK' : 'Khóa cổng tạo TK'}
              </button>
              <button class="btn-secondary btn-sm" onclick="openSecurityLogsModal()"><i class="fas fa-user-secret"></i> Nhật ký bảo mật</button>
            </div>
          </div>
        </div>

        <div class="tool-card red">
          <div>
            <h4><i class="fas fa-exclamation-triangle" style="color:var(--danger)"></i> Vùng nguy hiểm: Reset điểm lớp</h4>
            <p>Xóa toàn bộ điểm số và lịch sử xếp hạng tuần của 1 lớp học (thao tác không thể hoàn tác).</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <select id="at-reset-grades-class" class="form-select">${classesOpts}</select>
            <button class="btn-danger btn-sm" onclick="adminResetClassGrades()"><i class="fas fa-trash-alt"></i> Xóa toàn bộ điểm lớp</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function toggleStudentGradeInputSetting(allow) {
  try {
    const res = await apiCall('/api/admin/settings', 'PUT', { allowStudentGradeInput: allow });
    if (res.success) {
      showToast(allow ? 'Đã MỞ quyền học sinh nhập điểm!' : 'Đã KHÓA quyền học sinh nhập điểm!', 'success');
      renderAdminTools();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function togglePrivilegedGateSetting(lockGate) {
  try {
    const res = await apiCall('/api/admin/settings', 'PUT', { lockPrivilegedRegister: lockGate });
    if (res.success) {
      showToast(lockGate ? 'Đã KHÓA cổng tạo tài khoản Admin/Giáo viên!' : 'Đã MỞ cổng tạo tài khoản Admin/Giáo viên!', 'success');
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
                  ? '<span class="badge badge-success">✅ Hợp lệ</span>'
                  : l.result === 'LOCKED_OUT'
                    ? '<span class="badge badge-danger">🔒 Khóa IP 15p</span>'
                    : l.result === 'BLOCKED_BY_GATE'
                      ? '<span class="badge badge-warning">🚧 Cổng khóa</span>'
                      : '<span class="badge badge-danger">❌ Sai mã</span>';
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
      <div class="form-actions">
        <button class="btn-secondary" onclick="closeModal()">Đóng</button>
      </div>
    `;
  } catch {
    showToast('Lỗi tải nhật ký bảo mật!', 'error');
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
      showToast('Đã tải bản sao lưu hệ thống! 💾', 'success');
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
  const classId = document.getElementById('at-reset-grades-class')?.value;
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
