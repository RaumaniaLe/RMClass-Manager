// app.js — Điều hướng, trạng thái toàn cục, toast, utils

let allClasses = {};
let allUsers = {};
let allSubjects = {};
let selectedClassId = null;

const CLASS_ROLES = {
  '': 'Thành viên',
  'lop_truong': 'Lớp trưởng',
  'lop_pho_hoc_tap': 'Lớp phó học tập',
  'lop_pho_ky_luat': 'Lớp phó kỷ luật',
  'lop_pho_lao_dong': 'Lớp phó lao động',
  'bi_thu': 'Bí thư',
  'to_truong': 'Tổ trưởng'
};

const CLASS_ROLE_ICONS = {
  lop_truong: 'star',
  lop_pho_hoc_tap: 'book',
  lop_pho_ky_luat: 'modder',
  lop_pho_lao_dong: 'sparkles',
  bi_thu: 'medal',
  to_truong: 'flag'
};

function isAdmin() {
  return currentUser?.role === 'admin';
}

function isModOrAdmin() {
  return currentUser?.role === 'admin' || currentUser?.role === 'modder';
}

function isStaff() {
  return ['admin', 'modder', 'teacher'].includes(currentUser?.role);
}

function getEffectiveClassRole(uid = currentUser?.uid) {
  if (!uid) return '';
  return (allUsers[uid]?.classRole || (currentUser?.uid === uid ? currentUser?.classRole : '') || '').toString().trim();
}

function isLopTruong(uid = currentUser?.uid) {
  const r = getEffectiveClassRole(uid);
  return r === 'lop_truong' || r.toLowerCase().includes('lớp trưởng');
}

function isToTruong(uid = currentUser?.uid) {
  const r = getEffectiveClassRole(uid);
  return r === 'to_truong' || r.toLowerCase().includes('tổ trưởng');
}

function isLopTruongOrAbove() {
  return isStaff() || isLopTruong();
}

function getClassRoleLabel(roleKey) {
  return CLASS_ROLES[roleKey] || roleKey || '';
}

function getClassRoleBadge(roleKey) {
  if (!roleKey) return '';
  const iconName = CLASS_ROLE_ICONS[roleKey] || 'star';
  return `<span class="class-role-badge">${rmIcon(iconName, 11, 'rm-role-ico')} ${escapeHtml(getClassRoleLabel(roleKey))}</span>`;
}

function renderAvatarHtml(user, defaultIcon = 'student') {
  const av = user?.avatar || '';
  if (av.startsWith('http://') || av.startsWith('https://') || av.startsWith('data:image/')) {
    return `<img src="${av}" alt="avatar" class="avatar-img"/>`;
  }
  if (av.startsWith('rm:')) {
    const parts = av.split(':');
    return `<span class="rm-avatar-ico tone-${parts[2] || 'blue'}">${rmIcon(parts[1] || 'student', 18)}</span>`;
  }
  const legacyMap = { '\u{1F393}': 'student', '\u{1F31F}': 'star', '\u{1F464}': 'user', '\u{1F451}': 'crown', '\u{1F6E1}\uFE0F': 'modder', '\u{1F469}\u200D\u{1F3EB}': 'teacher' };
  if (av) return legacyMap[av] ? rmIcon(legacyMap[av], 18) : escapeHtml(av);
  if (user?.role === 'admin') return rmIcon('crown', 18);
  if (user?.role === 'modder') return rmIcon('modder', 18);
  if (user?.role === 'teacher') return rmIcon('teacher', 18);
  return rmIcon(legacyMap[defaultIcon] || defaultIcon || 'student', 18);
}

// ===== KHỞI ĐỘNG & PWA APP SHELL (Release 1.4.0 - App Update) =====
let deferredInstallPrompt = null;

function isRunningAsApp() {
  if (window.rmclassDesktop?.isDesktopApp) return true;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isInAppBrowser() {
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Messenger|Zalo|Instagram|Line\/|MicroMessenger|; wv\)/i.test(ua);
}

function updateInstallAppButton() {
  const btn = document.getElementById('btn-install-pwa');
  if (!btn) return;
  // Luôn hiển thị nút Cài App trên web (kể cả In-App Browser Messenger/Zalo), chỉ ẩn khi đã chạy trong App
  btn.style.display = isRunningAsApp() ? 'none' : 'flex';
}

function copyAppInstallUrl() {
  const url = window.location.origin;
  navigator.clipboard?.writeText(url).then(() => {
    showToast(`Đã sao chép link web: ${url}`, 'success');
  }).catch(() => {
    showToast(`Link web: ${url}`, 'info');
  });
}

async function triggerInstallApp() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updateInstallAppButton();
    if (outcome === 'accepted') {
      showToast('Đã cài đặt RMClass thành Ứng dụng trên thiết bị!', 'success');
    }
    return;
  }
  openInstallGuideModal();
}

function openInstallGuideModal() {
  const isDesktop = Boolean(window.rmclassDesktop?.isDesktopApp);
  const canOneClick = Boolean(deferredInstallPrompt);
  const inApp = isInAppBrowser();
  openModal(`
    <div class="modal-title"><img src="/icons/icon-192.png" alt="RMClass" class="rm-logo-img rm-logo-sm"/> Cài RMClass Thành Ứng Dụng (Kiểu Discord)</div>
    ${isDesktop ? `<div class="success-msg">${rmIcon('check', 16)} Bạn đang chạy trên ứng dụng <strong>RMClass Desktop App</strong>!</div>` : ''}
    ${inApp ? `
      <div class="error-msg" style="background:#FFF8E1;border-color:#FFB300;color:#BF360C;flex-direction:column;align-items:flex-start;margin-bottom:12px">
        <strong>${rmIcon('warning', 15)} Bạn đang mở trong trình duyệt nội bộ (Messenger / Zalo / Facebook)</strong>
        <span>Trình duyệt nội bộ chặn nút cài App trực tiếp. Hãy bấm nút <strong>⋮</strong> (góc trên phải) → chọn <strong>"Mở bằng Chrome / Trình duyệt"</strong> (hoặc Safari trên iPhone), rồi bấm lại nút <strong>Cài App</strong>!</span>
        <button type="button" class="btn-primary btn-sm" style="margin-top:6px" onclick="copyAppInstallUrl()"><i class="fas fa-copy"></i> Sao chép link web để mở bằng Chrome/Safari</button>
      </div>
    ` : ''}
    <div style="display:flex;flex-direction:column;gap:12px;font-size:13px;line-height:1.55">
      <div style="background:var(--card-surface);border:1.5px solid #BBDEFB;border-radius:10px;padding:12px 14px">
        <strong style="color:var(--primary-dark);font-size:14px">${rmIcon('install', 15)} Cách 1: Cài App Trực Tiếp Từ Trình Duyệt (PWA — PC &amp; Điện thoại)</strong>
        <p class="text-muted" style="margin:6px 0 8px">Giữ nguyên 100% web, tự động cập nhật, không mất dung lượng store và có icon riêng trên màn hình chính.</p>
        ${canOneClick ? `
          <button type="button" class="btn-primary btn-sm" onclick="closeModal(); triggerInstallApp()"><i class="fas fa-download"></i> Bấm Cài App Ngay (1 chạm)</button>
        ` : `
          <ul style="padding-left:18px;margin:0">
            <li><strong>Android / PC (Chrome / Edge):</strong> Mở bằng Chrome/Edge → Bấm biểu tượng <strong>Cài đặt</strong> trên thanh địa chỉ hoặc menu ⋮ → <em>Cài đặt ứng dụng / Thêm vào màn hình chính</em>.</li>
            <li><strong>iPhone / iPad (Safari):</strong> Mở bằng Safari → Bấm nút <strong>Chia sẻ</strong> → chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.</li>
          </ul>
          <button type="button" class="btn-secondary btn-sm" style="margin-top:8px" onclick="copyAppInstallUrl()"><i class="fas fa-link"></i> Sao chép URL Web (${escapeHtml(window.location.origin)})</button>
        `}
      </div>
      <div style="background:linear-gradient(155deg,#FFFDF5,#FFF4D4);border:1.5px solid #FFE082;border-radius:10px;padding:12px 14px">
        <strong style="color:#BF360C;font-size:14px">${rmIcon('laptop', 15)} Cách 2: Bản Desktop App Độc Lập (Electron kiểu Discord)</strong>
        <p class="text-muted" style="margin:6px 0 0">Mã nguồn vỏ Desktop nằm trong thư mục <code>desktop-app/</code> (hỗ trợ System Tray thu nhỏ khay hệ thống, lưu file Excel/Word mượt mà và tự động cập nhật giao diện theo server web).</p>
      </div>
    </div>
    <div class="form-actions">
      <button type="button" class="btn-primary" onclick="closeModal()">Đã hiểu</button>
    </div>
  `);
}

if ('serviceWorker' in navigator && !window.rmclassDesktop?.isDesktopApp) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  updateInstallAppButton();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  updateInstallAppButton();
  showToast('Cài ứng dụng RMClass thành công!', 'success');
});

window.addEventListener('offline', () => {
  showToast('Mất kết nối mạng! Vui lòng kiểm tra Wi-Fi/4G.', 'warning', 5000);
});

window.addEventListener('online', () => {
  showToast('Đã khôi phục kết nối mạng!', 'success');
});

// ===== QUẢN LÝ CÔNG TẮC HỆ THỐNG REAL-TIME & TRANG THÔNG BÁO BẢO TRÌ / KHÓA (1.4.4) =====
let systemSettings = {
  allowStudentGradeInput: true,
  lockChat: false,
  lockForum: false,
  lockPrivilegedRegister: false,
  maintenanceMode: false
};
let settingsRealtimeBound = false;

function renderLockedModuleHtml(iconName, title, desc, btnLabel = 'Quay về Trang chủ', btnOnclick = "navigateTo('home')") {
  return `
    <div class="module-locked-screen">
      ${rmIconBadge(iconName || 'lock', 'amber', 30)}
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(desc)}</p>
      ${btnLabel ? `<button type="button" class="btn-primary" onclick="${btnOnclick}">${rmIcon('home', 15)} ${escapeHtml(btnLabel)}</button>` : ''}
    </div>
  `;
}

async function loadPublicSystemSettings() {
  try {
    const r = await fetch('/api/public/settings');
    if (r.ok) {
      const d = await r.json();
      if (d.success && d.settings) {
        systemSettings = { ...systemSettings, ...d.settings };
      }
    }
  } catch {}
  applySystemSettingsUI();
  bindSystemSettingsRealtime();
}

function bindSystemSettingsRealtime() {
  if (settingsRealtimeBound || !firebaseDb) return;
  settingsRealtimeBound = true;
  firebaseDb.ref('settings').on('value', (snap) => {
    const raw = snap.val() || {};
    const prev = { ...systemSettings };
    systemSettings = {
      allowStudentGradeInput: raw.allowStudentGradeInput !== false,
      lockChat: raw.lockChat === true,
      lockForum: raw.lockForum === true,
      lockPrivilegedRegister: raw.lockPrivilegedRegister === true,
      maintenanceMode: raw.maintenanceMode === true
    };
    applySystemSettingsUI();
    if (prev.lockChat !== systemSettings.lockChat && currentPageName === 'chat' && typeof loadClassChat === 'function') {
      loadClassChat();
    }
    if (prev.lockForum !== systemSettings.lockForum && currentPageName === 'forum' && typeof renderForumPosts === 'function') {
      renderForumPosts();
    }
    if (prev.allowStudentGradeInput !== systemSettings.allowStudentGradeInput && currentPageName === 'grades' && currentGradesUid && typeof loadStudentGrades === 'function') {
      loadStudentGrades();
    }
  });
}

function applySystemSettingsUI() {
  const maintOverlay = document.getElementById('maintenance-overlay');
  const appEl = document.getElementById('app');
  const adminBar = document.getElementById('admin-maintenance-bar');
  const maintUserActions = document.getElementById('maint-user-actions');
  const isAdm = currentUser?.role === 'admin';
  const maintOn = Boolean(systemSettings.maintenanceMode);

  if (maintOverlay && appEl) {
    if (maintOn && !isAdm) {
      maintOverlay.classList.remove('hidden');
      appEl.style.display = 'none';
      if (typeof hydrateRmIcons === 'function') hydrateRmIcons(maintOverlay);
      if (maintUserActions) {
        maintUserActions.innerHTML = currentUser
          ? `<button type="button" class="btn-secondary btn-sm" onclick="handleLogout()"><i class="fas fa-sign-out-alt"></i> Đăng xuất tài khoản (${escapeHtml(currentUser.email || '')})</button>`
          : '';
      }
    } else {
      maintOverlay.classList.add('hidden');
      appEl.style.display = 'block';
    }
  }

  if (adminBar) {
    if (maintOn && isAdm) {
      adminBar.classList.remove('hidden');
      if (typeof hydrateRmIcons === 'function') hydrateRmIcons(adminBar);
    } else {
      adminBar.classList.add('hidden');
    }
  }

  const updatePrivilegedGate = (noticeId, fieldsId, roleLabel) => {
    const noticeEl = document.getElementById(noticeId);
    const fieldsEl = document.getElementById(fieldsId);
    if (!noticeEl || !fieldsEl) return;
    if (systemSettings.lockPrivilegedRegister) {
      fieldsEl.style.display = 'none';
      noticeEl.innerHTML = renderLockedModuleHtml(
        'lock',
        `Cổng Tạo Tài Khoản ${roleLabel} Đang Tạm Đóng`,
        'Quản trị viên hiện đã khóa cổng đăng ký tài khoản đặc quyền để bảo mật hệ thống. Nếu cần cấp tài khoản, vui lòng liên hệ trực tiếp Quản trị viên!',
        'Quay về Đăng nhập',
        "openQuickAuthTab('login')"
      );
    } else {
      fieldsEl.style.display = '';
      noticeEl.innerHTML = '';
    }
  };
  updatePrivilegedGate('teacher-register-notice', 'teacher-register-fields', 'Giáo Viên');
  updatePrivilegedGate('admin-register-notice', 'admin-register-fields', 'Admin');
}

async function retryFromMaintenance() {
  await loadPublicSystemSettings();
  if (systemSettings.maintenanceMode && currentUser?.role !== 'admin') {
    showToast('Hệ thống vẫn đang bảo trì. Vui lòng thử lại sau!', 'warning');
  } else {
    showToast('Hệ thống đã hoạt động trở lại!', 'success');
    const user = await checkSession();
    if (user) await onUserLoggedIn(user);
    else updateNavbar(null);
  }
}

