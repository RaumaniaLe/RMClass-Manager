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
        <table class="data-table">
          <thead><tr><th>Tên lớp</th><th>Năm học</th><th>Học sinh</th><th>Mô tả</th><th style="text-align:right">Thao tác</th></tr></thead>
          <tbody>
            ${classes.map(cls => `
              <tr>
                <td><strong>${cls.name}</strong></td>
                <td>${cls.year || '—'}–${(cls.year||0)+1}</td>
                <td>${Object.keys(cls.students||{}).length} học sinh</td>
                <td>${cls.description || '—'}</td>
                <td class="actions">
                  <button class="btn-secondary btn-sm" onclick="openEditClass('${cls.id}')"><i class="fas fa-edit"></i></button>
                  ${isAdmin() ? `<button class="btn-danger btn-sm" onclick="deleteClass('${cls.id}')"><i class="fas fa-trash"></i></button>` : ''}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>`}
      </div>
    </div>
  `;
}

function openCreateClass() {
  openModal(`
    <div class="modal-title"><i class="fas fa-chalkboard"></i> Tạo lớp học mới</div>
    <div class="form-group"><label>Tên lớp *</label><input type="text" id="cls-name" class="form-input" placeholder="VD: 7A1, 8B2..."/></div>
    <div class="form-row">
      <div class="form-group"><label>Năm học</label><input type="number" id="cls-year" class="form-input" value="${new Date().getFullYear()}" min="2020" max="2040"/></div>
      <div class="form-group"><label>Mô tả</label><input type="text" id="cls-desc" class="form-input" placeholder="Lớp chọn, lớp thường..."/></div>
    </div>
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
  if (!name) { showToast('Nhập tên lớp!', 'warning'); return; }
  
  try {
    const res = await apiCall('/api/class', 'POST', { name, year: Number(year), description });
    if (res.success) {
      allClasses[res.id] = res.class;
      showToast(`Tạo lớp "${name}" thành công! 🏫`, 'success');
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
  if (!confirm(`Xóa lớp "${allClasses[classId]?.name}"? Thao tác này không thể hoàn tác!`)) return;
  try {
    const res = await apiCall(`/api/class/${classId}`, 'DELETE');
    if (res.success) {
      delete allClasses[classId];
      showToast('Đã xóa lớp!', 'success');
      renderAdminClasses();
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
        <table class="data-table">
          <thead><tr><th>Học sinh</th><th>Mã HS</th><th>Email</th><th>Lớp</th><th>Chức vụ</th><th>Biệt danh</th><th style="text-align:right">Thao tác</th></tr></thead>
          <tbody>
            ${students.map(u => `
              <tr>
                <td><strong>🎓 ${u.fullName || '—'}</strong></td>
                <td>${u.studentCode || '—'}</td>
                <td><small>${u.email}</small></td>
                <td>${u.classId ? `<span class="badge badge-primary">🏫 ${allClasses[u.classId]?.name||'?'}</span>` : '<span class="badge">Chưa có lớp</span>'}</td>
                <td>${u.classRole ? getClassRoleBadge(u.classRole) : '<span class="text-muted">Thành viên</span>'}</td>
                <td>${u.nickname ? `<span class="nickname-badge">🏷️ ${u.nickname}</span>` : '—'}</td>
                <td class="actions">
                  ${isAdmin() ? `<button class="btn-secondary btn-sm" title="Phân quyền ban cán sự" onclick="openSetClassRole('${u.uid}')"><i class="fas fa-user-tie"></i></button>` : ''}
                  <button class="btn-secondary btn-sm" title="Đặt biệt danh" onclick="openSetNickname('${u.uid}')"><i class="fas fa-tag"></i></button>
                  <button class="btn-secondary btn-sm" title="Sửa thông tin" onclick="openEditStudent('${u.uid}')"><i class="fas fa-edit"></i></button>
                  ${u.classId ? `<button class="btn-danger btn-sm" onclick="removeStudentFromClass('${u.uid}', '${u.classId}')"><i class="fas fa-sign-out-alt"></i> Xóa khỏi lớp</button>` : ''}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>`}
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
  if (!confirm('Xóa học sinh này khỏi lớp?')) return;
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
    <div style="display:flex;gap:8px;margin-bottom:16px">
      <input type="text" id="new-group-name" class="form-input" placeholder="Tên tổ (VD: Tổ 1, Tổ 2...)"/>
      <button class="btn-primary btn-sm" onclick="createGroup('${classId}')"><i class="fas fa-plus"></i> Thêm tổ</button>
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
  if (!confirm('Xóa tổ này?')) return;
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
          `<table class="data-table">
            <thead><tr><th>Môn học</th><th>Loại đánh giá</th><th>Kỳ 1 — TX/GK/CK</th><th>Kỳ 2 — TX/GK/CK</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody>
              ${subjects.map(sub => `
                <tr>
                  <td><strong>${sub.name}</strong></td>
                  <td>${sub.type === 'score' ? '<span class="badge badge-primary">📊 Điểm số</span>' : '<span class="badge badge-success">✅ Đạt/Chưa đạt</span>'}</td>
                  <td>${formatSubjectCols(sub, 1)}</td>
                  <td>${formatSubjectCols(sub, 2)}</td>
                  <td class="actions">
                    ${isAdmin() ? `<button class="btn-danger btn-sm" onclick="deleteSubject('${sub.id}')"><i class="fas fa-trash"></i></button>` : '<span class="text-muted">Chỉ đọc</span>'}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>`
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
  if (!confirm('Xóa môn học này sẽ xóa toàn bộ điểm liên quan! Tiếp tục?')) return;
  try {
    const res = await apiCall(`/api/admin/subjects/${id}`, 'DELETE');
    if (res.success) {
      delete allSubjects[id];
      showToast('Đã xóa môn học!', 'success');
      renderAdminSubjects();
    } else { showToast('Lỗi: ' + res.message, 'error'); }
  } catch { showToast('Lỗi!', 'error'); }
}

// ===== NHẬP ĐIỂM (ADMIN) =====
function renderAdminGrades() {
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-edit"></i> Nhập điểm nhanh</div>
        </div>
        <div style="display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap">
          <div class="form-group" style="margin:0">
            <label>Lớp</label>
            <select id="ag-class" class="form-select" onchange="loadAgStudents()">
              <option value="">-- Chọn lớp --</option>
              ${Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label>Học sinh</label>
            <select id="ag-student" class="form-select" onchange="loadAgGrades()">
              <option value="">-- Chọn học sinh --</option>
            </select>
          </div>
        </div>
        <div id="ag-grades-area">
          <div class="empty-state"><span>✏️</span><p>Chọn lớp và học sinh để nhập điểm</p></div>
        </div>
      </div>
    </div>
  `;
}

function loadAgStudents() {
  const classId = document.getElementById('ag-class').value;
  if (!classId) return;
  const cls = allClasses[classId];
  const sel = document.getElementById('ag-student');
  sel.innerHTML = '<option value="">-- Chọn học sinh --</option>' +
    Object.keys(cls.students||{}).map(uid => {
      const u = allUsers[uid];
      return u ? `<option value="${uid}">${u.fullName||u.email}</option>` : '';
    }).join('');
}

async function loadAgGrades() {
  const classId = document.getElementById('ag-class').value;
  const uid = document.getElementById('ag-student').value;
  if (!classId || !uid) return;
  
  // Lấy điểm hiện tại
  const res = await apiCall(`/api/grades/${classId}/${uid}`);
  const gradesData = res.grades || {};
  
  // Set global để grades.js render
  currentGradesClassId = classId;
  currentGradesUid = uid;
  currentGradesData = gradesData;
  
  document.getElementById('ag-grades-area').innerHTML = `<div id="grades-table-container"></div>`;
  renderGradesTable(uid, gradesData);
}

// ===== QUẢN LÝ TÀI KHOẢN (CHỈ ADMIN) =====
function renderAdminAccounts() {
  if (!isAdmin()) {
    document.getElementById('admin-content').innerHTML = `<div class="empty-state"><span>🔒</span><p>Chỉ Admin mới có quyền quản lý tài khoản!</p></div>`;
    return;
  }

  const users = Object.values(allUsers);
  document.getElementById('admin-content').innerHTML = `
    <div class="admin-panel">
      <div class="admin-section">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-user-shield"></i> Quản lý toàn bộ tài khoản (${users.length})</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input type="text" id="acc-search" class="form-input" style="width:200px;padding:7px 12px" placeholder="Tìm tên hoặc email..." oninput="filterAccountsTable()"/>
            <select id="acc-role-filter" class="form-select" onchange="filterAccountsTable()">
              <option value="">Tất cả vai trò</option>
              <option value="student">Học sinh</option>
              <option value="teacher">Giáo viên</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>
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
      const hay = `${u.fullName || ''} ${u.email || ''} ${u.studentCode || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding:24px">Không tìm thấy tài khoản phù hợp</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(u => {
    const isSelf = u.uid === currentUser?.uid;
    const roleBadge = u.role === 'admin'
      ? '<span class="role-badge role-admin">👑 Admin</span>'
      : u.role === 'teacher'
        ? '<span class="role-badge role-teacher">👩‍🏫 Giáo viên</span>'
        : '<span class="role-badge role-student">🎓 Học sinh</span>';

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="width:30px;height:30px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(u, '🎓')}</span>
            <div>
              <strong>${u.fullName || '—'}</strong> ${isSelf ? '<span class="badge badge-primary">Bạn</span>' : ''}
              ${u.classRole ? `<div>${getClassRoleBadge(u.classRole)}</div>` : ''}
            </div>
          </div>
        </td>
        <td><small>${u.email || '—'}</small></td>
        <td>${roleBadge}</td>
        <td>${u.disabled ? '<span class="badge badge-danger">🔒 Đã khóa</span>' : '<span class="badge badge-success">✅ Hoạt động</span>'}</td>
        <td class="actions">
          ${!isSelf ? `
            <select class="pass-fail-select" title="Đổi vai trò" onchange="changeUserRole('${u.uid}', this.value)">
              <option value="student" ${u.role === 'student' ? 'selected' : ''}>Học sinh</option>
              <option value="teacher" ${u.role === 'teacher' ? 'selected' : ''}>Giáo viên</option>
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
            </select>
            <button class="btn-secondary btn-sm" title="Đặt lại mật khẩu" onclick="openResetPasswordModal('${u.uid}')"><i class="fas fa-key"></i></button>
            <button class="btn-secondary btn-sm" title="${u.disabled ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}" onclick="toggleAccountLock('${u.uid}', ${!u.disabled})">
              <i class="fas ${u.disabled ? 'fa-unlock' : 'fa-lock'}"></i>
            </button>
            <button class="btn-danger btn-sm" title="Xóa tài khoản" onclick="deleteAccount('${u.uid}')"><i class="fas fa-trash"></i></button>
          ` : '<span class="text-muted">Tài khoản hiện tại</span>'}
        </td>
      </tr>
    `;
  }).join('');
}

async function changeUserRole(uid, role) {
  try {
    const res = await apiCall(`/api/admin/users/${uid}/role`, 'PUT', { role });
    if (res.success) {
      allUsers[uid] = { ...allUsers[uid], role };
      showToast('Đã cập nhật vai trò tài khoản!', 'success');
      filterAccountsTable();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
      filterAccountsTable();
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
  if (!confirm(`Bạn có chắc muốn ${actionLabel} tài khoản "${allUsers[uid]?.fullName || allUsers[uid]?.email}"?`)) return;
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
  if (!confirm(`Xóa vĩnh viễn tài khoản "${u.fullName || u.email}"? Thao tác này không thể hoàn tác!`)) return;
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
