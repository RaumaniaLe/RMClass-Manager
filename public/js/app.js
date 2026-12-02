// app.js — Điều hướng, trạng thái toàn cục, toast, utils

let allClasses = {};
let allUsers = {};
let allSubjects = {};
let selectedClassId = null;

const CLASS_ROLES = {
  '': 'Thành viên',
  'lop_truong': '⭐ Lớp trưởng',
  'lop_pho_hoc_tap': '📘 Lớp phó học tập',
  'lop_pho_ky_luat': '🛡️ Lớp phó kỷ luật',
  'lop_pho_lao_dong': '🧹 Lớp phó lao động',
  'bi_thu': '🎖️ Bí thư',
  'to_truong': '🚩 Tổ trưởng'
};

function isAdmin() {
  return currentUser?.role === 'admin';
}

function isStaff() {
  return currentUser?.role === 'admin' || currentUser?.role === 'teacher';
}

function getClassRoleLabel(roleKey) {
  return CLASS_ROLES[roleKey] || roleKey || '';
}

function getClassRoleBadge(roleKey) {
  if (!roleKey) return '';
  return `<span class="class-role-badge">${getClassRoleLabel(roleKey)}</span>`;
}

function renderAvatarHtml(user, defaultEmoji = '🎓') {
  const av = user?.avatar || '';
  if (av.startsWith('http://') || av.startsWith('https://') || av.startsWith('data:image/')) {
    return `<img src="${av}" alt="avatar" class="avatar-img"/>`;
  }
  if (av) return av;
  if (user?.role === 'admin') return '👑';
  if (user?.role === 'teacher') return '👩‍🏫';
  return defaultEmoji;
}

// ===== KHỞI ĐỘNG =====
window.addEventListener('load', async () => {
  // Chờ Firebase init
  await new Promise(r => setTimeout(r, 1200));
  
  const user = await checkSession();
  
  // Ẩn loading
  const ls = document.getElementById('loading-screen');
  ls.style.opacity = '0';
  setTimeout(() => ls.style.display = 'none', 500);
  document.getElementById('app').style.display = 'block';

  if (user) {
    await onUserLoggedIn(user);
  } else {
    navigateTo('auth');
  }

  // Nút đăng xuất
  document.getElementById('btn-logout').addEventListener('click', handleLogout);
  
  // Nav links
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(link.dataset.page);
    });
  });
});

// ===== SAU KHI ĐĂNG NHẬP =====
async function onUserLoggedIn(user) {
  currentUser = user;
  updateNavbar(user);
  await loadGlobalData();
  navigateTo('home');
  renderHome();
  showToast(`Chào mừng, ${user.fullName || user.email}! 👋`, 'success');
}

// ===== LOAD DỮ LIỆU TOÀN CỤC =====
async function loadGlobalData() {
  try {
    const userEndpoint = isStaff() ? '/api/admin/users' : '/api/user/directory';
    const [classRes, userRes, subRes] = await Promise.all([
      fetch('/api/class'),
      fetch(userEndpoint),
      fetch('/api/admin/subjects')
    ]);
    if (classRes.ok) { const d = await classRes.json(); allClasses = d.classes || {}; }
    if (userRes.ok) { const d = await userRes.json(); allUsers = d.users || {}; }
    if (subRes.ok) { const d = await subRes.json(); allSubjects = d.subjects || {}; }
  } catch (err) { console.error('loadGlobalData error:', err); }
}

// ===== NAVBAR =====
function updateNavbar(user) {
  const nameEl = document.getElementById('user-name-nav');
  const avatarEl = document.getElementById('user-avatar');
  const logoutBtn = document.getElementById('btn-logout');
  const settingsBtn = document.getElementById('btn-settings');
  const adminLinks = document.querySelectorAll('.admin-only');
  const staffLinks = document.querySelectorAll('.staff-only');

  if (user) {
    nameEl.textContent = user.fullName || user.email;
    avatarEl.innerHTML = renderAvatarHtml(user, '🎓');
    logoutBtn.style.display = 'flex';
    if (settingsBtn) settingsBtn.style.display = 'flex';
    adminLinks.forEach(el => el.style.display = user.role === 'admin' ? 'flex' : 'none');
    staffLinks.forEach(el => el.style.display = (user.role === 'admin' || user.role === 'teacher') ? 'flex' : 'none');
  } else {
    nameEl.textContent = 'Chưa đăng nhập';
    avatarEl.innerHTML = '👤';
    logoutBtn.style.display = 'none';
    if (settingsBtn) settingsBtn.style.display = 'none';
    adminLinks.forEach(el => el.style.display = 'none');
    staffLinks.forEach(el => el.style.display = 'none');
  }
}