function openAdminMaintenanceLoginModal() {
  openModal(`
    <div class="modal-title">${rmRoleIcon('admin', 18)} Đăng Nhập Quản Trị Viên (Chế Độ Bảo Trì)</div>
    <p class="text-muted" style="margin-bottom:12px">Chỉ tài khoản có vai trò <strong>Admin</strong> mới được phép đăng nhập để quản trị hoặc tắt chế độ bảo trì.</p>
    <div class="form-group">
      <label>Email Admin</label>
      <input type="email" id="maint-admin-email" class="form-input" placeholder="admin@example.com"/>
    </div>
    <div class="form-group">
      <label>Mật khẩu</label>
      <input type="password" id="maint-admin-pass" class="form-input" placeholder="Nhập mật khẩu..." onkeydown="if(event.key==='Enter') submitMaintenanceAdminLogin()"/>
    </div>
    <div id="maint-login-err" class="error-msg" style="display:none"></div>
    <div class="form-actions">
      <button type="button" class="btn-primary" onclick="submitMaintenanceAdminLogin()"><i class="fas fa-sign-in-alt"></i> Đăng nhập Admin</button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitMaintenanceAdminLogin() {
  const email = document.getElementById('maint-admin-email')?.value.trim() || '';
  const password = document.getElementById('maint-admin-pass')?.value || '';
  const errEl = document.getElementById('maint-login-err');
  if (errEl) errEl.style.display = 'none';
  if (!email || !password) {
    if (errEl) { errEl.textContent = 'Vui lòng nhập Email và Mật khẩu Admin!'; errEl.style.display = 'flex'; }
    return;
  }
  try {
    if (!firebaseAuth && typeof initFirebaseClient === 'function') {
      await initFirebaseClient();
    }
    if (!firebaseAuth) throw new Error('Firebase chưa sẵn sàng, vui lòng thử lại!');
    const cred = await firebaseAuth.signInWithEmailAndPassword(email, password);
    const idToken = await cred.user.getIdToken();
    const res = await fetch('/api/auth/verify-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, rememberMe: true })
    });
    const data = await res.json();
    if (data.success && data.user?.role === 'admin') {
      closeModal();
      await onUserLoggedIn(data.user);
      applySystemSettingsUI();
      showToast('Đã đăng nhập Admin thành công!', 'success');
    } else {
      if (firebaseAuth) firebaseAuth.signOut().catch(() => {});
      if (errEl) { errEl.textContent = data.message || 'Chỉ tài khoản Admin mới được truy cập khi bảo trì!'; errEl.style.display = 'flex'; }
    }
  } catch (err) {
    let msg = err.message || 'Đăng nhập thất bại!';
    if (err.code === 'auth/user-not-found') msg = 'Email Admin không tồn tại!';
    if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') msg = 'Email hoặc mật khẩu Admin không đúng!';
    if (err.code === 'auth/invalid-email') msg = 'Email không hợp lệ!';
    if (err.code === 'auth/too-many-requests') msg = 'Thử sai quá nhiều lần, vui lòng đợi lát!';
    if (errEl) { errEl.textContent = msg; errEl.style.display = 'flex'; }
  }
}

async function quickDisableMaintenance() {
  const res = await apiCall('/api/admin/settings', 'PUT', { maintenanceMode: false });
  if (res.success) {
    systemSettings.maintenanceMode = false;
    applySystemSettingsUI();
    showToast('Đã tắt Chế độ Bảo trì! Web đã mở lại cho toàn bộ người dùng.', 'success');
    if (typeof renderAdminTools === 'function' && currentPageName === 'admin' && currentAdminTab === 'admin-tools') {
      renderAdminTools();
    }
  } else {
    showToast('Lỗi: ' + (res.message || ''), 'error');
  }
}

window.addEventListener('load', async () => {
  updateInstallAppButton();
  // Chờ Firebase init
  await new Promise(r => setTimeout(r, 1200));
  
  const [, user] = await Promise.all([loadPublicSystemSettings(), checkSession()]);
  
  // Ẩn loading
  const ls = document.getElementById('loading-screen');
  if (ls) {
    ls.style.opacity = '0';
    setTimeout(() => {
      ls.style.display = 'none';
      applySystemSettingsUI();
    }, 500);
  }

  const urlPage = new URLSearchParams(window.location.search).get('page');

  if (user) {
    await onUserLoggedIn(user);
    if (urlPage && VALID_PAGES.has(urlPage) && urlPage !== 'auth') {
      navigateTo(urlPage);
    }
  } else {
    updateNavbar(null);
    navigateTo(urlPage && PUBLIC_PAGES.has(urlPage) ? urlPage : 'auth');
  }

  applySystemSettingsUI();
  if (typeof renderOfflineModeBar === 'function') renderOfflineModeBar();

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
  if (window.RMClassOffline && !user._isOfflineSession) {
    window.RMClassOffline.saveUserSession(user);
  }
  cachedGradeReports = [];
  lastKnownPendingReportCount = null;
  await loadGlobalData();
  await loadPublicSystemSettings();
  updateNavbar(user);
  if (!user._isOfflineSession) {
    bindGlobalGradeReportPing();
    loadGradeReports({ initial: true });
  }
  navigateTo('home');
  renderHome();
  applySystemSettingsUI();
  if (typeof renderOfflineModeBar === 'function') renderOfflineModeBar();
  showToast(
    user._isOfflineSession
      ? `Chào mừng ${user.fullName || user.email} (Đang chạy chế độ Offline)`
      : `Chào mừng, ${user.fullName || user.email}!`,
    user._isOfflineSession ? 'info' : 'success'
  );
}

// ===== LOAD DỮ LIỆU TOÀN CỤC =====
async function loadGlobalData() {
  try {
    const userEndpoint = isStaff() ? '/api/admin/users' : '/api/user/directory';
    const [dClass, dUser, dSub] = await Promise.all([
      apiCall('/api/class'),
      apiCall(userEndpoint),
      apiCall('/api/admin/subjects')
    ]);
    if (dClass?.classes) allClasses = dClass.classes;
    if (dUser?.users) allUsers = dUser.users;
    if (dSub?.subjects) allSubjects = dSub.subjects;
  } catch (err) { console.error('loadGlobalData error:', err); }
}

// ===== NAVBAR & MOBILE APP NAVIGATION (1.3.0) =====
function openQuickAuthTab(tabName = 'login') {
  navigateTo('auth');
  const tabBtn = document.querySelector(`.auth-tab[data-tab="${tabName}"]`);
  if (tabBtn) tabBtn.click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateNavbar(user) {
  const nameEl = document.getElementById('user-name-nav');
  const avatarEl = document.getElementById('user-avatar');
  const guestBox = document.getElementById('guest-auth-actions');
  const logoutBtn = document.getElementById('btn-logout');
  const settingsBtn = document.getElementById('btn-settings');
  const bellBtn = document.getElementById('btn-grade-reports-alert');
  const bellCount = document.getElementById('report-bell-count');
  const adminLinks = document.querySelectorAll('.admin-only');
  const modOrAdminLinks = document.querySelectorAll('.mod-or-admin-only');
  const staffLinks = document.querySelectorAll('.staff-only');
  const authReqLinks = document.querySelectorAll('.auth-required-nav');

  if (user) {
    const nick = user.nickname || allUsers[user.uid]?.nickname || '';
    nameEl.textContent = (user.fullName || user.email) + (nick ? ` (${nick})` : '');
    nameEl.style.display = 'inline-block';
    avatarEl.innerHTML = renderAvatarHtml(user, 'student');
    avatarEl.style.display = 'flex';
    if (guestBox) guestBox.style.display = 'none';
    logoutBtn.style.display = 'flex';
    if (settingsBtn) settingsBtn.style.display = 'flex';
    if (bellBtn) {
      bellBtn.style.display = (isStaff() || isLopTruong() || isToTruong()) ? 'flex' : 'none';
    }
    authReqLinks.forEach(el => el.style.display = 'flex');
    adminLinks.forEach(el => el.style.display = user.role === 'admin' ? 'flex' : 'none');
    modOrAdminLinks.forEach(el => el.style.display = ['admin', 'modder'].includes(user.role) ? 'flex' : 'none');
    staffLinks.forEach(el => el.style.display = ['admin', 'modder', 'teacher'].includes(user.role) ? 'flex' : 'none');
  } else {
    nameEl.textContent = '';
    nameEl.style.display = 'none';
    avatarEl.innerHTML = rmIcon('user', 18);
    avatarEl.style.display = 'none';
    if (guestBox) guestBox.style.display = 'flex';
    logoutBtn.style.display = 'none';
    if (settingsBtn) settingsBtn.style.display = 'none';
    if (bellBtn) bellBtn.style.display = 'none';
    if (bellCount) bellCount.style.display = 'none';
    cachedGradeReports = [];
    lastKnownPendingReportCount = null;
    const grBoard = document.getElementById('grade-reports-board');
    if (grBoard) { grBoard.style.display = 'none'; grBoard.innerHTML = ''; }
    authReqLinks.forEach(el => el.style.display = 'none');
    adminLinks.forEach(el => el.style.display = 'none');
    modOrAdminLinks.forEach(el => el.style.display = 'none');
    staffLinks.forEach(el => el.style.display = 'none');
  }
  renderMobileBottomNav();
}

function renderMobileBottomNav() {
  const nav = document.getElementById('mobile-bottom-nav');
  if (!nav) return;

  if (!currentUser) {
    nav.innerHTML = `
      <button type="button" class="mobile-nav-item ${currentPageName === 'auth' ? 'active' : ''}" onclick="openQuickAuthTab('login')">
        <i class="fas fa-sign-in-alt"></i><span>Đăng nhập</span>
      </button>
      <button type="button" class="mobile-nav-item" onclick="openQuickAuthTab('register')">
        <i class="fas fa-user-plus"></i><span>Tạo TK</span>
      </button>
      <button type="button" class="mobile-nav-item ${currentPageName === 'entertainment' ? 'active' : ''}" onclick="navigateTo('entertainment')">
        <i class="fas fa-laugh-squint"></i><span>Long MX</span>
      </button>
      <button type="button" class="mobile-nav-item ${currentPageName === 'about' ? 'active' : ''}" onclick="navigateTo('about')">
        <i class="fas fa-info-circle"></i><span>Giới thiệu</span>
      </button>
    `;
    return;
  }

  const studyActive = ['grades', 'videos'].includes(currentPageName);
  const classActive = ['seating', 'conduct'].includes(currentPageName);
  const commActive = ['chat', 'forum'].includes(currentPageName);
  const entActive = currentPageName === 'entertainment';

  nav.innerHTML = `
    <button type="button" class="mobile-nav-item ${currentPageName === 'home' ? 'active' : ''}" onclick="navigateTo('home')">
      ${rmIcon('home', 19)}<span>Trang chủ</span>
    </button>
    <button type="button" class="mobile-nav-item ${studyActive ? 'active' : ''}" onclick="navigateTo('grades')">
      ${rmIcon('hubStudy', 19)}<span>Học tập</span>
    </button>
    <button type="button" class="mobile-nav-item ${classActive ? 'active' : ''}" onclick="navigateTo('seating')">
      ${rmIcon('hubClass', 19)}<span>Lớp học</span>
    </button>
    <button type="button" class="mobile-nav-item ${commActive ? 'active' : ''}" onclick="navigateTo('chat')">
      ${rmIcon('hubCommunity', 19)}<span>Cộng đồng</span>
    </button>
    <button type="button" class="mobile-nav-item ${entActive ? 'active' : ''}" onclick="navigateTo('entertainment')">
      ${rmIcon('hubRelax', 19)}<span>Giải trí</span>
    </button>
  `;
}

function openMobileMoreSheet() {
  const overlay = document.getElementById('mobile-more-sheet-overlay');
  const body = document.getElementById('mobile-more-sheet-body');
  if (!overlay || !body) return;

  const staff = isStaff();
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <strong style="font-size:15px;color:var(--primary-dark)">${rmIcon('install', 16)} Tiện Ích &amp; Điều Hướng</strong>
      <button type="button" class="btn-icon" onclick="closeMobileMoreSheet()"><i class="fas fa-times"></i></button>
    </div>
    <div class="mobile-sheet-grid">
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('videos')"><span class="tile-emoji">${rmIconBadge('videos', 'coral', 20)}</span><span>Video bài giảng</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('conduct')"><span class="tile-emoji">${rmIconBadge('conduct', 'amber', 20)}</span><span>Điểm Trật tự</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('forum')"><span class="tile-emoji">${rmIconBadge('forum', 'cyan', 20)}</span><span>Forum</span></button>
      <button type="button" class="mobile-sheet-tile" style="background:#E0F2F1;border-color:#80CBC4;color:#004D40" onclick="closeMobileMoreSheet(); openEntertainmentMusicTab()"><span class="tile-emoji">${rmIconBadge('music', 'teal', 20)}</span><span>Nghe nhạc</span></button>
      ${staff ? `<button type="button" class="mobile-sheet-tile" style="background:#FFF8E1;border-color:#FFE082;color:#E65100" onclick="closeMobileMoreSheet(); navigateTo('admin')"><span class="tile-emoji">${rmIconBadge('admin', 'amber', 20)}</span><span>Quản lý</span></button>` : ''}
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openAccountSettings()"><span class="tile-emoji">${rmIconBadge('lock', 'indigo', 20)}</span><span>TK &amp; Bảo mật</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('about')"><span class="tile-emoji">${rmIconBadge('about', 'cyan', 20)}</span><span>Giới thiệu</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openQuickFixModal()"><span class="tile-emoji">${rmIconBadge('wrench', 'blue', 20)}</span><span>Sửa lỗi nhanh</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openOfflineConfigModal()"><span class="tile-emoji">${rmIconBadge('offline', 'indigo', 20)}</span><span>Chạy Offline</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openTermsModal('all')"><span class="tile-emoji">${rmIconBadge('file', 'green', 20)}</span><span>Chính sách &amp; ĐK</span></button>
      <button type="button" class="mobile-sheet-tile" style="background:#EFF6FF;border-color:#90CAF9;color:#0D47A1" onclick="closeMobileMoreSheet(); triggerInstallApp()"><span class="tile-emoji">${rmIconBadge('install', 'amber', 20)}</span><span>Cài App</span></button>
      <button type="button" class="mobile-sheet-tile" style="background:#FFF1F2;border-color:#FFCDD2;color:#C62828" onclick="closeMobileMoreSheet(); handleLogout()"><span class="tile-emoji"><span class="rm-ico-badge tone-coral"><i class="fas fa-sign-out-alt"></i></span></span><span>Đăng xuất</span></button>
    </div>
  `;
  overlay.classList.remove('hidden');
}

function closeMobileMoreSheet(e) {
  const overlay = document.getElementById('mobile-more-sheet-overlay');
  if (!overlay) return;
  if (!e || e.target === overlay) {
    overlay.classList.add('hidden');
  }
}

// ===== ĐIỀU HƯỚNG (4 MỤC CHÍNH + SUB-PAGES) =====
const VALID_PAGES = new Set(['auth', 'home', 'grades', 'videos', 'conduct', 'seating', 'chat', 'forum', 'entertainment', 'admin', 'about', '404']);
const PUBLIC_PAGES = new Set(['auth', 'entertainment', 'about', '404']);
let currentPageName = 'auth';

const PAGE_TO_HUB = {
  home: 'home',
  grades: 'study',
  videos: 'study',
  seating: 'classroom',
  conduct: 'classroom',
  chat: 'community',
  forum: 'community',
  entertainment: 'entertainment',
  admin: 'admin',
  about: 'about'
};

function navigateTo(pageName) {
  let targetPage = VALID_PAGES.has(pageName) ? pageName : '404';
  if (!currentUser && !PUBLIC_PAGES.has(targetPage)) {
    showToast('Vui lòng đăng nhập để sử dụng tính năng lớp học!', 'info');
    targetPage = 'auth';
  }
  currentPageName = targetPage;

  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.classList.add('hidden');
  });
  document.querySelectorAll('.nav-link[data-page]').forEach(l => l.classList.remove('active'));

  const page = document.getElementById(`page-${targetPage}`);
  if (page) {
    page.classList.remove('hidden');
    page.classList.add('active');
  } else {
    const p404 = document.getElementById('page-404');
    if (p404) {
      p404.classList.remove('hidden');
      p404.classList.add('active');
    }
    return;
  }

  const hubKey = PAGE_TO_HUB[targetPage] || targetPage;
  const navLink = document.querySelector(`.nav-link[data-hub="${hubKey}"]`) || document.querySelector(`.nav-link[data-page="${targetPage}"]`);
  if (navLink) navLink.classList.add('active');
  renderMobileBottomNav();

  if (targetPage === '404') {
    const msgEl = document.getElementById('spa-404-msg');
    if (msgEl) msgEl.textContent = `Không tìm thấy trang "${escapeHtml(pageName)}" trên RMClass Manager.`;
    return;
  }

  // Tải nội dung theo trang (có bắt lỗi để không treo giao diện)
  try {
    if (targetPage === 'home') renderHome();
    if (targetPage === 'grades') initGradesPage();
    if (targetPage === 'videos' && typeof initVideosPage === 'function') initVideosPage();
    if (targetPage === 'conduct') initConductPage();
    if (targetPage === 'seating') initSeatingPage();
    if (targetPage === 'chat') initChatPage();
    if (targetPage === 'forum') initForumPage();
    if (targetPage === 'entertainment' && typeof initEntertainmentPage === 'function') initEntertainmentPage();
    if (targetPage === 'admin') initAdminPage();
    if (targetPage === 'about') renderUpdateLogs();
  } catch (err) {
    console.error('navigateTo error:', err);
    showToast('Phát hiện lỗi hiển thị! Bạn có thể bấm nút Sửa lỗi nhanh.', 'error');
  }
}

// ===== HOME =====
function renderHome() {
  if (!currentUser) return;
  
  document.getElementById('welcome-greeting').textContent = `Chào mừng, ${currentUser.fullName || currentUser.email}!`;
  document.getElementById('welcome-sub').innerHTML =
    currentUser.role === 'admin'
      ? `Bạn đang đăng nhập với quyền Quản trị viên tối cao ${rmRoleIcon('admin', 14)}`
      : currentUser.role === 'modder'
        ? `Bạn đang đăng nhập với quyền Modder (Điều hành cấp cao) ${rmRoleIcon('modder', 14)}`
        : currentUser.role === 'teacher'
          ? `Bạn đang đăng nhập với quyền Giáo viên ${rmRoleIcon('teacher', 14)}`
          : `Đây là trang quản lý điểm học tập của lớp ${rmIcon('book', 14)}`;

  // Stats
  const classCount = Object.keys(allClasses).length;
  const studentCount = Object.values(allUsers).filter(u => u.role === 'student').length;
  const subjectCount = Object.keys(allSubjects).length;
  
  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card"><div class="stat-icon">${rmIconBadge('school', 'blue', 22)}</div><div class="stat-info"><div class="stat-num">${classCount}</div><div class="stat-label">Lớp học</div></div></div>
    <div class="stat-card"><div class="stat-icon">${rmIconBadge('student', 'green', 22)}</div><div class="stat-info"><div class="stat-num">${studentCount}</div><div class="stat-label">Học sinh</div></div></div>
    <div class="stat-card"><div class="stat-icon">${rmIconBadge('subjects', 'amber', 22)}</div><div class="stat-info"><div class="stat-num">${subjectCount}</div><div class="stat-label">Môn học</div></div></div>
    <div class="stat-card"><div class="stat-icon">${rmIconBadge('semester', 'indigo', 22)}</div><div class="stat-info"><div class="stat-num">2</div><div class="stat-label">Học kỳ</div></div></div>
  `;

  // Class cards + Nút nhập mã lớp cho học sinh
  const container = document.getElementById('class-cards');
  const classListHeading = document.querySelector('#class-list-home h3');
  if (classListHeading) {
    classListHeading.innerHTML = `
      <span style="display:flex;align-items:center;gap:8px"><i class="fas fa-chalkboard"></i> Danh sách lớp học</span>
      ${currentUser.role === 'student' ? `<button class="btn-primary btn-sm" style="margin-left:auto" onclick="openJoinClassByCodeModal()"><i class="fas fa-key"></i> Nhập mã vào lớp</button>` : ''}
    `;
  }

  let joinHintHtml = '';
  if (currentUser.role === 'student' && !currentUser.classId) {
    joinHintHtml = `
      <div class="admin-section" style="border-left:5px solid var(--secondary);margin-bottom:16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <strong style="color:var(--primary-dark);font-size:15px">${rmIcon('key', 15)} Bạn chưa tham gia lớp học nào</strong>
            <p class="text-muted" style="margin-top:4px">Hãy xin <strong>Mã lớp</strong> từ Giáo viên/Quản trị viên và bấm nút bên cạnh để vào lớp (hoặc chờ Giáo viên thêm vào lớp).</p>
          </div>
          <button class="btn-primary btn-sm" onclick="openJoinClassByCodeModal()"><i class="fas fa-sign-in-alt"></i> Nhập mã lớp ngay</button>
        </div>
      </div>
    `;
  }

  if (classCount === 0) {
    container.innerHTML = joinHintHtml + `<div class="empty-state">${rmIconBadge('school', 'blue', 26)}<p>${isStaff() ? 'Chưa có lớp. Vào Quản lý để tạo lớp mới!' : 'Chưa có lớp nào.'}</p></div>`;
  } else {
    const staffView = isStaff();
    container.innerHTML = joinHintHtml + Object.values(allClasses).map(cls => {
      const studentCount = Object.keys(cls.students || {}).length;
      return `
        <div class="class-card" onclick="navigateTo('grades'); setTimeout(()=>{ document.getElementById('grades-class-select').value='${cls.id}'; loadGradesForClass(); }, 200)">
          <div class="class-card-name">${rmIcon('school', 16)} ${escapeHtml(cls.name)}</div>
          <div class="class-card-info"><i class="fas fa-users"></i> ${studentCount} học sinh</div>
          <div class="class-card-info" style="margin-top:4px"><i class="fas fa-book"></i> ${subjectCount} môn học</div>
          ${staffView && cls.joinCode ? `<div class="class-card-info" style="margin-top:4px;color:var(--primary-dark);font-weight:700"><i class="fas fa-key"></i> Mã lớp: ${escapeHtml(cls.joinCode)}</div>` : ''}
          <div class="class-card-year"><i class="fas fa-calendar"></i> Năm học ${cls.year || ''}–${(cls.year||0)+1}</div>
        </div>
      `;
    }).join('');
  }

  // Render banner phát hành chính thức, khung giải trí mini, bảng thông báo & bảng xếp hạng
  renderReleaseBanner();
  if (typeof renderEntertainmentMiniWidget === 'function') renderEntertainmentMiniWidget();
  renderAnnouncementAndHonorBoards();
}

function renderReleaseBanner() {
  const el = document.getElementById('release-announcement-banner');
  if (!el || !currentUser) return;
  if (localStorage.getItem('release_1_5_0_banner_hidden') === '1') {
    el.innerHTML = '';
    return;
  }
  const appBadge = window.rmclassDesktop?.isDesktopApp
    ? `${rmIcon('laptop', 13)} RMClass Desktop V.1.5.0 (Bundled + OTA)`
    : isRunningAsApp()
      ? `${rmIcon('install', 13)} Đang chạy ở chế độ Ứng dụng PWA Offline-Ready`
      : `${rmIcon('sparkles', 13)} BẢN CHÍNH THỨC • V.1.5.0 APP UPGRADE`;

  el.innerHTML = `
    <div class="release-banner-card">
      <div class="release-banner-top">
        <span class="release-banner-badge">${appBadge}</span>
        <button type="button" class="release-banner-dismiss" onclick="dismissReleaseBanner()"><i class="fas fa-times"></i> Ẩn thông báo</button>
      </div>
      <h3><img src="/icons/icon-192.png" alt="RMClass" class="rm-logo-img rm-logo-sm" style="margin-right:6px"/> V.1.5.0 APP UPGRADE — Chạy Offline Toàn Hệ Thống &amp; App Tải Về Tự Cập Nhật OTA!</h3>
      <p>
        Bổ sung <strong>Cấu hình Chạy Offline</strong> cho Web/PWA (tải sẵn dữ liệu lớp &amp; tự đồng bộ khi có mạng), nâng cấp <strong>Desktop App</strong> đóng gói sẵn giao diện nội bộ kèm cập nhật <strong>OTA (.json + electron-updater)</strong> và cập nhật đầy đủ Chính sách &amp; Điều khoản V.1.5.0!
      </p>
      <div class="release-banner-actions">
        <button type="button" class="btn-sm" style="background:#FFF8E1;color:#1A233A;font-weight:800;border:none;padding:8px 14px;border-radius:8px;cursor:pointer" onclick="openOfflineConfigModal()">
          ${rmIcon('offline', 14)} Cấu hình Offline
        </button>
        <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.4);padding:8px 14px;border-radius:8px;cursor:pointer" onclick="openEntertainmentGamesTab()">
          ${rmIcon('games', 14)} 11 Minigame
        </button>
        <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.4);padding:8px 14px;border-radius:8px;cursor:pointer" onclick="openTermsModal('all')">
          ${rmIcon('file', 14)} Điều khoản V.1.5.0
        </button>
      </div>
    </div>
  `;
}

function dismissReleaseBanner() {
  localStorage.setItem('release_1_5_0_banner_hidden', '1');
  const el = document.getElementById('release-announcement-banner');
  if (el) el.innerHTML = '';
}

function openBugReportOnForum() {
  navigateTo('forum');
  setTimeout(() => {
    if (typeof openCreateForumPostModal === 'function') {
      openCreateForumPostModal('Báo lỗi');
    }
  }, 150);
}

function openJoinClassByCodeModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-key"></i> Nhập Mã Lớp Để Tham Gia</div>
    <p class="text-muted" style="margin-bottom:14px">Nhập mã lớp do Giáo viên, Modder hoặc Admin cung cấp để tham gia lớp học.</p>
    <div class="form-group">
      <label>Mã lớp *</label>
      <input type="text" id="join-class-code-input" class="form-input" placeholder="VD: RM7A9K" style="text-transform:uppercase;font-weight:700;letter-spacing:2px" onkeydown="if(event.key==='Enter'){ event.preventDefault(); submitJoinClassByCode(); }"/>
    </div>
    <div id="join-class-error" class="error-msg" style="display:none"></div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitJoinClassByCode()"><i class="fas fa-check"></i> Tham gia lớp</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitJoinClassByCode() {
  const code = document.getElementById('join-class-code-input')?.value.trim();
  const errEl = document.getElementById('join-class-error');
  if (errEl) errEl.style.display = 'none';
  if (!code) {
    if (errEl) { errEl.textContent = 'Vui lòng nhập mã lớp!'; errEl.style.display = 'flex'; }
    return;
  }

  try {
    const res = await apiCall('/api/class/join-by-code', 'POST', { joinCode: code });
    if (res.success) {
      currentUser.classId = res.classId;
      if (allUsers[currentUser.uid]) allUsers[currentUser.uid].classId = res.classId;
      await loadGlobalData();
      closeModal();
      renderHome();
      showToast(`Chào mừng bạn đã vào lớp ${res.className}!`, 'success');
    } else {
      if (errEl) { errEl.textContent = res.message; errEl.style.display = 'flex'; }
    }
  } catch {
    if (errEl) { errEl.textContent = 'Lỗi kết nối máy chủ!'; errEl.style.display = 'flex'; }
  }
}

// ===== BẢNG THÔNG BÁO (GIÁO VIÊN & ADMIN) + GHIM VINH DANH & XẾP HẠNG TUẦN =====
let cachedAnnouncements = [];
let cachedPinnedHonors = [];
let homeRealtimeBound = false;

function bindHomeRealtimeListeners() {
  if (homeRealtimeBound || !firebaseDb) return;
  homeRealtimeBound = true;
  firebaseDb.ref('announcements').on('value', () => {
    if (document.getElementById('page-home')?.classList.contains('active')) {
      loadAnnouncementsAndHonors();
    }
  });
  firebaseDb.ref('pinnedHonors').on('value', () => {
    if (document.getElementById('page-home')?.classList.contains('active')) {
      loadAnnouncementsAndHonors();
    }
  });
}

async function renderAnnouncementAndHonorBoards() {
  bindHomeRealtimeListeners();
  await Promise.all([loadAnnouncementsAndHonors(), renderWeeklyHonorBoard(), loadGradeReports()]);
}

// ===== BÁO CÁO SAI ĐIỂM TỪ TỔ TRƯỞNG -> LỚP TRƯỞNG TRỞ LÊN (1.1.5) =====
let cachedGradeReports = [];
let gradeReportsCanReceive = false;
let gradeReportsCanSubmit = false;
let gradeReportsPendingCount = 0;
let lastKnownPendingReportCount = null;
let gradeReportPingBound = false;

function bindGlobalGradeReportPing() {
  if (gradeReportPingBound || !firebaseDb) return;
  gradeReportPingBound = true;
  let firstFire = true;
  firebaseDb.ref('gradeReportPing').on('value', () => {
    if (firstFire) {
      firstFire = false;
      return;
    }
    if (!currentUser) return;
    loadGradeReports({ notifyOnIncrease: true });
  });
}

async function loadGradeReports({ initial = false, notifyOnIncrease = false } = {}) {
  if (!currentUser) return;
  try {
    const res = await apiCall('/api/grades/reports/list');
    if (!res.success) return;

    const prevPending = lastKnownPendingReportCount;
    cachedGradeReports = res.reports || [];
    gradeReportsCanReceive = Boolean(res.canReceiveAlerts);
    gradeReportsCanSubmit = Boolean(res.canSubmitReports);
    gradeReportsPendingCount = Number(res.pendingCount || 0);
    lastKnownPendingReportCount = gradeReportsPendingCount;

    const bellBtn = document.getElementById('btn-grade-reports-alert');
    const bellCount = document.getElementById('report-bell-count');
    if (bellBtn) {
      bellBtn.style.display = (gradeReportsCanReceive || gradeReportsCanSubmit) ? 'flex' : 'none';
    }
    if (bellCount) {
      if (gradeReportsCanReceive && gradeReportsPendingCount > 0) {
        bellCount.textContent = gradeReportsPendingCount > 99 ? '99+' : String(gradeReportsPendingCount);
        bellCount.style.display = 'inline-flex';
      } else {
        bellCount.style.display = 'none';
      }
    }

    if (gradeReportsCanReceive && gradeReportsPendingCount > 0) {
      if (notifyOnIncrease && prevPending !== null && gradeReportsPendingCount > prevPending) {
        showToast('Có báo cáo sai điểm mới từ Tổ trưởng gửi lên Lớp trưởng+!', 'warning', 6000);
      } else if (initial) {
        showToast(`Có ${gradeReportsPendingCount} báo cáo sai điểm đang chờ Lớp trưởng+ kiểm tra!`, 'warning', 4500);
      }
    }

    renderGradeReportsBoardUI();
  } catch (err) {
    console.error('loadGradeReports error:', err);
  }
}

function buildGradeReportsListHtml(reports) {
  if (!reports || reports.length === 0) {
    return `<p class="text-muted">Chưa có báo cáo sai điểm nào.</p>`;
  }
  return reports.map(r => {
    const statusBadge = r.status === 'resolved'
      ? `<span class="badge badge-success">${rmIcon('check', 12)} Đã xử lý</span>`
      : r.status === 'dismissed'
        ? `<span class="badge">${rmIcon('cross', 12)} Đã bỏ qua</span>`
        : `<span class="badge badge-danger">${rmIcon('clock', 12)} Chờ kiểm tra</span>`;

    const repRoleLabel = r.reporterRole === 'admin'
      ? `${rmRoleIcon('admin', 12)} Admin`
      : r.reporterRole === 'modder'
        ? `${rmRoleIcon('modder', 12)} Modder`
        : r.reporterRole === 'teacher'
          ? `${rmRoleIcon('teacher', 12)} Giáo viên`
          : r.reporterClassRole
            ? getClassRoleBadge(r.reporterClassRole)
            : `${rmRoleIcon('student', 12)} Học sinh`;

    const canDelete = gradeReportsCanReceive || r.reporterUid === currentUser?.uid;

    return `
      <div class="grade-report-item ${r.status || 'pending'}">
        <div class="announcement-item-head">
          <div class="announcement-title" style="font-size:14.5px">
            ${rmIcon('report', 15)} <strong>${escapeHtml(r.targetName || r.targetUid)}</strong>
            ${r.targetCode ? `<small class="text-muted">(${escapeHtml(r.targetCode)})</small>` : ''}
            <span class="badge badge-primary">${rmIcon('school', 12)} Lớp ${escapeHtml(r.className || '')}</span>
            ${r.groupName ? `<span class="badge badge-warning">${rmIcon('users', 12)} ${escapeHtml(r.groupName)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            ${statusBadge}
            ${canDelete ? `<button class="btn-icon" title="Xóa báo cáo" onclick="deleteGradeReport('${r.classId}','${r.id}')"><i class="fas fa-trash" style="color:var(--danger);font-size:12px"></i></button>` : ''}
          </div>
        </div>
        <div style="font-size:13px;color:var(--text);margin-bottom:6px">
          <strong>${rmIcon('subjects', 13)} ${escapeHtml(r.subjectName || 'Chung')}</strong> (HK${r.semester || 1})
          ${r.columnLabel ? ` • Cột: <strong>${escapeHtml(r.columnLabel)}</strong>` : ''}
          ${r.enteredValue ? ` • Điểm đang nhập: <strong style="color:var(--danger)">${escapeHtml(r.enteredValue)}</strong>` : ''}
          ${r.expectedValue ? ` → Đề xuất đúng: <strong style="color:var(--success)">${escapeHtml(r.expectedValue)}</strong>` : ''}
        </div>
        ${r.note ? `<div class="announcement-body">${escapeHtml(r.note)}</div>` : ''}
        <div class="announcement-meta">
          <span>${repRoleLabel}: <strong>${escapeHtml(r.reporterName || '')}</strong></span>
          <span>${rmIcon('clock', 12)} ${r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN') : ''}</span>
          ${r.resolvedByName ? `<span>${rmIcon('check', 12)} Xử lý bởi <strong>${escapeHtml(r.resolvedByName)}</strong> (${escapeHtml(r.resolvedByRole || '')})</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          ${gradeReportsCanReceive ? `
            <button class="btn-secondary btn-sm" onclick="openStudentGradesFromReport('${r.classId}','${r.targetUid}')">
              <i class="fas fa-table"></i> Xem bảng điểm
            </button>
          ` : ''}
          ${gradeReportsCanReceive && r.status === 'pending' ? `
            <button class="btn-success btn-sm" onclick="resolveGradeReport('${r.classId}','${r.id}','resolved')">
              <i class="fas fa-check"></i> Đánh dấu đã xử lý
            </button>
            <button class="btn-secondary btn-sm" onclick="resolveGradeReport('${r.classId}','${r.id}','dismissed')">
              <i class="fas fa-times"></i> Bỏ qua
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderGradeReportsBoardUI() {
  const board = document.getElementById('grade-reports-board');
  if (!board || !currentUser) return;

  const shouldShow = gradeReportsCanReceive
    ? cachedGradeReports.length > 0
    : (gradeReportsCanSubmit && cachedGradeReports.length > 0);

  if (!shouldShow) {
    board.style.display = 'none';
    board.innerHTML = '';
    return;
  }

  board.style.display = 'block';
  const titleText = gradeReportsCanReceive
    ? `${rmIcon('report', 17)} Thông Báo Báo Cáo Sai Điểm (Tổ trưởng → Lớp trưởng+)`
    : `${rmIcon('flag', 17)} Báo Cáo Sai Điểm Bạn Đã Gửi Lên Lớp trưởng+`;

  board.innerHTML = `
    <div class="grade-report-card">
      <div class="honor-header">
        <h3 style="color:#B71C1C">${titleText}</h3>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${gradeReportsPendingCount > 0
            ? `<span class="badge badge-danger">${rmIcon('clock', 12)} ${gradeReportsPendingCount} báo cáo chờ kiểm tra</span>`
            : `<span class="badge badge-success">${rmIcon('check', 12)} Đã xử lý hết</span>`}
          <button class="btn-secondary btn-sm" onclick="loadGradeReports()"><i class="fas fa-sync-alt"></i> Làm mới</button>
        </div>
      </div>
      ${buildGradeReportsListHtml(cachedGradeReports.slice(0, 8))}
      ${cachedGradeReports.length > 8 ? `
        <div style="text-align:center;margin-top:8px">
          <button class="btn-secondary btn-sm" onclick="openGradeReportsModal()">Xem toàn bộ (${cachedGradeReports.length}) báo cáo</button>
        </div>
      ` : ''}
    </div>
  `;
}

async function openGradeReportsModal() {
  await loadGradeReports();
  const titleText = gradeReportsCanReceive
    ? 'Thông Báo Báo Cáo Sai Điểm (Lớp trưởng trở lên)'
    : 'Lịch Sử Báo Cáo Sai Điểm Đã Gửi';
  openModal(`
    <div class="modal-title" style="color:var(--danger)"><i class="fas fa-bell"></i> ${titleText}</div>
    <p class="text-muted" style="margin-bottom:12px">
      ${gradeReportsCanReceive
        ? 'Các báo cáo do Tổ trưởng gửi lên khi phát hiện thành viên nhập sai điểm.'
        : 'Theo dõi trạng thái xử lý của Lớp trưởng, Giáo viên hoặc Admin đối với báo cáo của bạn.'}
    </p>
    <div style="max-height:60vh;overflow-y:auto;padding-right:4px">
      ${buildGradeReportsListHtml(cachedGradeReports)}
    </div>
    <div class="form-actions">
      <button class="btn-secondary" onclick="loadGradeReports(); closeModal();">Đóng</button>
    </div>
  `);
}

function openStudentGradesFromReport(classId, targetUid) {
  closeModal();
  navigateTo('grades');
  setTimeout(async () => {
    const clsSel = document.getElementById('grades-class-select');
    if (clsSel && classId) {
      clsSel.value = classId;
      await loadGradesForClass();
    }
    const stuSel = document.getElementById('grades-student-select');
    if (stuSel && targetUid) {
      stuSel.value = targetUid;
      loadStudentGrades();
    }
  }, 200);
}

async function resolveGradeReport(classId, reportId, status) {
  try {
    const res = await apiCall(`/api/grades/reports/${classId}/${reportId}/resolve`, 'PUT', { status });
    if (res.success) {
      showToast(status === 'resolved' ? 'Đã đánh dấu xử lý xong!' : 'Đã bỏ qua báo cáo.', 'success');
      await loadGradeReports();
      if (!document.getElementById('modal-overlay')?.classList.contains('hidden')) {
        openGradeReportsModal();
      }
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteGradeReport(classId, reportId) {
  const ok = await confirmDialog({
    title: 'Xóa báo cáo sai điểm',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Bạn có chắc muốn xóa thông báo báo cáo sai điểm này khỏi danh sách?'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/grades/reports/${classId}/${reportId}`, 'DELETE');
    if (res.success) {
      showToast('Đã xóa báo cáo!', 'success');
      await loadGradeReports();
      if (!document.getElementById('modal-overlay')?.classList.contains('hidden')) {
        openGradeReportsModal();
      }
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function loadAnnouncementsAndHonors() {
  const annBoard = document.getElementById('announcement-board');
  if (!annBoard || !currentUser) return;

  try {
    const res = await apiCall('/api/announcements');
    if (res.success) {
      cachedAnnouncements = res.announcements || [];
      cachedPinnedHonors = res.pinnedHonors || [];
    }
  } catch (err) {
    console.error('loadAnnouncementsAndHonors error:', err);
  }

  renderAnnouncementBoardUI();
}

function renderAnnouncementBoardUI() {
  const annBoard = document.getElementById('announcement-board');
  if (!annBoard) return;
  const staff = isStaff();

  // Lọc thông báo theo lớp nếu là học sinh
  const visibleAnns = cachedAnnouncements.filter(a => {
    if (staff) return true;
    if (!a.classId) return true;
    return a.classId === currentUser?.classId;
  });

  annBoard.innerHTML = `
    <div class="announcement-card">
      <div class="honor-header">
        <h3>${rmIcon('megaphone', 17)} Bảng Thông Báo Giáo Viên &amp; Admin</h3>
        ${staff ? `<button class="btn-success btn-sm" onclick="openCreateAnnouncementModal()"><i class="fas fa-bullhorn"></i> Đăng thông báo</button>` : ''}
      </div>
      ${visibleAnns.length === 0 ? `<p class="text-muted">Chưa có thông báo mới nào.</p>` : `
        <div class="announcement-list">
          ${visibleAnns.map(a => {
            const pBadge = a.priority === 'urgent'
              ? `<span class="badge badge-danger">${rmIcon('report', 12)} Khẩn cấp</span>`
              : a.priority === 'important'
                ? `<span class="badge badge-warning">${rmIcon('bolt', 12)} Quan trọng</span>`
                : `<span class="badge badge-primary">${rmIcon('pin', 12)} Thông báo</span>`;
            const clsLabel = a.classId ? `Lớp ${allClasses[a.classId]?.name || ''}` : 'Toàn trường';
            const roleLabel = a.authorRole === 'admin'
              ? `${rmRoleIcon('admin', 12)} Admin`
              : a.authorRole === 'modder'
                ? `${rmRoleIcon('modder', 12)} Modder`
                : `${rmRoleIcon('teacher', 12)} Giáo viên`;
            return `
              <div class="announcement-item priority-${a.priority || 'normal'}">
                <div class="announcement-item-head">
                  <div class="announcement-title">
                    ${a.pinned ? `${rmIcon('pin', 13)} ` : ''}${escapeHtml(a.title)}
                  </div>
                  <div style="display:flex;align-items:center;gap:6px">
                    ${pBadge}
                    ${staff ? `<button class="btn-icon" title="Xóa thông báo" onclick="deleteAnnouncement('${a.id}')"><i class="fas fa-trash" style="color:var(--danger);font-size:13px"></i></button>` : ''}
                  </div>
                </div>
                <div class="announcement-body">${escapeHtml(a.content)}</div>
                <div class="announcement-meta">
                  <span>${roleLabel}: <strong>${escapeHtml(a.authorName)}</strong></span>
                  <span>${rmIcon('school', 12)} ${escapeHtml(clsLabel)}</span>
                  <span>${rmIcon('clock', 12)} ${new Date(a.createdAt).toLocaleString('vi-VN')}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

function openCreateAnnouncementModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-bullhorn"></i> Đăng thông báo mới</div>
    <div class="form-group">
      <label>Tiêu đề thông báo *</label>
      <input type="text" id="ann-title" class="form-input" placeholder="VD: Lịch kiểm tra giữa kỳ 1..."/>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Mức độ</label>
        <select id="ann-priority" class="form-select" style="width:100%">
          <option value="normal">Bình thường</option>
          <option value="important">Quan trọng</option>
          <option value="urgent">Khẩn cấp</option>
        </select>
      </div>
      <div class="form-group">
        <label>Phạm vi gửi</label>
        <select id="ann-class" class="form-select" style="width:100%">
          <option value="">Toàn trường (tất cả lớp)</option>
          ${Object.values(allClasses).map(c => `<option value="${c.id}">Lớp ${c.name}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Nội dung chi tiết *</label>
      <textarea id="ann-content" class="form-input" rows="4" placeholder="Nhập nội dung thông báo gửi tới lớp..."></textarea>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:8px">
      <input type="checkbox" id="ann-pinned" checked style="width:16px;height:16px"/>
      <label for="ann-pinned" style="margin:0;cursor:pointer">${rmIcon('pin', 13)} Ghim thông báo lên đầu bảng</label>
    </div>
    <div class="form-actions">
      <button class="btn-success" onclick="submitAnnouncement()"><i class="fas fa-paper-plane"></i> Đăng thông báo</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitAnnouncement() {
  const title = document.getElementById('ann-title').value.trim();
  const content = document.getElementById('ann-content').value.trim();
  const priority = document.getElementById('ann-priority').value;
  const classId = document.getElementById('ann-class').value;
  const pinned = document.getElementById('ann-pinned').checked;

  if (!title || !content) {
    showToast('Vui lòng nhập đầy đủ tiêu đề và nội dung!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/announcements', 'POST', { title, content, priority, classId, pinned });
    if (res.success) {
      showToast('Đã đăng thông báo thành công!', 'success');
      closeModal();
      await loadAnnouncementsAndHonors();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteAnnouncement(id) {
  const ok = await confirmDialog({
    title: 'Xóa thông báo',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Thông báo sẽ bị gỡ khỏi bảng tin Trang chủ của lớp/trường.'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/announcements/${id}`, 'DELETE');
    if (res.success) {
      showToast('Đã xóa thông báo!', 'success');
      await loadAnnouncementsAndHonors();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ===== GHIM VINH DANH & XẾP HẠNG THEO TUẦN =====
async function renderWeeklyHonorBoard() {
  const board = document.getElementById('weekly-honor-board');
  if (!board || !currentUser) return;
  const staff = isStaff();

  try {
    const [rankRes, annRes] = await Promise.all([
      apiCall('/api/grades/ranking/weekly'),
      cachedPinnedHonors.length ? Promise.resolve({ success: true, pinnedHonors: cachedPinnedHonors }) : apiCall('/api/announcements')
    ]);

    if (annRes.success && annRes.pinnedHonors) {
      cachedPinnedHonors = annRes.pinnedHonors;
    }

    const weekInfo = rankRes.weekInfo || { label: '' };
    const rankings = rankRes.rankings || [];
    const medals = [
      `<span style="color:#D97706">${rmIcon('medal', 22)}</span>`,
      `<span style="color:#64748B">${rmIcon('medal', 22)}</span>`,
      `<span style="color:#B45309">${rmIcon('medal', 22)}</span>`
    ];
    const top3 = rankings.slice(0, 3);
    const rest = rankings.slice(3, 15);

    const pinnedHtml = cachedPinnedHonors.length > 0 ? `
      <div style="margin-bottom:20px">
        <div style="font-size:14px;font-weight:700;color:#B71C1C;margin-bottom:10px;display:flex;align-items:center;gap:6px">
          ${rmIcon('pin', 14)} Học Sinh Được Ghim Vinh Danh
        </div>
        <div class="pinned-honors-grid">
          ${cachedPinnedHonors.map(h => {
            const u = allUsers[h.uid] || {};
            const clsName = allClasses[h.classId]?.name || (u.classId ? allClasses[u.classId]?.name : '');
            return `
              <div class="pinned-honor-card">
                <div class="pin-badge">
                  <span class="badge badge-warning">${rmIcon('pin', 11)} Vinh danh</span>
                  ${staff ? `<button class="btn-icon" title="Bỏ ghim" onclick="unpinHonorStudent('${h.id}')"><i class="fas fa-times" style="color:var(--danger);font-size:12px"></i></button>` : ''}
                </div>
                <div class="podium-avatar" style="width:48px;height:48px;border:2px solid #FFB300">${renderAvatarHtml(u, 'star')}</div>
                <div style="flex:1;min-width:0;padding-top:2px">
                  <div style="font-weight:800;font-size:14px;color:var(--primary-dark)">${escapeHtml(u.fullName || h.uid)}</div>
                  <div style="font-size:12px;font-weight:700;color:#E65100;margin:2px 0">${rmIcon('trophy', 12)} ${escapeHtml(h.title)}</div>
                  ${h.reason ? `<div style="font-size:12px;color:var(--text-secondary)">${escapeHtml(h.reason)}</div>` : ''}
                  <div style="font-size:11px;color:var(--text-light);margin-top:4px">${clsName ? `Lớp ${escapeHtml(clsName)} • ` : ''}Bởi ${escapeHtml(h.byName || 'GV/Admin')}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    board.innerHTML = `
      <div class="honor-card">
        <div class="honor-header">
          <h3>${rmIcon('trophy', 18)} Bảng Vinh Danh &amp; Xếp Hạng Tuần</h3>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            ${weekInfo.label ? `<span class="badge badge-primary">${rmIcon('semester', 12)} ${weekInfo.label}</span>` : ''}
            <span class="badge badge-success" title="Công thức xếp hạng quy đổi Bayesian (C=5, M=7.0) đảm bảo nhiều điểm ổn định luôn công bằng hơn 1 điểm đơn lẻ">${rmIcon('sparkles', 12)} XH công bằng theo số điểm</span>
            ${staff ? `<button class="btn-primary btn-sm" onclick="openPinHonorModal()"><i class="fas fa-thumbtack"></i> Ghim vinh danh HS</button>` : ''}
          </div>
        </div>
        ${pinnedHtml}
        ${rankings.length === 0 ? `<p class="text-muted">Chưa có con điểm nào được nhập trong tuần này. Hãy nhập điểm để lên bảng xếp hạng tuần!</p>` : `
          <div class="honor-podium">
            ${top3.map((r, idx) => {
              const u = allUsers[r.uid] || {};
              const clsName = allClasses[r.classId]?.name || '';
              const showScore = Number(r.fairScore ?? r.avgScore).toFixed(2);
              return `
                <div class="podium-item rank-${idx + 1}">
                  <div class="podium-medal">${medals[idx]}</div>
                  <div class="podium-avatar">${renderAvatarHtml(u, 'student')}</div>
                  <div class="podium-info">
                    <div class="podium-name">${escapeHtml(u.fullName || r.uid)}</div>
                    <div class="podium-sub">${clsName ? `Lớp ${escapeHtml(clsName)} • ` : ''}${r.count} con điểm • TB gốc ${r.avgScore.toFixed(1)}</div>
                  </div>
                  <div class="podium-score" title="Điểm xếp hạng công bằng: ${showScore} (TB gốc: ${r.avgScore.toFixed(2)})">${showScore}</div>
                </div>
              `;
            }).join('')}
          </div>
          ${rest.length > 0 ? `
            <div style="overflow-x:auto">
              <table class="data-table">
                <thead><tr><th>Hạng</th><th>Học sinh</th><th>Lớp</th><th>Số con điểm</th><th>TB Gốc</th><th>Điểm XH</th></tr></thead>
                <tbody>
                  ${rest.map((r, idx) => {
                    const u = allUsers[r.uid] || {};
                    const clsName = allClasses[r.classId]?.name || '—';
                    const fairVal = Number(r.fairScore ?? r.avgScore);
                    return `
                      <tr>
                        <td><strong>#${idx + 4}</strong></td>
                        <td>
                          <div style="display:flex;align-items:center;gap:8px">
                            <span style="width:28px;height:28px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(u, 'student')}</span>
                            <span><strong>${escapeHtml(u.fullName || r.uid)}</strong> ${getClassRoleBadge(u.classRole)}</span>
                          </div>
                        </td>
                        <td>${escapeHtml(clsName)}</td>
                        <td>${r.count} điểm</td>
                        <td>${r.avgScore.toFixed(2)}</td>
                        <td><strong style="${getScoreColor(fairVal)}">${fairVal.toFixed(2)}</strong></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : ''}
        `}
      </div>
    `;
  } catch (err) {
    console.error('renderWeeklyHonorBoard error:', err);
  }
}

function openPinHonorModal() {
  const students = Object.values(allUsers).filter(u => u.role === 'student');
  openModal(`
    <div class="modal-title"><i class="fas fa-thumbtack"></i> Ghim Vinh Danh Học Sinh</div>
    <div class="form-group">
      <label>Chọn học sinh *</label>
      <select id="pin-honor-uid" class="form-select" style="width:100%">
        <option value="">-- Chọn học sinh --</option>
        ${students.map(s => `<option value="${s.uid}">${escapeHtml(s.fullName || s.email)} ${s.classId ? `(${allClasses[s.classId]?.name || ''})` : ''}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label>Danh hiệu vinh danh *</label>
      <input type="text" id="pin-honor-title" class="form-input" value="Học sinh tiêu biểu tuần" placeholder="VD: Học sinh xuất sắc, Thủ khoa tuần..."/>
    </div>
    <div class="form-group">
      <label>Thành tích / Lý do vinh danh</label>
      <input type="text" id="pin-honor-reason" class="form-input" placeholder="VD: Đạt 3 điểm 10 môn Toán và phát biểu tích cực"/>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitPinHonor()"><i class="fas fa-thumbtack"></i> Ghim lên trang chủ</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitPinHonor() {
  const uid = document.getElementById('pin-honor-uid').value;
  const title = document.getElementById('pin-honor-title').value.trim();
  const reason = document.getElementById('pin-honor-reason').value.trim();
  if (!uid || !title) {
    showToast('Vui lòng chọn học sinh và nhập danh hiệu!', 'warning');
    return;
  }
  const classId = allUsers[uid]?.classId || '';
  try {
    const res = await apiCall('/api/announcements/honors', 'POST', { uid, classId, title, reason });
    if (res.success) {
      showToast('Đã ghim vinh danh học sinh!', 'success');
      cachedPinnedHonors = [];
      closeModal();
      await renderWeeklyHonorBoard();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function unpinHonorStudent(id) {
  const ok = await confirmDialog({
    title: 'Bỏ ghim vinh danh',
    icon: 'fa-thumbtack',
    tone: 'warning',
    message: 'Gỡ thẻ vinh danh học sinh này khỏi Bảng Vinh Danh Trang chủ?'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/announcements/honors/${id}`, 'DELETE');
    if (res.success) {
      showToast('Đã bỏ ghim vinh danh!', 'success');
      cachedPinnedHonors = cachedPinnedHonors.filter(h => h.id !== id);
      await renderWeeklyHonorBoard();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== CÀI ĐẶT TÀI KHOẢN (CUSTOMIZE) =====
const PRESET_AVATARS = [
  { val: 'rm:student:blue', icon: 'student', tone: 'blue', label: 'Học sinh' },
  { val: 'rm:star:amber', icon: 'star', tone: 'amber', label: 'Ngôi sao' },
  { val: 'rm:trophy:amber', icon: 'trophy', tone: 'amber', label: 'Cúp vàng' },
  { val: 'rm:book:indigo', icon: 'book', tone: 'indigo', label: 'Sách' },
  { val: 'rm:science:teal', icon: 'science', tone: 'teal', label: 'Khoa học' },
  { val: 'rm:math:blue', icon: 'math', tone: 'blue', label: 'Toán học' },
  { val: 'rm:english:coral', icon: 'english', tone: 'coral', label: 'Tiếng Anh' },
  { val: 'rm:music:teal', icon: 'music', tone: 'teal', label: 'Âm nhạc' },
  { val: 'rm:games:indigo', icon: 'games', tone: 'indigo', label: 'Minigame' },
  { val: 'rm:jokes:coral', icon: 'jokes', tone: 'coral', label: 'Vui vẻ' },
  { val: 'rm:palette:coral', icon: 'palette', tone: 'coral', label: 'Mỹ thuật' },
  { val: 'rm:rocket:cyan', icon: 'rocket', tone: 'cyan', label: 'Tiên phong' },
  { val: 'rm:bolt:amber', icon: 'bolt', tone: 'amber', label: 'Năng lượng' },
  { val: 'rm:sparkles:indigo', icon: 'sparkles', tone: 'indigo', label: 'Tỏa sáng' },
  { val: 'rm:crown:amber', icon: 'crown', tone: 'amber', label: 'Vương miện' },
  { val: 'rm:teacher:green', icon: 'teacher', tone: 'green', label: 'Giáo viên' }
];
let selectedSettingsAvatar = '';

async function openAccountSettings() {
  if (!currentUser) return;
  const profile = allUsers[currentUser.uid] || currentUser;
  selectedSettingsAvatar = profile.avatar || '';

  openModal(`
    <div class="modal-title"><i class="fas fa-user-cog"></i> Cài đặt & Tùy chỉnh tài khoản</div>
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;padding:12px;background:#F8FBFF;border-radius:10px">
      <div id="settings-avatar-preview" style="width:60px;height:60px;border-radius:50%;background:#E3F2FD;display:flex;align-items:center;justify-content:center;font-size:26px;overflow:hidden;border:2px solid var(--primary)">
        ${renderAvatarHtml(profile, 'student')}
      </div>
      <div>
        <div style="font-weight:700;font-size:16px">
          ${escapeHtml(profile.fullName || currentUser.email)}
          ${profile.nickname ? `<span class="nickname-badge" style="margin-left:6px">${rmIcon('tag', 11)} ${escapeHtml(profile.nickname)}</span>` : ''}
        </div>
        <div class="text-muted">${escapeHtml(currentUser.email)} &nbsp;|&nbsp; ${currentUser.role === 'admin' ? `${rmRoleIcon('admin', 12)} Admin` : currentUser.role === 'modder' ? `${rmRoleIcon('modder', 12)} Modder` : currentUser.role === 'teacher' ? `${rmRoleIcon('teacher', 12)} Giáo viên` : `${rmRoleIcon('student', 12)} Học sinh`}</div>
      </div>
    </div>

    <div class="form-row">
      <div class="form-group">
        <label>Họ và tên hiển thị</label>
        <input type="text" id="settings-fullname" class="form-input" value="${escapeHtml(profile.fullName || '')}" maxlength="80" placeholder="Nhập họ tên..."/>
      </div>
      <div class="form-group">
        <label><i class="fas fa-tag"></i> Biệt danh (tất cả tài khoản đều tự đặt được)</label>
        <input type="text" id="settings-nickname" class="form-input" value="${escapeHtml(profile.nickname || '')}" maxlength="50" placeholder="VD: Biệt danh cá nhân của bạn..."/>
      </div>
    </div>

    <div class="form-group">
      <label>Khẩu hiệu / Giới thiệu ngắn</label>
      <input type="text" id="settings-bio" class="form-input" value="${escapeHtml(profile.bio || '')}" maxlength="160" placeholder="VD: Cố gắng học tốt mỗi ngày!"/>
    </div>

    <div class="form-group">
      <label>Chọn Avatar Vector có sẵn</label>
      <div class="avatar-picker-grid">
        ${PRESET_AVATARS.map(p => `
          <button type="button" class="avatar-option ${selectedSettingsAvatar === p.val ? 'selected' : ''}" title="${escapeHtml(p.label)}" onclick="selectPresetAvatar('${p.val}', this)">${renderAvatarHtml({ avatar: p.val }, p.icon)}</button>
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
      <button class="btn-primary" onclick="saveAccountSettings()"><i class="fas fa-save"></i> Lưu thông tin</button>
      <button class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>

    <div class="divider"></div>
    <div style="background:linear-gradient(155deg,#EFF6FF,#F1FAF2);padding:14px;border-radius:12px;border:1.5px solid #C8DDF4;margin-bottom:14px">
      <div style="font-weight:700;font-size:14px;color:var(--primary-dark);margin-bottom:10px">
        <i class="fas fa-key"></i> Đổi mật khẩu tài khoản
      </div>
      <div class="form-group">
        <label>Mật khẩu hiện tại *</label>
        <input type="password" id="settings-old-pass" class="form-input" placeholder="Nhập mật khẩu hiện tại..."/>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Mật khẩu mới (≥ 6 ký tự) *</label>
          <input type="password" id="settings-new-pass" class="form-input" placeholder="Nhập mật khẩu mới..." oninput="updatePasswordStrengthUI('settings-new-pass', 'settings-pwd-strength')"/>
          <div id="settings-pwd-strength" class="pwd-strength-wrap"></div>
        </div>
        <div class="form-group">
          <label>Nhập lại mật khẩu mới *</label>
          <input type="password" id="settings-confirm-pass" class="form-input" placeholder="Xác nhận mật khẩu mới..."/>
        </div>
      </div>
      <div id="settings-pass-msg" style="margin-bottom:10px;display:none"></div>
      <button type="button" class="btn-success btn-sm" onclick="changeMyPassword()">
        <i class="fas fa-lock"></i> Cập nhật mật khẩu mới
      </button>
    </div>

    <div style="background:linear-gradient(155deg,#FFF5F5,#FFFDF5);padding:14px;border-radius:12px;border:1.5px solid #FFCDD2">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <div style="font-weight:700;font-size:14px;color:#B71C1C"><i class="fas fa-shield-alt"></i> Trung Tâm Bảo Mật Tài Khoản</div>
        <button type="button" class="btn-danger btn-sm" onclick="revokeAllMySessions()">
          <i class="fas fa-sign-out-alt"></i> Đăng xuất mọi thiết bị
        </button>
      </div>
      <div id="settings-security-activity">
        <p class="text-muted">${rmIcon('refresh', 14)} Đang tải lịch sử đăng nhập &amp; trạng thái bảo mật...</p>
      </div>
    </div>
  `);
  loadAccountSecurityActivity();
}

function updatePasswordStrengthUI(inputId, targetId) {
  const val = document.getElementById(inputId)?.value || '';
  const el = document.getElementById(targetId);
  if (!el) return;
  if (!val) { el.innerHTML = ''; return; }

  let score = 0;
  if (val.length >= 6) score += 1;
  if (val.length >= 10) score += 1;
  if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score += 1;
  if (/\d/.test(val)) score += 1;
  if (/[^A-Za-z0-9]/.test(val)) score += 1;

  const levels = [
    { pct: '20%', color: '#E53935', text: 'Quá yếu (cần ít nhất 6 ký tự)' },
    { pct: '40%', color: '#FB8C00', text: 'Trung bình — nên thêm chữ hoa và số' },
    { pct: '65%', color: '#FBC02D', text: 'Khá ổn — nên thêm ký tự đặc biệt' },
    { pct: '85%', color: '#43A047', text: 'Mạnh' },
    { pct: '100%', color: '#1B5E20', text: 'Rất mạnh' }
  ];
  const lvl = levels[Math.min(Math.max(score - 1, 0), levels.length - 1)];
  el.innerHTML = `
    <div class="pwd-strength-bar"><div class="pwd-strength-fill" style="width:${lvl.pct};background:${lvl.color}"></div></div>
    <small style="color:${lvl.color};font-weight:600">Độ mạnh mật khẩu: ${lvl.text}</small>
  `;
}

async function loadAccountSecurityActivity() {
  const box = document.getElementById('settings-security-activity');
  if (!box) return;
  try {
    const res = await apiCall('/api/user/security-activity');
    if (!res.success || !res.security) {
      box.innerHTML = `<p class="text-muted">Không tải được thông tin bảo mật.</p>`;
      return;
    }
    const sec = res.security;
    const hist = sec.history || [];
    box.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <span class="badge badge-primary">${rmIcon('clock', 12)} Đăng nhập gần nhất: ${sec.lastLoginAt ? new Date(sec.lastLoginAt).toLocaleString('vi-VN') : 'Chưa ghi nhận'}</span>
        ${sec.tokensValidAfter ? `<span class="badge badge-warning">${rmIcon('key', 12)} Đã thu hồi phiên cũ lúc ${new Date(sec.tokensValidAfter).toLocaleTimeString('vi-VN')}</span>` : ''}
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:6px">Nhật ký bảo mật gần đây:</div>
      ${hist.length === 0 ? `<p class="text-muted">Chưa có lịch sử hoạt động.</p>` : `
        <div style="max-height:150px;overflow-y:auto">
          ${hist.slice(0, 8).map(h => `
            <div class="security-hist-item">
              <div>
                <strong>${escapeHtml(h.action || 'Hoạt động')}</strong>
                ${h.ip ? `<small class="text-muted"> • IP: ${escapeHtml(h.ip)}</small>` : ''}
              </div>
              <small class="text-muted">${h.timestamp ? new Date(h.timestamp).toLocaleString('vi-VN') : ''}</small>
            </div>
          `).join('')}
        </div>
      `}
    `;
  } catch {
    box.innerHTML = `<p class="text-muted">Lỗi tải nhật ký bảo mật.</p>`;
  }
}

async function revokeAllMySessions() {
  const ok = await confirmDialog({
    title: 'Đăng xuất khỏi tất cả thiết bị',
    icon: 'fa-shield-alt',
    tone: 'danger',
    message: 'Toàn bộ phiên đăng nhập hiện có trên điện thoại và máy tính khác (bao gồm thiết bị hiện tại) sẽ bị đăng xuất ngay lập tức.',
    confirmText: 'Đăng xuất tất cả'
  });
  if (!ok) return;
  try {
    const res = await apiCall('/api/auth/revoke-sessions', 'POST');
    if (res.success) {
      closeModal();
      if (firebaseAuth) await firebaseAuth.signOut();
      currentUser = null;
      updateNavbar(null);
      navigateTo('auth');
      showToast('Đã thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị!', 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function changeMyPassword() {
  const oldPass = document.getElementById('settings-old-pass')?.value || '';
  const newPass = document.getElementById('settings-new-pass')?.value || '';
  const confirmPass = document.getElementById('settings-confirm-pass')?.value || '';
  const msgEl = document.getElementById('settings-pass-msg');

  const showMsg = (text, isErr) => {
    if (!msgEl) return;
    msgEl.className = isErr ? 'error-msg' : 'success-msg';
    msgEl.textContent = text;
    msgEl.style.display = 'flex';
  };

  if (!oldPass || !newPass || !confirmPass) {
    showMsg('Vui lòng nhập đầy đủ các ô mật khẩu!', true);
    return;
  }
  if (newPass.length < 6) {
    showMsg('Mật khẩu mới phải có ít nhất 6 ký tự!', true);
    return;
  }
  if (newPass !== confirmPass) {
    showMsg('Xác nhận mật khẩu mới không khớp!', true);
    return;
  }
  if (oldPass === newPass) {
    showMsg('Mật khẩu mới phải khác mật khẩu hiện tại!', true);
    return;
  }

  try {
    const fbUser = firebaseAuth?.currentUser;
    if (!fbUser || !fbUser.email) {
      showMsg('Phiên Firebase Auth chưa sẵn sàng. Hãy dùng Công cụ Sửa lỗi nhanh hoặc đăng nhập lại!', true);
      return;
    }
    const credential = firebase.auth.EmailAuthProvider.credential(fbUser.email, oldPass);
    await fbUser.reauthenticateWithCredential(credential);
    await fbUser.updatePassword(newPass);

    document.getElementById('settings-old-pass').value = '';
    document.getElementById('settings-new-pass').value = '';
    document.getElementById('settings-confirm-pass').value = '';
    showMsg('Đã đổi mật khẩu thành công!', false);
    showToast('Đổi mật khẩu thành công!', 'success');
  } catch (err) {
    let errText = 'Không thể đổi mật khẩu: ' + err.message;
    if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
      errText = 'Mật khẩu hiện tại không đúng!';
    } else if (err.code === 'auth/weak-password') {
      errText = 'Mật khẩu mới quá yếu (cần ít nhất 6 ký tự)!';
    } else if (err.code === 'auth/requires-recent-login') {
      errText = 'Phiên đăng nhập đã cũ, vui lòng đăng xuất rồi đăng nhập lại để đổi mật khẩu!';
    }
    showMsg(errText, true);
  }
}

function selectPresetAvatar(val, btnEl) {
  selectedSettingsAvatar = val;
  document.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
  if (btnEl) btnEl.classList.add('selected');
  document.getElementById('settings-avatar-url').value = '';
  document.getElementById('settings-avatar-preview').innerHTML = renderAvatarHtml({ avatar: val }, 'student');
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
  const nickname = document.getElementById('settings-nickname')?.value.trim() || '';
  const bio = document.getElementById('settings-bio').value.trim();
  if (!fullName) {
    showToast('Họ và tên không được để trống!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/user/profile', 'PUT', {
      fullName,
      nickname,
      bio,
      avatar: selectedSettingsAvatar
    });
    if (res.success) {
      currentUser = { ...currentUser, fullName, nickname, bio, avatar: selectedSettingsAvatar };
      if (allUsers[currentUser.uid]) {
        allUsers[currentUser.uid] = { ...allUsers[currentUser.uid], fullName, nickname, bio, avatar: selectedSettingsAvatar };
      }
      updateNavbar(currentUser);
      renderHome();
      closeModal();
      showToast('Đã lưu cài đặt tài khoản!', 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== CHÍNH SÁCH RIÊNG TƯ & ĐIỀU KHOẢN DỊCH VỤ ĐẦY ĐỦ (V.1.5.0 APP UPGRADE) =====
let activeLegalTab = 'all';

function setTermsModalTab(tab) {
  activeLegalTab = tab || 'all';
  openTermsModal(activeLegalTab);
}

function openTermsModal(section = 'all') {
  activeLegalTab = ['all', 'privacy', 'terms'].includes(section) ? section : 'all';

  const privacySectionHtml = `
    <div style="background:linear-gradient(155deg,#F2FBF3,#E8F5E9);border:1.5px solid #A5D6A7;border-radius:10px;padding:12px 14px;margin-bottom:14px">
      <h4 style="color:#1B5E20;margin:0 0 8px;font-size:14.5px"><i class="fas fa-user-shield"></i> PHẦN I — CHÍNH SÁCH RIÊNG TƯ (PRIVACY POLICY)</h4>
      <p style="font-size:12.5px;color:#1E293B;margin-bottom:8px">Chính sách cập nhật theo bản chính thức <strong>V.1.5.0</strong> nhằm giải thích rõ cách <strong>RMClass Manager</strong> thu thập, lưu trữ Offline, cập nhật OTA và bảo vệ dữ liệu cá nhân trong phạm vi lớp học.</p>
      <ol style="padding-left:18px;display:flex;flex-direction:column;gap:7px;font-size:12.5px;line-height:1.6">
        <li><strong>Phạm vi thu thập thông tin:</strong> Hệ thống chỉ lưu trữ các thông tin phục vụ quản lý lớp học nội bộ, bao gồm: họ tên, email, mã học sinh, biệt danh, ảnh đại diện/khẩu hiệu, lớp học, tổ nhóm, chức vụ ban cán sự, điểm học tập, điểm trật tự, sơ đồ lớp, tin nhắn chat theo lớp, bài viết diễn đàn, video bài giảng YouTube/nhạc cộng đồng chia sẻ và lịch sử 11 minigame học đường.</li>
        <li><strong>Dữ liệu kỹ thuật &amp; Nhật ký bảo mật:</strong> Để bảo vệ tài khoản và chống truy cập trái phép, máy chủ ghi nhận tối đa 15 lần đăng nhập/thu hồi phiên gần nhất (<code>securityHistory</code>), địa chỉ IP kiểm tra bảo mật 3 lớp (<code>securityLogs</code>) và nhật ký quản trị (<code>adminAuditLogs</code>). Hệ thống không thu thập vị trí GPS, danh bạ hay micro/camera.</li>
        <li><strong>Mục đích sử dụng &amp; Cam kết phi thương mại:</strong> Dữ liệu chỉ dùng phục vụ học tập, thống kê lớp học nội bộ và hiển thị xếp hạng công bằng; tuyệt đối không bán, cho thuê, quảng cáo hay trao đổi với bên thứ ba.</li>
        <li><strong>Bảo mật mật khẩu &amp; Đặc quyền 3 lớp:</strong> Mật khẩu do Firebase Authentication quản lý và mã hóa một chiều (Admin/Dev không thể xem mật khẩu gốc). Các mã đặc quyền Giáo viên, Admin, Master được bảo vệ bằng HMAC-SHA256, PBKDF2-SHA512 (120.000 vòng) và khóa IP tạm 15 phút khi sai quá 5 lần.</li>
        <li><strong>Phân quyền truy cập dữ liệu theo vai trò:</strong> Học sinh xem điểm cá nhân và chat đúng lớp đã tham gia; Tổ trưởng xem điểm tổ mình và gửi báo cáo sai điểm; Lớp trưởng xem điểm trong lớp; Giáo viên quản lý lớp, nhập điểm &amp; xuất báo cáo; Modder điều hành lớp/môn/TK; chỉ Admin xem được nhật ký kiểm toán và điều chỉnh công tắc hệ thống.</li>
        <li><strong>Phiên đăng nhập &amp; Bộ nhớ Chạy Offline cục bộ (Mới V.1.5.0):</strong> Ứng dụng dùng Session Cookie bảo mật (<code>httpOnly</code>, <code>sameSite: 'lax'</code>). Khi người dùng bật <em>Chế độ Chạy Offline</em>, trình duyệt (<code>localStorage</code> theo UID &amp; Service Worker shell) sẽ giữ bản sao đọc cục bộ để dùng khi mất mạng; toàn bộ bộ nhớ đệm tài khoản này tự động bị xóa sạch ngay khi người dùng bấm <strong>Đăng xuất</strong> hoặc chọn <em>Xóa cache Offline</em>.</li>
        <li><strong>Thời hạn lưu trữ, Tệp xuất &amp; Cập nhật OTA Desktop App:</strong> Truyện Cười Long MX tự động xóa vĩnh viễn sau <strong>30 ngày</strong>; điểm 11 Minigame lưu theo tuần. Desktop App khi kiểm tra tệp <code>.json</code> OTA (<code>electron-updater</code> &amp; gói giao diện <code>ota-www</code> có xác thực SHA-256) chỉ tải giao diện ứng dụng mới từ nguồn đã cấu hình, hoàn toàn không đọc dữ liệu cá nhân ngoài phạm vi ứng dụng.</li>
        <li><strong>Quyền kiểm soát &amp; Xóa dữ liệu:</strong> Người dùng có toàn quyền chỉnh sửa hồ sơ, thu hồi phiên trên mọi thiết bị (<code>revoke-sessions</code>), tắt lưu trữ Offline, xóa cache thiết bị hoặc yêu cầu Admin xóa vĩnh viễn tài khoản khỏi hệ thống.</li>
      </ol>
    </div>
  `;

  const termsSectionHtml = `
    <div style="background:linear-gradient(155deg,#F0F7FF,#E6F0FD);border:1.5px solid #90CAF9;border-radius:10px;padding:12px 14px">
      <h4 style="color:#0D47A1;margin:0 0 8px;font-size:14.5px"><i class="fas fa-file-contract"></i> PHẦN II — ĐIỀU KHOẢN DỊCH VỤ (TERMS OF SERVICE)</h4>
      <p style="font-size:12.5px;color:#1E293B;margin-bottom:8px">Bằng việc tạo tài khoản, đăng nhập hoặc sử dụng Web, PWA hay Desktop App <strong>RMClass Manager</strong>, bạn đồng ý tuân thủ 10 điều khoản dịch vụ sau:</p>
      <ol style="padding-left:18px;display:flex;flex-direction:column;gap:7px;font-size:12.5px;line-height:1.6">
        <li><strong>Chấp thuận điều khoản (Hiệu lực V.1.5.0):</strong> Khi đăng ký hoặc tiếp tục sử dụng từ phiên bản chính thức <strong>V.1.5.0 APP UPGRADE</strong> (06/12/2026), bạn xác nhận đã đọc kỹ và chấp thuận toàn bộ Chính sách Riêng tư và Điều khoản Dịch vụ cập nhật này.</li>
        <li><strong>Tuyên bố miễn trừ về SMAS &amp; Phúc khảo (Bắt buộc):</strong> Toàn bộ bảng điểm, điểm trung bình, xếp loại hiển thị trên trang web cũng như trong tệp Excel (<code>.xlsx</code>), Word (<code>.doc</code>) và bản in đều tuân theo quy định: <em>"Điểm số hiện thị ở đây ko liên quan đến SMAS, vui lòng không sử dụng để phúc khảo trong bất kì trường hợp nào!"</em>. Hệ thống chỉ là sổ tay ghi chú học tập tham khảo cá nhân, không phải sổ điểm chính thức của nhà trường hay hệ thống SMAS.</li>
        <li><strong>Định danh trung thực &amp; Giữ bí mật truy cập:</strong> Người dùng đăng ký đúng họ tên thật, tự bảo vệ mật khẩu và giữ bí mật <strong>Mã lớp</strong>; nghiêm cấm mạo danh, tiết lộ mã lớp ra ngoài hoặc cố tình thử dò mã đặc quyền Giáo viên/Admin.</li>
        <li><strong>Quy định nhập điểm, Xếp hạng công bằng &amp; Ban cán sự:</strong> Học sinh chỉ nhập điểm trung thực vào các ô trống của chính mình (nếu Admin mở công tắc cho phép). Hệ thống áp dụng thuật toán xếp hạng tuần Bayesian công bằng theo độ ổn định nhiều đầu điểm. Tổ trưởng, Lớp trưởng, Lớp phó, Bí thư chịu trách nhiệm công tâm khi báo cáo sai điểm và chấm trật tự (Thứ 6 → Thứ 5, gốc 100đ/tuần).</li>
        <li><strong>Chuẩn mực cộng đồng, Video Bài Giảng &amp; Phòng Nhạc:</strong> Chat theo lớp đã tham gia, Forum, Avatar, Long MX, Video Bài Giảng YouTube và Nhạc cộng đồng phải lành mạnh, đúng thuần phong mỹ tục và phục vụ học tập; nghiêm cấm spam, xúc phạm thầy cô/bạn bè hoặc chia sẻ link độc hại, vi phạm bản quyền.</li>
        <li><strong>Quy định Sân chơi Giải trí &amp; 11 Minigame cuối tuần:</strong> 11 Minigame (Toán, KHTN, Tiếng Anh, Ngữ văn, Lịch sử, Địa lý, Tin học, GDCD, Công nghệ, Vẽ, Âm nhạc) mở cố định vào <strong>Thứ 7 &amp; Chủ Nhật hàng tuần</strong> theo giờ Việt Nam; nghiêm cấm dùng bot, tool tự động hoặc can thiệp token để gian lận Bảng Vàng.</li>
        <li><strong>Trách nhiệm thiết bị khi dùng Chế độ Offline &amp; Tệp xuất:</strong> Không tự ý phát tán danh sách điểm, email bạn học từ tệp Excel/Word hoặc ảnh chụp ra ngoài lớp. Khi sử dụng máy tính dùng chung ở trường/quán, hãy <strong>Đăng xuất</strong> và xóa cache Offline trước khi rời máy để bảo vệ thông tin cá nhân.</li>
        <li><strong>Quyền điều hành, Bảo trì &amp; Cập nhật OTA App tự động:</strong> Admin có quyền kích hoạt <em>Chế độ Bảo trì toàn trang</em>, khóa Chat/Forum/Tự nhập điểm hoặc khóa cổng tạo TK đặc quyền bất cứ lúc nào khi cần bảo trì hoặc xử lý sự cố. Desktop App sẽ tự kiểm tra tệp <code>.json</code> và cập nhật giao diện OTA từ máy chủ/kho phát hành chính thức nhằm vá lỗi và đồng bộ tính năng mới nhất.</li>
        <li><strong>Khuyến khích báo lỗi &amp; Cấm khai thác lỗ hổng:</strong> Người dùng được hoan nghênh phản ánh lỗi tại mục <strong>Báo lỗi</strong> trên Forum; nghiêm cấm khai thác lỗi kỹ thuật để sửa điểm hoặc truy cập dữ liệu trái phép.</li>
        <li><strong>Giới hạn trách nhiệm hạ tầng &amp; Sửa đổi điều khoản:</strong> Hệ thống phát triển phi lợi nhuận phục vụ học đường; đội ngũ luôn cố gắng duy trì độ ổn định, chế độ chạy Offline dự phòng và công cụ <strong>Sửa lỗi nhanh</strong> nhưng không chịu trách nhiệm pháp lý nếu gián đoạn phát sinh từ mạng Internet hoặc dịch vụ hạ tầng bên thứ ba. Điều khoản có thể được điều chỉnh theo từng bản nâng cấp và có hiệu lực ngay khi phát hành.</li>
      </ol>
    </div>
  `;

  const shownHtml =
    activeLegalTab === 'privacy'
      ? privacySectionHtml
      : activeLegalTab === 'terms'
        ? termsSectionHtml
        : privacySectionHtml + termsSectionHtml;

  openModal(`
    <div class="modal-title"><i class="fas fa-balance-scale"></i> Chính Sách Riêng Tư &amp; Điều Khoản Dịch Vụ</div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="subject-pill ${activeLegalTab === 'all' ? 'active' : ''}" onclick="setTermsModalTab('all')">${rmIcon('book', 13)} Toàn bộ (18 điều)</button>
        <button type="button" class="subject-pill ${activeLegalTab === 'privacy' ? 'active' : ''}" onclick="setTermsModalTab('privacy')">${rmIcon('lock', 13)} Chính sách Riêng tư (8 điều)</button>
        <button type="button" class="subject-pill ${activeLegalTab === 'terms' ? 'active' : ''}" onclick="setTermsModalTab('terms')">${rmIcon('file', 13)} Điều khoản Dịch vụ (10 điều)</button>
      </div>
      <span class="version-pill-dark">V.1.5.0 (App Upgrade)</span>
    </div>
    <div style="max-height:60vh;overflow-y:auto;padding-right:6px">
      ${shownHtml}
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal()"><i class="fas fa-check"></i> Tôi đã đọc &amp; Đồng ý</button>
    </div>
  `);
}

function openAboutPreviewModal() {
  openModal(`
    <div class="modal-title"><img src="/icons/icon-192.png" alt="RMClass" class="rm-logo-img rm-logo-sm"/> Giới thiệu RMClass Manager</div>
    <div style="font-size:13.5px;line-height:1.6;color:var(--text)">
      <p style="margin-bottom:10px"><strong>RMClass Manager</strong> (<em>Raumania Class Manager</em>) — <span class="version-pill-dark">V.1.5.0</span> là hệ thống quản lý lớp học đa nền tảng chạy được Offline (Web, PWA Mobile &amp; Desktop App Bundled + OTA tự cập nhật) dành cho học sinh, ban cán sự, giáo viên và quản trị viên.</p>
      <div style="background:var(--card-surface);border:1.5px solid #C8DDF4;padding:10px 12px;border-radius:8px;margin-bottom:10px">
        <div style="font-weight:700;color:var(--primary-dark);margin-bottom:6px">${rmIcon('code', 14)} Dev Team:</div>
        <div>• Leader Dev: <strong>Raumania Le^</strong></div>
        <div>• Thanks to (Testers): <strong>Nguyễn Kim Đức Huy (Leader tester)</strong>, Lê Tiến Trọng, Diệp Bảo Long, Nguyễn Trần Bảo Nguyên, Nguyễn Thị Bảo Hân, Phan Bá Cường, Đỗ Tiến Đạt</div>
        <div>• Script and Fix Bug: <strong>Antigravity models</strong></div>
      </div>
      <div style="background:#E8F5E9;border:1px solid #C8E6C9;padding:10px 12px;border-radius:8px;color:#1B5E20;font-size:12.5px;margin-bottom:10px">
        <strong>${rmIcon('lock', 13)} Chính sách Riêng tư &amp; Điều khoản Dịch vụ:</strong> Dữ liệu bảo mật 3 lớp, phục vụ học tập nội bộ; điểm số không liên quan đến SMAS và không sử dụng để phúc khảo.
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
          <button type="button" class="btn-success btn-sm" onclick="openTermsModal('privacy')">Chính sách Riêng tư</button>
          <button type="button" class="btn-primary btn-sm" onclick="openTermsModal('terms')">Điều khoản Dịch vụ</button>
        </div>
      </div>
      <button type="button" class="btn-secondary btn-sm w-full" style="justify-content:center;border-color:#E53935;color:#C62828;background:#FFF5F5" onclick="openSpecialThanksModal()">
        <i class="fas fa-heart"></i> Xem Lời Tri Ân (Special Thanks To)
      </button>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

function openSpecialThanksModal() {
  openModal(`
    <div class="modal-title" style="color:#BF360C"><i class="fas fa-heart" style="color:#E53935"></i> Special Thanks To — Lời Cảm Ơn Đặc Biệt</div>
    <p class="text-muted" style="margin-bottom:14px">
      Xin trân trọng gửi lời tri ân sâu sắc tới những thầy cô đã đồng hành, góp ý tưởng và truyền cảm hứng cho sự ra đời của <strong>RMClass Manager</strong>:
    </p>
    <div class="thanks-grid" style="grid-template-columns:1fr">
      <div class="thanks-item">
        <div class="thanks-avatar">${rmIconBadge('heart', 'coral', 22)}</div>
        <div>
          <div class="thanks-name">Cô Trịnh Thị Thu Thủy</div>
          <div class="thanks-role">GVCN 9/6 • Góp ý tưởng</div>
        </div>
      </div>
      <div class="thanks-item thanks-inspire">
        <div class="thanks-avatar">${rmIconBadge('sparkles', 'amber', 22)}</div>
        <div>
          <div class="thanks-name">Cô Phan Thị Hải Yến</div>
          <div class="thanks-role">Người truyền cảm hứng</div>
        </div>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal()"><i class="fas fa-check"></i> Đóng</button>
    </div>
  `);
}

// ===== CÔNG CỤ SỬA LỖI NHANH (SELF-HEAL) =====
function openQuickFixModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-wrench"></i> Công Cụ Sửa Lỗi Nhanh</div>
    <p class="text-muted">Nếu gặp lỗi hiển thị, lag chat, chưa thấy dữ liệu mới hoặc kẹt phiên đăng nhập, hãy bấm các công cụ sửa nhanh bên dưới:</p>
    <div id="quick-fix-status" style="margin-top:10px;font-size:13px"></div>
    <div class="quick-fix-list">
      <div class="quick-fix-item">
        <div>
          <strong>1. Kiểm tra kết nối Server &amp; Firebase</strong>
          <small>Kiểm tra máy chủ và độ trễ phản hồi hiện tại</small>
        </div>
        <button class="btn-secondary btn-sm" onclick="quickFixCheckHealth()"><i class="fas fa-heartbeat"></i> Kiểm tra</button>
      </div>
      <div class="quick-fix-item">
        <div>
          <strong>2. Đồng bộ lại toàn bộ dữ liệu lớp</strong>
          <small>Tải mới danh sách lớp, học sinh, môn học không cần F5</small>
        </div>
        <button class="btn-primary btn-sm" onclick="quickFixReloadData()"><i class="fas fa-sync-alt"></i> Đồng bộ</button>
      </div>
      <div class="quick-fix-item">
        <div>
          <strong>3. Kết nối lại Chat &amp; Realtime</strong>
          <small>Khắc phục lỗi khung chat đứng hoặc bảng điểm chưa tự nhảy</small>
        </div>
        <button class="btn-success btn-sm" onclick="quickFixReconnectRealtime()"><i class="fas fa-plug"></i> Kết nối lại</button>
      </div>
      <div class="quick-fix-item">
        <div>
          <strong>4. Khôi phục phiên đăng nhập &amp; Xóa cache tạm</strong>
          <small>Làm mới session từ Firebase Auth nếu bị lỗi quyền 401/403</small>
        </div>
        <button class="btn-secondary btn-sm" onclick="quickFixRecoverSession()"><i class="fas fa-key"></i> Khôi phục</button>
      </div>
      <div class="quick-fix-item">
        <div>
          <strong>5. Cấu hình Chạy Offline &amp; Đồng bộ dữ liệu</strong>
          <small>Tùy chỉnh lưu bản sao đọc khi mất mạng và kiểm tra bộ nhớ tạm</small>
        </div>
        <button class="btn-primary btn-sm" onclick="closeModal(); openOfflineConfigModal()">${rmIcon('offline', 13)} Cấu hình</button>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn-danger btn-sm" onclick="quickFixHardReset()"><i class="fas fa-redo"></i> Tải lại toàn trang (Hard Refresh)</button>
      <button class="btn-secondary btn-sm" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

async function quickFixCheckHealth() {
  const statusEl = document.getElementById('quick-fix-status');
  if (statusEl) statusEl.innerHTML = `<span class="badge badge-warning">${rmIcon('refresh', 12)} Đang kiểm tra kết nối...</span>`;
  const start = performance.now();
  try {
    const res = await apiCall('/api/health');
    const ms = Math.round(performance.now() - start);
    const fbOk = Boolean(firebaseApp && firebaseAuth && firebaseDb);
    if (res.success && fbOk) {
      statusEl.innerHTML = `<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Server (${ms}ms) &amp; Firebase Realtime hoạt động bình thường! (${escapeHtml(res.version)})</div>`;
    } else {
      statusEl.innerHTML = `<div class="error-msg" style="margin:0">${rmIcon('warning', 15)} Kết nối chưa đầy đủ (Server: ${res.success ? 'OK' : 'Lỗi'}, Firebase: ${fbOk ? 'OK' : 'Chưa sẵn sàng'}).</div>`;
    }
  } catch {
    if (statusEl) statusEl.innerHTML = `<div class="error-msg" style="margin:0">${rmIcon('cross', 15)} Không kết nối được tới máy chủ! Hãy kiểm tra mạng hoặc tải lại trang.</div>`;
  }
}

async function quickFixReloadData() {
  const statusEl = document.getElementById('quick-fix-status');
  try {
    await loadGlobalData();
    navigateTo(currentPageName || 'home');
    if (statusEl) statusEl.innerHTML = `<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Đã tải mới dữ liệu lớp học, thành viên &amp; môn học!</div>`;
    showToast('Đã đồng bộ lại dữ liệu!', 'success');
  } catch {
    if (statusEl) statusEl.innerHTML = `<div class="error-msg" style="margin:0">${rmIcon('cross', 15)} Không thể đồng bộ dữ liệu!</div>`;
  }
}

function quickFixReconnectRealtime() {
  const statusEl = document.getElementById('quick-fix-status');
  try {
    if (firebaseDb) {
      firebaseDb.goOffline();
      setTimeout(() => {
        firebaseDb.goOnline();
        if (currentPageName === 'chat' && typeof loadClassChat === 'function') loadClassChat();
        if (currentPageName === 'grades' && typeof loadStudentGrades === 'function') loadStudentGrades();
        if (currentPageName === 'conduct' && typeof loadConductForClass === 'function') loadConductForClass();
        if (currentPageName === 'seating' && typeof loadSeatingMap === 'function') loadSeatingMap();
        if (currentPageName === 'home') renderAnnouncementAndHonorBoards();
      }, 250);
    }
    if (statusEl) statusEl.innerHTML = `<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Đã khởi động lại luồng kết nối thời gian thực!</div>`;
    showToast('Đã kết nối lại Realtime!', 'success');
  } catch {
    if (statusEl) statusEl.innerHTML = `<div class="error-msg" style="margin:0">${rmIcon('cross', 15)} Lỗi kết nối lại Realtime!</div>`;
  }
}

async function quickFixRecoverSession() {
  const statusEl = document.getElementById('quick-fix-status');
  try {
    if (firebaseAuth && firebaseAuth.currentUser) {
      const idToken = await firebaseAuth.currentUser.getIdToken(true);
      const rememberMe = localStorage.getItem('rememberLogin') !== '0';
      const res = await apiCall('/api/auth/verify-token', 'POST', { idToken, rememberMe });
      if (res.success && res.user) {
        currentUser = res.user;
        updateNavbar(currentUser);
        await loadGlobalData();
        if (statusEl) statusEl.innerHTML = `<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Đã làm mới phiên đăng nhập thành công!</div>`;
        showToast('Khôi phục phiên đăng nhập thành công!', 'success');
        return;
      }
    }
    if (statusEl) statusEl.innerHTML = `<div class="error-msg" style="margin:0">${rmIcon('warning', 15)} Không tìm thấy tài khoản đang lưu. Vui lòng đăng nhập lại.</div>`;
  } catch {
    if (statusEl) statusEl.innerHTML = `<div class="error-msg" style="margin:0">${rmIcon('cross', 15)} Lỗi khôi phục phiên đăng nhập!</div>`;
  }
}

function quickFixHardReset() {
  try {
    sessionStorage.clear();
  } catch {}
  window.location.href = '/';
}

// ===== UPDATE LOG KÈM CHỦ ĐỀ (ĐẦY ĐỦ TỪ LÚC BẮT ĐẦU DỰ ÁN) =====
const DEFAULT_UPDATE_LOGS = [
  {
    version: 'V.1.5.0 (App Upgrade)',
    topic: 'Cấu hình Chạy Offline cho Web, Desktop App gói sẵn giao diện tự cập nhật OTA (.json) & Điều chỉnh Terms',
    date: '06/12/2026',
    changes: '• Thêm động cơ & Cấu hình Chạy Offline cho Web/PWA (public/js/offline.js + mở rộng sw.js precache toàn bộ SPA & CDN thiết yếu): lưu bản sao dữ liệu lớp học, bảng điểm, sơ đồ, trật tự, Long MX và tự đồng bộ khi có mạng trở lại.\n• Nâng cấp toàn bộ kiến trúc Desktop App (desktop-app/) theo mô hình Bundled Offline + OTA Auto-Update: đóng gói sẵn toàn bộ giao diện Web trong www/ kết hợp Local Server & API Proxy giúp mở App chạy ngay không cần mạng; tích hợp cả electron-updater lẫn OTA kiểm tra file /ota/version.json + /ota/web-bundle.json (SHA-256) tự tải đè bản mới & khởi động lại.\n• Điều chỉnh hoàn chỉnh Chính sách Riêng tư (8 điều) & Điều khoản Dịch vụ (10 điều) lên phiên bản V.1.5.0 bao gồm Offline Storage, OTA App, 11 Minigame, Video Bài Giảng YouTube và Xếp hạng Bayesian.\n• Khắc phục triệt để lỗi CSS làm kẹt màn hình Bảo trì & nâng z-index để hộp thoại Đăng nhập Admin luôn hiển thị phía trên.'
  },
  {
    version: 'Release 1.4.5 (Minigame Expansion)',
    topic: 'Bổ sung 8 Minigame môn học mới: Văn, Sử, Địa, Tin, GDCD, Công nghệ, Vẽ & Âm nhạc (Tổng 11 môn)',
    date: '06/12/2026',
    changes: '• Mở rộng sân chơi Minigame cuối tuần (Thứ 7 – Chủ Nhật) thêm 8 bộ môn mới: Chinh Phục Ngữ Văn, Dòng Chảy Lịch Sử, Khám Phá Địa Lý, Đấu Trường Tin Học, Công Dân Gương Mẫu (GDCD), Sáng Tạo Công Nghệ, Sắc Màu Mĩ Thuật (Vẽ) và Giai Điệu Âm Nhạc.\n• Mỗi môn tích hợp ngân hàng 16–17 câu hỏi chuẩn kiến thức, bốc ngẫu nhiên 8 câu/lượt + trộn đáp án chống gian lận + giải thích chi tiết và Bảng Vàng riêng từng môn.\n• Bổ sung Icon Vector duotone thiết kế riêng cho từng môn trong icons.js cùng thanh lọc nhanh theo nhóm môn (Tự nhiên/Anh, Xã hội, Tin/Công nghệ, Nghệ thuật).'
  },
  {
    version: 'Release 1.4.4 (Web Patch)',
    topic: 'Xếp hạng công bằng Bayesian, 4 Mục Chính tinh gọn, Video Bài Giảng YouTube, Bảo trì toàn Web & Chat đúng lớp',
    date: '06/12/2026',
    changes: '• Sửa thuật toán Xếp hạng tuần bằng công thức Bayesian Weighted Score ((Tổng điểm + 5×7.0) ÷ (Số điểm + 5)) giúp học sinh có nhiều điểm ổn định (VD: 24 con điểm TB 9.3) xếp hạng công bằng hơn so với chỉ 1 con điểm 10.\n• Sửa lỗi ô tìm kiếm học sinh trong Quản lý chỉ gõ được 1 ký tự mỗi lần (giữ nguyên DOM thanh tìm kiếm khi lọc bảng).\n• Bổ sung trang thông báo riêng cho từng công tắc Admin khi tắt/khóa (Khóa Chat, Khóa Forum, Khóa Cổng ĐK Giáo viên/Admin, Tắt HS tự nhập điểm) và màn hình Bảo trì toàn trang real-time cho người dùng thường khi bật Chế độ Bảo trì.\n• Re-design lại toàn bộ bộ Icon Vector SVG đa sắc sắc nét hơn và tinh gọn toàn bộ web thành 4 Mục Chính: (1) Học tập, (2) Lớp học, (3) Cộng đồng, (4) Giải trí.\n• Ra mắt mục Video Bài Giảng Hay từ YouTube (Admin và người dùng cùng đóng góp theo môn học & khối lớp).\n• Nghe nhạc học đường loại bỏ toàn bộ nhạc AI tạo sẵn, giữ phát file MP3/M4A từ máy & link cộng đồng.\n• Khung Chat khóa chặt theo lớp mà thành viên tham gia; cập nhật mục Thanks to đội ngũ Tester mới.'
  },
  {
    version: 'Release 1.4.3 (Icon Patch)',
    topic: 'Thiết kế hệ thống Icon Vector đa sắc đồng bộ toàn Web & giảm emoji tối đa',
    date: '06/12/2026',
    changes: '• Xây dựng thư viện Icon SVG đa sắc (public/js/icons.js) đồng bộ theo từng chức năng: Bảng điểm, Trật tự, Sơ đồ lớp, Chat, Forum, Long MX, Phòng Nhạc, Minigame Toán–KHTN–T.Anh, Cài App, Vai trò tài khoản và Toast thông báo.\n• Thay thế toàn bộ nút lưới Trang chủ Mobile, Drawer Mobile, Stat Cards, Giới thiệu, Avatar mẫu, Sơ đồ lớp (Bảng đen, Bục giảng, Ghế ngồi), Quản lý Admin và Trạng thái Đạt/Chưa đạt từ emoji hệ thống sang Icon Vector đồng nhất.\n• Làm sạch các thẻ select dropdown và thông báo xác thực để giao diện sắc nét, chuyên nghiệp trên cả PC & Mobile App.'
  },
  {
    version: 'Release 1.4.2 (App Patch)',
    topic: 'Luôn hiện nút Cài App mọi trình duyệt & Thêm Phòng Nghe Nhạc Học Đường bền vững',
    date: '06/12/2026',
    changes: '• Sửa lỗi ẩn nút Cài App trên trình duyệt nội bộ Messenger/Zalo/Chrome: nút Cài App nay luôn hiển thị trên thanh điều hướng, lối tắt Trang chủ Mobile & Drawer, kèm tự động nhận diện In-App Browser & nút Copy link mở bằng Chrome/Safari.\n• Thêm Phòng Nghe Nhạc Học Đường (tab Nghe nhạc trong Giải trí + nút nhạc trên thanh điều hướng): 6 giai điệu Lo-Fi/Piano/Guitar/Pomodoro tạo âm thanh trực tiếp không lo lỗi mạng, hỗ trợ mở file MP3/M4A từ máy cá nhân, chia sẻ link audio/YouTube của lớp, hẹn giờ tắt nhạc & trình phát Mini nổi tiếp tục phát xuyên suốt khi chuyển trang.'
  },
  {
    version: 'Release 1.4.1',
    topic: 'Đồng bộ Logo RMClass chính thức thay toàn bộ biểu tượng mặc định trên Web & App',
    date: '06/12/2026',
    changes: '• Thay thế biểu tượng emoji mặc định bằng Logo RMClass Manager đồ họa sắc nét trên thanh điều hướng (Navbar), màn hình tải, thẻ đăng nhập, trang Giới thiệu, chân trang Footer, trang 404 và màn hình dự phòng mất mạng.'
  },
  {
    version: 'Release 1.4.0 (App Update)',
    topic: 'Giữ Web & Biến thành App đa nền tảng (PWA cài trực tiếp PC/Mobile + Desktop App Electron kiểu Discord)',
    date: '06/12/2026',
    changes: '• Ra mắt chế độ Ứng dụng PWA (manifest.json, Service Worker network-first không cache API, bộ icon RM 192px/512px/SVG, màn hình offline dự phòng & nút Cài App ngay trên Web/Mobile Drawer).\n• Bổ sung vỏ Desktop App kiểu Discord trong thư mục desktop-app/ (Electron + electron-builder): tải trực tiếp URL Web Railway để tự động cập nhật như Discord, System Tray thu gọn khay hệ thống, lưu Excel/Word qua hộp thoại native OS, hỗ trợ đóng gói file .exe.\n• Hỗ trợ Deep Link shortcut mở nhanh Bảng điểm, Sơ đồ lớp, Giải trí Long MX ngay từ icon ứng dụng.'
  },
  {
    version: 'Release 1.3.2 (Term Patch)',
    topic: 'Chính sách Riêng tư & Điều khoản Dịch vụ đầy đủ, cập nhật cảnh báo SMAS mới',
    date: '06/12/2026',
    changes: '• Thay thế toàn bộ mục Điều khoản & Cam kết cũ bằng hệ thống Chính sách Riêng tư (8 điều: dữ liệu thu thập, nhật ký bảo mật, phân quyền vai trò, lưu trữ 30 ngày & quyền kiểm soát tài khoản) và Điều khoản Dịch vụ (10 điều đầy đủ).\n• Thay đổi thông báo cảnh báo ở bảng điểm, nhập điểm nhanh và toàn bộ tệp Excel/Word xuất ra thành: "Điểm số hiện thị ở đây ko liên quan đến SMAS, vui lòng không sử dụng để phúc khảo trong bất kì trường hợp nào!".'
  },
  {
    version: 'Release 1.3.1 (Entertainment Patch)',
    topic: 'Long MX hàng tuần (xóa sau 30 ngày), 3 Minigame T7–CN, UI Giáo viên/Admin & Xuất Excel/Word mới',
    date: '06/12/2026',
    changes: '• Truyện Cười Long MX tự động phát hành ngẫu nhiên 1 số mới vào mỗi tuần (Thứ 2) và tự động xóa các số cũ sau 30 ngày (kèm đồng hồ đếm ngược ngày lưu trữ).\n• Thêm 3 Minigame cuối tuần mở cố định vào Thứ 7 & Chủ Nhật hàng tuần (theo giờ VN): Giải Toán Thần Tốc, Thử Thách KHTN (Lý–Hóa–Sinh) và Đấu Trường Tiếng Anh, kèm Bảng Vàng cuối tuần & giải thích chi tiết từng câu.\n• Tối ưu khu vực Quản lý (bảng điều khiển đầu trang theo vai trò, công tắc bật/tắt Admin real-time, thao tác hàng loạt tài khoản, lọc lớp/sắp xếp nhanh, sửa bộ lọc HS & bổ sung thanh tiến độ nhập điểm trực quan cho Giáo viên).\n• Cải tiến toàn diện tính năng Xuất Excel (.xlsx) & Word (.doc): thêm cửa sổ tùy chọn phạm vi/nội dung trước khi xuất; căn độ rộng cột & gộp tiêu đề trong Excel kèm sheet Thống kê lớp, môn Đạt/Chưa đạt, số thực 0.0 & Autofilter; nâng cấp file Word khổ A4 chuẩn hành chính, an toàn HTML, bảng Đạt/Chưa đạt tách biệt, chữ ký GVCN/PHHS và thêm Xuất Word tổng hợp cả lớp.'
  },
  {
    version: 'Release 1.3.0 (Web New Design)',
    topic: 'Giao diện học đường mới sắc màu, Mobile App riêng, Bảo mật toàn diện & Truyện Cười Long MX',
    date: '06/12/2026',
    changes: '• Điều chỉnh toàn bộ tông màu học đường rực rỡ hơn (hạn chế nền trắng đơn điệu), họa tiết vở ô ly & dụng cụ học tập.\n• Thêm nút Đăng nhập / Tạo tài khoản ngay góc trên bên phải thanh điều hướng khi chưa đăng nhập.\n• Thiết kế giao diện Mobile App riêng biệt (Bottom Navigation Bar 5 nút, Drawer "Thêm" & Grid lối tắt trên Trang chủ).\n• Nâng cấp Bảo mật Tài khoản toàn diện (lịch sử đăng nhập, đo độ mạnh mật khẩu, thu hồi phiên / đăng xuất mọi thiết bị) và Quản trị Admin (tạo nhanh TK, bộ lọc trạng thái, khóa kèm lý do, khóa Chat/Forum, Chế độ bảo trì, Nhật ký thao tác quản trị).\n• Tóm gọn Update Log, đổi tên Devlog thành Dev Team, ẩn Special Thanks To vào nút bấm riêng.\n• Thêm góc Giải Trí ở Trang chủ kèm trang Truyện Cười Long MX (truyện có sẵn, kể ngẫu nhiên, thả Haha & đóng góp truyện).'
  },
  {
    version: 'Release 1.2.2 (Class Patch)',
    topic: 'Tối ưu Sơ đồ lớp 2 dãy & Bảng đen trực quan trên Mobile',
    date: '04/12/2026',
    changes: '• Sửa triệt để lỗi sơ đồ bị xếp chồng dọc, mất chữ bên trái và mất bảng lớp học trên điện thoại.\n• Thiết kế khung Bảng đen / Màn chiếu & Bục giảng trải đều phía trên 2 dãy (Dãy 1 Trái | Lối đi | Dãy 2 Phải) nằm song song rõ ràng.\n• Bổ sung 4 chế độ xem linh hoạt ngay trên Sơ đồ lớp: Thu gọn 2 dãy (mặc định vừa màn hình di động), Cả 2 dãy (chi tiết), Chỉ Dãy 1, Chỉ Dãy 2.\n• Sửa lỗi chồng chữ H1-C1 lên avatar trong ô ghế; bấm vào ghế khi thu gọn sẽ tự cuộn xuống bảng gán chỗ hoặc mở cửa sổ thông tin học sinh.'
  },
  {
    version: 'Release 1.2.1 (Paper Patch)',
    topic: 'Cập nhật Chính sách & Bổ sung 12 điều khoản sử dụng mới (Tổng 18 điều khoản)',
    date: '04/12/2026',
    changes: '• Mở rộng Chính sách, Điều khoản & Thỏa thuận sử dụng từ 6 lên đầy đủ 18 điều khoản.\n• Bổ sung quy định chi tiết về định danh tài khoản, biệt danh & đổi tên Admin, bảo mật mã lớp & mã đặc quyền 3 lớp, trách nhiệm Ban cán sự, kiểm duyệt nội dung/hình ảnh Forum & Avatar, chu kỳ điểm trật tự Thứ 6 → Thứ 5, bảo mật xuất tệp, cửa sổ xác nhận xóa vĩnh viễn và khuyến khích báo cáo bugs.'
  },
  {
    version: 'Release 1.2.1 (Thanks Patch)',
    topic: 'Special Thanks To — Tri ân Cô Trịnh Thị Thu Thủy & Cô Phan Thị Hải Yến',
    date: '04/12/2026',
    changes: '• Thêm mục Special Thanks To nổi bật trên trang Giới thiệu và cửa sổ xem trước Giới thiệu để gửi lời tri ân tới:\n  - Cô Trịnh Thị Thu Thủy (GVCN 9/6, Góp ý tưởng)\n  - Cô Phan Thị Hải Yến (Người truyền cảm hứng).'
  },
  {
    version: 'Release 1.2.0',
    topic: 'Bản Phát Hành Chính Thức — Tổng hợp các bản vá, Cửa sổ xác nhận & Kênh báo cáo Bugs',
    date: '04/12/2026',
    changes: '• Chính thức phát hành bản Release 1.2.0 sau khi hoàn tất kiểm thử toàn bộ hệ thống và áp dụng đầy đủ các bản vá từ Demo → Beta → Pre-release.\n• Hiển thị Thông báo Release toàn thể ở Trang chủ và mở chuyên mục Báo lỗi (Bug Report) ngay trên Forum để mọi thành viên cùng đóng góp báo cáo lỗi nếu phát sinh.\n• Thay thế toàn bộ hộp thoại xác nhận mặc định bằng hệ thống cửa sổ xác nhận trực quan và an toàn (đặc biệt cửa sổ Xóa lớp có xem trước tác động, tự động gỡ classId học sinh và tùy chọn dọn dữ liệu điểm/trật tự/chat).\n• Nâng cấp cảnh báo 2 lớp trước khi xóa vĩnh viễn lớp học, môn học, tài khoản hoặc reset dữ liệu toàn lớp.'
  },
  {
    version: 'New function 1.1.5',
    topic: 'Tổ trưởng kiểm tra điểm tổ viên & Báo cáo sai điểm gửi Lớp trưởng trở lên',
    date: '04/12/2026',
    changes: '• Tổ trưởng khi xem Bảng điểm được gợi ý nhanh danh sách các thành viên trong tổ để kiểm tra và đối chiếu từng con điểm đã nhập.\n• Bổ sung nút "Báo cáo sai điểm" (trên thanh thông tin & từng dòng môn học), tự điền cột điểm hiện tại để Tổ trưởng gửi chi tiết sai lệch.\n• Thông báo báo cáo được gửi real-time tới Lớp trưởng, Giáo viên, Modder và Admin qua chuông thông báo trên thanh điều hướng, thông báo nổi (Toast) và Bảng Báo Cáo Sai Điểm ở Trang chủ.\n• Lớp trưởng trở lên có thể bấm nhảy thẳng tới bảng điểm học sinh liên quan, đánh dấu "Đã xử lý" hoặc "Bỏ qua".'
  },
  {
    version: 'Account patch 1.1.1',
    topic: 'Chức năng Đổi tên tài khoản cho Admin & Tự đặt biệt danh cho toàn bộ tài khoản',
    date: '04/12/2026',
    changes: '• Thêm tính năng Đổi tên tài khoản cho riêng Admin (áp dụng cho mọi tài khoản Học sinh, Giáo viên, Modder và Admin kể cả bản thân) tại Quản lý → Tài khoản và Tools Admin, đồng bộ cả Firebase Auth displayName.\n• Thêm tính năng Tự đặt biệt danh cho toàn bộ tài khoản (Học sinh, Giáo viên, Modder, Admin) ngay trong Cài đặt tài khoản và hiển thị đồng bộ trên thanh điều hướng, bảng điểm, chat lớp, forum và điểm trật tự.'
  },
  {
    version: 'Pre-release 1.1.0',
    topic: 'Đổi mật khẩu tài khoản, Mã tham gia lớp bảo mật & Sửa triệt để giao diện Mobile',
    date: '04/12/2026',
    changes: '• Thêm tính năng đổi mật khẩu (xác thực mật khẩu cũ) ngay trong Cài đặt tài khoản cho mọi người dùng.\n• Khi tạo lớp tự sinh Mã lớp bảo mật (lưu tách biệt chỉ Giáo viên/Modder/Admin mới thấy); học sinh nhập mã để tự vào lớp, đồng thời vẫn giữ cách Giáo viên thêm học sinh.\n• Sửa triệt để lỗi bảng dữ liệu bị tràn gây co màn hình trên điện thoại (bọc table-responsive, khóa tràn viewport).\n• Thiết kế lại thanh điều hướng 2 tầng, tab quản lý, thẻ thông tin và chân trang cho thiết bị di động.'
  },
  {
    version: 'Pre-release 1.0.2',
    topic: 'Đăng ảnh Forum, Vai trò Modder, Chuyển Gán quyền về Tools Admin & Trang trí màu sắc',
    date: '04/12/2026',
    changes: '• Thêm chức năng đăng hình ảnh lên Forum (tải ảnh nén tự động hoặc link HTTPS, xem trước & phóng to ảnh).\n• Bỏ vai trò Admin trong gán quyền, thay bằng vai trò Modder dưới quyền Admin (nhiều quyền hơn Giáo viên, không gán được quyền Admin).\n• Chuyển chức năng Gán quyền tài khoản (Học sinh / Giáo viên / Modder) vào riêng Tools Admin.\n• Trang trí thêm sắc độ màu học đường cho các thẻ, bảng biểu sọc xen kẽ và nền để giảm vùng trắng đơn điệu.'
  },
  {
    version: 'pre-release 1.0.1 (Security Patch)',
    topic: 'Ẩn mã đặc quyền & Triển khai Bảo mật 3 lớp',
    date: '04/12/2026',
    changes: '• Gỡ bỏ hoàn toàn mã xác thực Admin/Giáo viên dạng chữ rõ khỏi mã nguồn và tài liệu hướng dẫn.\n• Áp dụng bảo mật 3 lớp: (1) Băm đa tầng HMAC-SHA256 + PBKDF2-SHA512 120.000 vòng + timingSafeEqual, (2) Chống brute-force khóa IP 15 phút khi sai 5 lần kèm độ trễ ngẫu nhiên, (3) Cổng khóa đăng ký đặc quyền & Nhật ký cảnh báo bảo mật.'
  },
  {
    version: 'pre-release 1.0.1',
    topic: 'Hoàn thiện tiền phát hành — Trang 404, Sửa lỗi nhanh, Devlog, Cam kết & Tối ưu giao diện',
    date: '04/12/2026',
    changes: '• Bổ sung nhật ký đầy đủ các bản Demo & Beta trước đó kèm chủ đề.\n• Tăng kích thước & độ tương phản dòng cảnh báo SMAS trên bảng điểm và tệp xuất.\n• Tinh chỉnh lại bố cục thẻ, thanh điều hướng và khoảng cách giao diện tổng thể.\n• Thêm công cụ Sửa lỗi nhanh (kiểm tra kết nối, đồng bộ dữ liệu, reconnect realtime, khôi phục phiên).\n• Thêm trang báo lỗi 404 (cả đường dẫn trực tiếp lẫn SPA fallback).\n• Cập nhật Điều khoản & Thỏa thuận sử dụng, thêm Cam kết của tác giả và Devlog đội ngũ (Raumania Le^ & Antigravity models).'
  },
  {
    version: 'pre-release 1.0.0',
    topic: 'Bản tiền phát hành chính thức — Forum học sinh, Tối ưu Chat & Nhập điểm theo từng môn',
    date: '04/12/2026',
    changes: '• Khung Chat lớp tối ưu mượt mà theo từng tin nhắn mới (child_added + optimistic UI, không khựng khi cuộn).\n• Thiết kế lại Nhập điểm nhanh theo từng môn học từ trên xuống dưới cho toàn bộ học sinh trong lớp.\n• Trang trí lại giao diện theo phong cách đơn sắc phối gradient tinh tế cùng 5 màu học đường.\n• Thêm Bảng Forum cho học sinh đăng bài, thích và bình luận.\n• Nâng cấp bảo mật (Rate limiting, kiểm tra khóa tài khoản tức thì, lọc XSS & path injection).'
  },
  {
    version: 'Beta 0.4',
    topic: 'Bảng thông báo, Ghim vinh danh, Tools Giáo viên, Tools Admin & Khung chat chung',
    date: '04/12/2026',
    changes: '• Thêm dòng cảnh báo SMAS trên bảng điểm và toàn bộ file Excel/Word xuất ra.\n• Thêm Bảng thông báo cho Giáo viên/Admin và chức năng Ghim vinh danh học sinh ở Trang chủ.\n• Bổ sung Tools Quản lý cho Giáo viên (nhập nhanh, chia tổ tự động, tạo lớp, xuất Excel cả lớp) và Tools toàn quyền cho Admin.\n• Thêm Khung chat chung cho lớp học theo thời gian thực và tối ưu giao diện 5 màu PC/Mobile.'
  },
  {
    version: 'Beta 0.3',
    topic: 'Định danh RMClass Manager, Quyền Lớp trưởng/Tổ trưởng, Tài khoản & Giới thiệu tác giả',
    date: '02/12/2026',
    changes: '• Đổi tên thành RMClass Manager (Raumania Class Manager), đưa tên web nổi bật lên chính giữa trang đăng nhập.\n• Thêm Điều khoản người dùng và trang Giới thiệu tác giả Raumania Le^.\n• Thêm tab Quản lý tài khoản cho Admin (đổi vai trò, khóa/mở khóa, đặt lại mật khẩu, xóa) và nâng cao bảo mật tránh lộ thông tin cá nhân.\n• Cho phép Lớp trưởng xem điểm cả lớp và Tổ trưởng xem điểm thành viên trong tổ mình quản lý.'
  },
  {
    version: 'Beta 0.2.5',
    topic: 'Xếp hạng điểm tuần, Tùy chỉnh Avatar cá nhân & Điểm trật tự (Thứ 6 → Thứ 5)',
    date: '01/12/2026',
    changes: '• Thêm Bảng Xếp Hạng & Vinh Danh điểm theo tuần ở Trang chủ (tính trên mỗi con điểm nhập trong tuần).\n• Thêm Cài đặt & Tùy chỉnh tài khoản cá nhân (đổi avatar emoji/ảnh/URL, họ tên, khẩu hiệu).\n• Thêm Quản lý điểm trật tự: 100đ gốc/tuần (bắt đầu Thứ 6, tổng hợp Thứ 5), chấm nhanh Nói chuyện -5đ, Ra khỏi chỗ -5đ, Phát biểu +2đ, Sổ theo dõi (+/-), xếp loại tuần & trung bình tháng 4 tuần.\n• Cập nhật tên giao diện "Quản Lý Học Đường".'
  },
  {
    version: 'Beta 0.2',
    topic: 'Sửa lỗi sơ đồ 2 dãy, Bảng điểm dọc 2 ô dự phòng, Điểm cộng, Giáo viên & Xuất Excel/Word',
    date: '01/12/2026',
    changes: '• Cho phép học sinh tự nhập điểm vào ô trống và nhấn Enter để lưu (lưu xong tự khóa, chỉ Admin/GV sửa).\n• Sửa lỗi "dãy NaN" trên sơ đồ lớp, chia thành 2 dãy tùy chỉnh hàng/cột riêng từng dãy.\n• Chuyển bảng điểm sang chiều dọc rõ theo từng Học kỳ (HK1, HK2 & Tổng kết), thêm 2 ô dự phòng (DP1, DP2) và Điểm cộng (+).\n• Thêm lưu đăng nhập (Firebase persistence + session), phân quyền Ban cán sự, tài khoản Giáo viên và xuất file Excel (.xlsx) / Word (.doc) / In ấn.'
  },
  {
    version: 'Beta 0.1',
    topic: 'Hoàn thiện đồng bộ Realtime, Chia tổ, Biệt danh & Triển khai Railway',
    date: '30/11/2026',
    changes: '• Kết nối Firebase Realtime Database cập nhật điểm, lớp học và sơ đồ theo thời gian thực.\n• Hoàn thiện chức năng chia tổ, đổi thành viên tổ, đặt biệt danh cho học sinh và chọn học sinh vào ghế sơ đồ để quản lý điểm.\n• Bổ sung cấu hình triển khai hosting trực tuyến trên Railway và hướng dẫn cài đặt.'
  },
  {
    version: 'Demo 0.0.1',
    topic: 'Khởi tạo dự án — Hệ thống Đăng nhập/Đăng ký & Khung 11 môn học chuẩn',
    date: '30/11/2026',
    changes: '• Khởi tạo kiến trúc Node.js Express + Firebase Auth + Realtime Database với giao diện phong cách học đường.\n• Xây dựng đăng ký/đăng nhập tài khoản Học sinh và tạo tài khoản Admin có mã xác thực.\n• Thiết kế cấu trúc điểm HK1 & HK2 cho 11 môn học: 8 môn điểm số (Toán, Văn, Anh, KHTN, Sử-Địa 4 TX; GDCD, Tin, Công nghệ 2 TX) và 3 môn Đạt/Chưa đạt (GDTC, Âm nhạc & Mĩ thuật, HDTN-HN).'
  }
];

let updateLogShowAll = false;

function toggleAllUpdateLogs() {
  updateLogShowAll = !updateLogShowAll;
  renderUpdateLogs();
}

function toggleCompactLogDetail(idx) {
  const el = document.getElementById(`ul-detail-${idx}`);
  if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

async function renderUpdateLogs() {
  const container = document.getElementById('update-log-list');
  if (!container) return;

  let serverLogs = [];
  if (currentUser) {
    try {
      const res = await apiCall('/api/admin/update-logs');
      if (res.success && Array.isArray(res.logs)) {
        serverLogs = res.logs.map(l => ({
          version: l.version,
          topic: l.topic,
          date: l.createdAt ? new Date(l.createdAt).toLocaleDateString('vi-VN') : '',
          changes: l.changes
        }));
      }
    } catch {}
  }

  const allLogs = [...serverLogs, ...DEFAULT_UPDATE_LOGS];
  const visibleLogs = updateLogShowAll ? allLogs : allLogs.slice(0, 3);
  const toggleBtn = document.getElementById('btn-toggle-all-logs');
  if (toggleBtn) {
    toggleBtn.innerHTML = updateLogShowAll
      ? '<i class="fas fa-compress-alt"></i> Thu gọn'
      : `<i class="fas fa-expand-alt"></i> Xem tất cả (${allLogs.length} bản)`;
  }

  container.innerHTML = `<div class="update-log-compact-list">` + visibleLogs.map((log, idx) => `
    <div class="update-log-compact-item">
      <div class="update-log-summary-row" onclick="toggleCompactLogDetail(${idx})">
        <span style="font-weight:700;font-size:13.5px;color:var(--primary-dark)">${rmIcon('list', 14)} ${escapeHtml(log.topic)}</span>
        <div style="display:flex;gap:6px;align-items:center">
          <span class="version-pill-dark">${escapeHtml(log.version)}</span>
          ${log.date ? `<small class="text-muted">${escapeHtml(log.date)}</small>` : ''}
          <i class="fas fa-chevron-down text-muted" style="font-size:11px"></i>
        </div>
      </div>
      <div class="update-log-details" id="ul-detail-${idx}" style="display:${idx === 0 ? 'block' : 'none'}">${escapeHtml(log.changes)}</div>
    </div>
  `).join('') + `</div>`;
}

function openAddUpdateLogModal() {
  openModal(`
    <div class="modal-title"><i class="fas fa-history"></i> Thêm Update Log mới</div>
    <div class="form-row">
      <div class="form-group">
        <label>Phiên bản *</label>
        <input type="text" id="ul-version" class="form-input" value="V.1.5.0" placeholder="VD: V.1.5.0"/>
      </div>
      <div class="form-group">
        <label>Chủ đề cập nhật *</label>
        <input type="text" id="ul-topic" class="form-input" placeholder="VD: Sửa lỗi và tối ưu hiệu năng"/>
      </div>
    </div>
    <div class="form-group">
      <label>Chi tiết các thay đổi *</label>
      <textarea id="ul-changes" class="form-input" rows="5" placeholder="• Thay đổi 1...&#10;• Thay đổi 2..."></textarea>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitUpdateLog()"><i class="fas fa-save"></i> Lưu Update Log</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitUpdateLog() {
  const version = document.getElementById('ul-version').value.trim();
  const topic = document.getElementById('ul-topic').value.trim();
  const changes = document.getElementById('ul-changes').value.trim();

  if (!version || !topic || !changes) {
    showToast('Vui lòng nhập đầy đủ phiên bản, chủ đề và nội dung!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/admin/update-logs', 'POST', { version, topic, changes });
    if (res.success) {
      showToast('Đã thêm Update Log mới!', 'success');
      closeModal();
      renderUpdateLogs();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== MODAL & CUSTOM CONFIRM WINDOWS =====
function openModal(htmlContent) {
  document.getElementById('modal-content').innerHTML = htmlContent;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal(e) {
  if (!e || e.target === document.getElementById('modal-overlay')) {
    document.getElementById('modal-overlay').classList.add('hidden');
  }
}

let confirmModalState = null;

function showConfirmModal({
  title = 'Xác nhận thao tác',
  icon = 'fa-exclamation-triangle',
  tone = 'danger',
  targetLabel = '',
  message = '',
  details = [],
  requireCheck = false,
  checkLabel = 'Tôi đã kiểm tra kỹ và xác nhận muốn thực hiện thao tác này',
  extraCheckboxes = [],
  confirmText = 'Xác nhận',
  cancelText = 'Hủy'
} = {}) {
  return new Promise((resolve) => {
    if (confirmModalState?.resolve) {
      confirmModalState.resolve({ confirmed: false, extras: {} });
    }
    const overlay = document.getElementById('confirm-overlay');
    const box = document.getElementById('confirm-modal-box');
    const content = document.getElementById('confirm-modal-content');
    if (!overlay || !box || !content) {
      resolve({ confirmed: false, extras: {} });
      return;
    }

    confirmModalState = {
      resolve,
      extraIds: extraCheckboxes.map(c => c.id)
    };

    box.className = `modal confirm-modal-box tone-${tone}`;
    const btnClass = tone === 'danger' ? 'btn-danger' : 'btn-primary';

    content.innerHTML = `
      <div class="confirm-header">
        <div class="confirm-icon-circle"><i class="fas ${escapeHtml(icon)}"></i></div>
        <div>
          <div class="modal-title" style="margin:0;font-size:17px">${escapeHtml(title)}</div>
          ${targetLabel ? `<div style="font-size:13px;color:var(--text-secondary);margin-top:2px">Đối tượng: <strong>${escapeHtml(targetLabel)}</strong></div>` : ''}
        </div>
      </div>
      ${message ? `<div class="confirm-target-box">${escapeHtml(message)}</div>` : ''}
      ${details.length > 0 ? `<ul class="confirm-detail-list">${details.map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ul>` : ''}
      ${extraCheckboxes.map(c => `
        <label class="confirm-check-row" for="${escapeHtml(c.id)}">
          <input type="checkbox" id="${escapeHtml(c.id)}" ${c.checked ? 'checked' : ''}/>
          <span>${escapeHtml(c.label)}</span>
        </label>
      `).join('')}
      ${requireCheck ? `
        <label class="confirm-check-row confirm-safety-box" for="confirm-safety-ack">
          <input type="checkbox" id="confirm-safety-ack" onchange="toggleConfirmSafetyBtn()"/>
          <span>${escapeHtml(checkLabel)}</span>
        </label>
      ` : ''}
      <div class="form-actions" style="justify-content:flex-end;margin-top:18px">
        <button type="button" class="btn-secondary" onclick="resolveConfirmModal(false)">${escapeHtml(cancelText)}</button>
        <button type="button" id="confirm-submit-btn" class="${btnClass}" ${requireCheck ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''} onclick="resolveConfirmModal(true)">
          <i class="fas ${escapeHtml(icon)}"></i> ${escapeHtml(confirmText)}
        </button>
      </div>
    `;

    overlay.classList.remove('hidden');
  });
}

function toggleConfirmSafetyBtn() {
  const ack = document.getElementById('confirm-safety-ack');
  const btn = document.getElementById('confirm-submit-btn');
  if (!ack || !btn) return;
  const ok = Boolean(ack.checked);
  btn.disabled = !ok;
  btn.style.opacity = ok ? '1' : '0.5';
  btn.style.cursor = ok ? 'pointer' : 'not-allowed';
}

function resolveConfirmModal(confirmed) {
  const overlay = document.getElementById('confirm-overlay');
  if (overlay) overlay.classList.add('hidden');
  const state = confirmModalState;
  confirmModalState = null;
  if (!state?.resolve) return;

  const extras = {};
  if (confirmed && Array.isArray(state.extraIds)) {
    state.extraIds.forEach(id => {
      extras[id] = Boolean(document.getElementById(id)?.checked);
    });
  }
  state.resolve({ confirmed: Boolean(confirmed), extras });
}

function cancelConfirmModal(e) {
  if (!e || e.target === document.getElementById('confirm-overlay')) {
    resolveConfirmModal(false);
  }
}

async function confirmDialog(opts) {
  const res = await showConfirmModal(opts);
  return res.confirmed;
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const confirmOv = document.getElementById('confirm-overlay');
  if (confirmOv && !confirmOv.classList.contains('hidden')) {
    resolveConfirmModal(false);
    return;
  }
  const modalOv = document.getElementById('modal-overlay');
  if (modalOv && !modalOv.classList.contains('hidden')) {
    closeModal();
  }
});

// ===== TOAST =====
function showToast(message, type = 'info', duration = 3500) {
  const icons = {
    success: rmIcon('check', 16),
    error: rmIcon('cross', 16),
    warning: rmIcon('warning', 16),
    info: rmIcon('about', 16)
  };
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span class="rm-toast-ico">${icons[type] || rmIcon('about', 16)}</span><span>${message}</span>`;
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
  const upperMethod = String(method || 'GET').toUpperCase();
  const opts = { method: upperMethod, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  return fetch(url, opts).then(async r => {
    const data = await r.json();
    if (r.ok && upperMethod === 'GET' && data && data.success !== false && window.RMClassOffline) {
      window.RMClassOffline.putApiCache(url, data);
    }
    if (r.status === 503 && data?.code === 'OFFLINE' && upperMethod === 'GET' && window.RMClassOffline) {
      const cached = window.RMClassOffline.getApiCache(url);
      if (cached) return cached;
    }
    if (data && data.code === 'MAINTENANCE') {
      systemSettings.maintenanceMode = true;
      applySystemSettingsUI();
    }
    if (data && (data.code === 'SESSION_REVOKED' || data.code === 'ACCOUNT_DISABLED')) {
      if (firebaseAuth) firebaseAuth.signOut().catch(() => {});
      currentUser = null;
      updateNavbar(null);
      navigateTo('auth');
      showToast(data.message || 'Phiên đăng nhập đã kết thúc!', 'error', 5000);
    }
    return data;
  }).catch(() => {
    if (upperMethod === 'GET' && window.RMClassOffline) {
      const cached = window.RMClassOffline.getApiCache(url);
      if (cached) return cached;
    }
    if (typeof renderOfflineModeBar === 'function') renderOfflineModeBar();
    return {
      success: false,
      offline: true,
      code: 'OFFLINE',
      message: upperMethod === 'GET'
        ? 'Đang ở chế độ Offline — dữ liệu này chưa được lưu cục bộ.'
        : 'Đang mất kết nối mạng — thao tác này cần Internet!'
    };
  });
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