// ===== ĐIỀU HƯỚNG =====
function navigateTo(pageName) {
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.classList.add('hidden');
  });
  document.querySelectorAll('.nav-link[data-page]').forEach(l => l.classList.remove('active'));
  
  const page = document.getElementById(`page-${pageName}`);
  if (page) {
    page.classList.remove('hidden');
    page.classList.add('active');
  }
  const navLink = document.querySelector(`.nav-link[data-page="${pageName}"]`);
  if (navLink) navLink.classList.add('active');

  // Tải nội dung theo trang
  if (pageName === 'home') renderHome();
  if (pageName === 'grades') initGradesPage();
  if (pageName === 'conduct') initConductPage();
  if (pageName === 'seating') initSeatingPage();
  if (pageName === 'admin') initAdminPage();
}

// ===== HOME =====
function renderHome() {
  if (!currentUser) return;
  
  document.getElementById('welcome-greeting').textContent = `Chào mừng, ${currentUser.fullName || currentUser.email}! 👋`;
  document.getElementById('welcome-sub').textContent = 
    currentUser.role === 'admin' 
      ? 'Bạn đang đăng nhập với quyền Quản trị viên 👑'
      : currentUser.role === 'teacher'
        ? 'Bạn đang đăng nhập với quyền Giáo viên 👩‍🏫'
        : 'Đây là trang quản lý điểm học tập của lớp 📚';

  // Stats
  const classCount = Object.keys(allClasses).length;
  const studentCount = Object.values(allUsers).filter(u => u.role === 'student').length;
  const subjectCount = Object.keys(allSubjects).length;
  
  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card"><div class="stat-icon">🏫</div><div class="stat-info"><div class="stat-num">${classCount}</div><div class="stat-label">Lớp học</div></div></div>
    <div class="stat-card"><div class="stat-icon">🎓</div><div class="stat-info"><div class="stat-num">${studentCount}</div><div class="stat-label">Học sinh</div></div></div>
    <div class="stat-card"><div class="stat-icon">📚</div><div class="stat-info"><div class="stat-num">${subjectCount}</div><div class="stat-label">Môn học</div></div></div>
    <div class="stat-card"><div class="stat-icon">📝</div><div class="stat-info"><div class="stat-num">2</div><div class="stat-label">Học kỳ</div></div></div>
  `;

  // Class cards
  const container = document.getElementById('class-cards');
  if (classCount === 0) {
    container.innerHTML = `<div class="empty-state"><span>🏫</span><p>${currentUser.role === 'admin' ? 'Chưa có lớp. Vào Quản lý để tạo lớp mới!' : 'Chưa có lớp nào.'}</p></div>`;
  } else {
    container.innerHTML = Object.values(allClasses).map(cls => {
      const studentCount = Object.keys(cls.students || {}).length;
      return `
        <div class="class-card" onclick="navigateTo('grades'); setTimeout(()=>{ document.getElementById('grades-class-select').value='${cls.id}'; loadGradesForClass(); }, 200)">
          <div class="class-card-name">🏫 ${cls.name}</div>
          <div class="class-card-info"><i class="fas fa-users"></i> ${studentCount} học sinh</div>
          <div class="class-card-info" style="margin-top:4px"><i class="fas fa-book"></i> ${subjectCount} môn học</div>
          <div class="class-card-year"><i class="fas fa-calendar"></i> Năm học ${cls.year || ''}–${(cls.year||0)+1}</div>
        </div>
      `;
    }).join('');
  }

  // Render bảng xếp hạng & vinh danh theo tuần
  renderWeeklyHonorBoard();
}

// ===== XẾP HẠNG & VINH DANH THEO TUẦN =====
async function renderWeeklyHonorBoard() {
  const board = document.getElementById('weekly-honor-board');
  if (!board || !currentUser) return;

  board.innerHTML = `
    <div class="honor-card">
      <div class="honor-header">
        <h3>🏆 Bảng Xếp Hạng & Vinh Danh Tuần</h3>
        <span class="text-muted">Đang tải...</span>
      </div>
    </div>
  `;

  try {
    const res = await apiCall('/api/grades/ranking/weekly');
    if (!res.success) {
      board.innerHTML = '';
      return;
    }

    const { weekInfo, rankings } = res;
    const medals = ['🥇', '🥈', '🥉'];

    if (!rankings || rankings.length === 0) {
      board.innerHTML = `
        <div class="honor-card">
          <div class="honor-header">
            <h3>🏆 Bảng Xếp Hạng & Vinh Danh Tuần</h3>
            <span class="badge badge-primary">📅 ${weekInfo.label}</span>
          </div>
          <p class="text-muted">Chưa có con điểm nào được nhập trong tuần này. Hãy nhập điểm để lên bảng vinh danh!</p>
        </div>
      `;
      return;
    }

    const top3 = rankings.slice(0, 3);
    const rest = rankings.slice(3, 15);

    board.innerHTML = `
      <div class="honor-card">
        <div class="honor-header">
          <h3>🏆 Bảng Xếp Hạng & Vinh Danh Tuần</h3>
          <span class="badge badge-primary">📅 ${weekInfo.label} (Tính trên mỗi con điểm nhập trong tuần)</span>
        </div>
        <div class="honor-podium">
          ${top3.map((r, idx) => {
            const u = allUsers[r.uid] || {};
            const clsName = allClasses[r.classId]?.name || '';
            return `
              <div class="podium-item rank-${idx + 1}">
                <div class="podium-medal">${medals[idx]}</div>
                <div class="podium-avatar">${renderAvatarHtml(u, '🎓')}</div>
                <div class="podium-info">
                  <div class="podium-name">${u.fullName || r.uid}</div>
                  <div class="podium-sub">${clsName ? `Lớp ${clsName} • ` : ''}${r.count} con điểm</div>
                </div>
                <div class="podium-score">${r.avgScore.toFixed(1)}</div>
              </div>
            `;
          }).join('')}
        </div>
        ${rest.length > 0 ? `
          <div style="overflow-x:auto">
            <table class="data-table">
              <thead><tr><th>Hạng</th><th>Học sinh</th><th>Lớp</th><th>Số con điểm</th><th>TB Tuần</th></tr></thead>
              <tbody>
                ${rest.map((r, idx) => {
                  const u = allUsers[r.uid] || {};
                  const clsName = allClasses[r.classId]?.name || '—';
                  return `
                    <tr>
                      <td><strong>#${idx + 4}</strong></td>
                      <td>
                        <div style="display:flex;align-items:center;gap:8px">
                          <span style="width:28px;height:28px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(u, '🎓')}</span>
                          <span><strong>${u.fullName || r.uid}</strong> ${getClassRoleBadge(u.classRole)}</span>
                        </div>
                      </td>
                      <td>${clsName}</td>
                      <td>${r.count} điểm</td>
                      <td><strong style="${getScoreColor(r.avgScore)}">${r.avgScore.toFixed(2)}</strong></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}
      </div>
    `;
  } catch (err) {
    console.error('renderWeeklyHonorBoard error:', err);
  }
}

// ===== CÀI ĐẶT TÀI KHOẢN (CUSTOMIZE) =====
const PRESET_AVATARS = ['🎓', '🦊', '🐼', '🐱', '🦁', '🐸', '🐰', '🦉', '🚀', '🌟', '🎨', '📚', '⚽', '🎵', '👑', '👩‍🏫'];
let selectedSettingsAvatar = '';

async function openAccountSettings() {
  if (!currentUser) return;
  const profile = allUsers[currentUser.uid] || currentUser;
  selectedSettingsAvatar = profile.avatar || '';

  openModal(`
    <div class="modal-title"><i class="fas fa-user-cog"></i> Cài đặt & Tùy chỉnh tài khoản</div>
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;padding:12px;background:#F8FBFF;border-radius:10px">
      <div id="settings-avatar-preview" style="width:60px;height:60px;border-radius:50%;background:#E3F2FD;display:flex;align-items:center;justify-content:center;font-size:30px;overflow:hidden;border:2px solid var(--primary)">
        ${renderAvatarHtml(profile, '🎓')}
      </div>
      <div>
        <div style="font-weight:700;font-size:16px">${profile.fullName || currentUser.email}</div>
        <div class="text-muted">${currentUser.email} &nbsp;|&nbsp; ${currentUser.role === 'admin' ? '👑 Admin' : currentUser.role === 'teacher' ? '👩‍🏫 Giáo viên' : '🎓 Học sinh'}</div>
      </div>
    </div>

    <div class="form-group">
      <label>Họ và tên hiển thị</label>
      <input type="text" id="settings-fullname" class="form-input" value="${profile.fullName || ''}" placeholder="Nhập họ tên..."/>
    </div>

    <div class="form-group">
      <label>Khẩu hiệu / Giới thiệu ngắn</label>
      <input type="text" id="settings-bio" class="form-input" value="${profile.bio || ''}" placeholder="VD: Cố gắng học tốt mỗi ngày!"/>
    </div>

    <div class="form-group">
      <label>Chọn Avatar có sẵn</label>
      <div class="avatar-picker-grid">
        ${PRESET_AVATARS.map(em => `
          <button type="button" class="avatar-option ${selectedSettingsAvatar === em ? 'selected' : ''}" onclick="selectPresetAvatar('${em}', this)">${em}</button>
        `).join('')}
      </div>
    </div>

    <div class="form-group">
      <label>Hoặc tải ảnh lên từ máy / dán link ảnh</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <input type="file" id="settings-avatar-file" accept="image/*" style="display:none" onchange="handleAvatarFileUpload(this)"/>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('settings-avatar-file').click()">
          <i class="fas fa-upload"></i> Chọn ảnh từ máy
        </button>
        <input type="text" id="settings-avatar-url" class="form-input" style="flex:1;min-width:180px" value="${selectedSettingsAvatar.startsWith('http') ? selectedSettingsAvatar : ''}" placeholder="Hoặc dán URL ảnh (https://...)" oninput="previewAvatarUrl(this.value)"/>
      </div>
    </div>

    <div class="form-actions">
      <button class="btn-primary" onclick="saveAccountSettings()"><i class="fas fa-save"></i> Lưu thay đổi</button>
      <button class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

function selectPresetAvatar(emoji, btnEl) {
  selectedSettingsAvatar = emoji;
  document.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
  if (btnEl) btnEl.classList.add('selected');
  document.getElementById('settings-avatar-url').value = '';
  document.getElementById('settings-avatar-preview').innerHTML = emoji;
}

function previewAvatarUrl(url) {
  const val = url.trim();
  if (val) {
    selectedSettingsAvatar = val;
    document.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
    document.getElementById('settings-avatar-preview').innerHTML = `<img src="${val}" alt="avatar" class="avatar-img"/>`;
  }
}

function handleAvatarFileUpload(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 128;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minDim = Math.min(img.width, img.height);
      const sx = (img.width - minDim) / 2;
      const sy = (img.height - minDim) / 2;
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      selectedSettingsAvatar = dataUrl;
      document.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
      document.getElementById('settings-avatar-preview').innerHTML = `<img src="${dataUrl}" alt="avatar" class="avatar-img"/>`;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function saveAccountSettings() {
  const fullName = document.getElementById('settings-fullname').value.trim();
  const bio = document.getElementById('settings-bio').value.trim();
  if (!fullName) {
    showToast('Họ và tên không được để trống!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/user/profile', 'PUT', {
      fullName,
      bio,
      avatar: selectedSettingsAvatar
    });
    if (res.success) {
      currentUser = { ...currentUser, fullName, bio, avatar: selectedSettingsAvatar };
      if (allUsers[currentUser.uid]) {
        allUsers[currentUser.uid] = { ...allUsers[currentUser.uid], fullName, bio, avatar: selectedSettingsAvatar };
      }
      updateNavbar(currentUser);
      renderHome();
      closeModal();
      showToast('Đã lưu cài đặt tài khoản! ✨', 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== ĐIỀU KHOẢN NGƯỜI DÙNG & GIỚI THIỆU =====
function openTermsModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-file-contract"></i> Điều Khoản Người Dùng &amp; Chính Sách Sử Dụng</div>
    <div style="font-size:13px;line-height:1.65;color:var(--text);max-height:58vh;overflow-y:auto;padding-right:6px">
      <p style="margin-bottom:10px">Chào mừng bạn đến với <strong>RMClass Manager</strong> (<em>Raumania Class Manager</em>). Khi đăng ký và sử dụng hệ thống, bạn đồng ý tuân thủ các quy định sau:</p>
      <ol style="padding-left:18px;display:flex;flex-direction:column;gap:8px">
        <li><strong>Tính trung thực của dữ liệu:</strong> Học sinh chỉ nhập điểm đúng với kết quả thực tế của bản thân. Sau khi điểm đã được lưu, hệ thống khóa chỉnh sửa để đảm bảo minh bạch; chỉ Admin/Giáo viên mới có quyền điều chỉnh khi có sai sót.</li>
        <li><strong>Bảo mật thông tin cá nhân:</strong> Không chia sẻ mật khẩu tài khoản cho người khác. Hệ thống bảo vệ điểm số riêng tư của từng học sinh và không công khai email cá nhân ra ngoài phạm vi quản trị.</li>
        <li><strong>Quy định Ban cán sự &amp; Nề nếp:</strong> Tổ trưởng, Lớp trưởng, Lớp phó khi chấm điểm trật tự (Sổ theo dõi) phải công tâm, rõ ràng lý do, không lạm dụng quyền hạn.</li>
        <li><strong>Ứng xử văn minh:</strong> Không đặt biệt danh, khẩu hiệu hoặc tải ảnh đại diện phản cảm, vi phạm nội quy học đường.</li>
        <li><strong>Quyền quản trị:</strong> Admin có quyền tạm khóa, đặt lại mật khẩu, điều chỉnh vai trò hoặc xóa tài khoản nếu phát hiện vi phạm điều khoản sử dụng.</li>
      </ol>
      <p style="margin-top:12px;color:var(--text-secondary)"><em>Cập nhật bởi tác giả: <strong>Raumania Le^</strong></em></p>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal()"><i class="fas fa-check"></i> Đã hiểu</button>
    </div>
  `);
}

function openAboutPreviewModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-graduation-cap"></i> Giới thiệu RMClass Manager</div>
    <div style="font-size:14px;line-height:1.6;color:var(--text)">
      <p style="margin-bottom:10px"><strong>RMClass Manager</strong> (<em>Raumania Class Manager</em>) là hệ thống quản lý lớp học toàn diện theo thời gian thực dành cho học sinh, ban cán sự, giáo viên và quản trị viên.</p>
      <ul style="padding-left:18px;margin-bottom:14px;font-size:13px;color:var(--text-secondary)">
        <li>Bảng điểm dọc 2 học kỳ, 2 ô dự phòng, điểm cộng, xuất Excel / Word &amp; In ấn</li>
        <li>Sơ đồ lớp 2 dãy tùy biến hàng/cột &amp; xem điểm trực tiếp</li>
        <li>Xếp hạng vinh danh điểm tuần &amp; Quản lý điểm trật tự Thứ 6 → Thứ 5</li>
        <li>Phân quyền Admin, Giáo viên, Ban cán sự &amp; Bảo mật thông tin cá nhân</li>
      </ul>
      <div style="background:#E3F2FD;padding:10px 14px;border-radius:8px;color:var(--primary-dark);font-weight:600">
        ✍️ Tác giả phát triển: Raumania Le^
      </div>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

// ===== MODAL =====
function openModal(htmlContent) {
  document.getElementById('modal-content').innerHTML = htmlContent;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal(e) {
  if (!e || e.target === document.getElementById('modal-overlay')) {
    document.getElementById('modal-overlay').classList.add('hidden');
  }
}

// ===== TOAST =====
function showToast(message, type = 'info', duration = 3500) {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(50px)'; setTimeout(() => toast.remove(), 300); }, duration);
}

// ===== UTILS =====
function formatScore(val) {
  if (val === null || val === undefined || val === '') return '—';
  return Number(val).toFixed(1);
}

function getScoreColor(score) {
  if (score === null || score === undefined || score === '') return '';
  const n = Number(score);
  if (n >= 8) return 'color:#2E7D32;font-weight:700';
  if (n >= 6.5) return 'color:#1565C0;font-weight:600';
  if (n >= 5) return 'color:#F57F17;font-weight:600';
  return 'color:#C62828;font-weight:700';
}

function apiCall(url, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  return fetch(url, opts).then(r => r.json());
}

// Real-time listener cho lớp học
function listenToClass(classId, callback) {
  if (!firebaseDb) return;
  const ref = firebaseDb.ref(`classes/${classId}`);
  ref.on('value', snap => callback(snap.val()));
  return () => ref.off('value');
}

// Real-time listener cho điểm
function listenToGrades(classId, uid, callback) {
  if (!firebaseDb) return;
  const ref = firebaseDb.ref(`grades/${classId}/${uid}`);
  ref.on('value', snap => callback(snap.val() || {}));
  return () => ref.off('value');
}
