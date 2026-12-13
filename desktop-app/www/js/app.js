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
  const potatoAvatar = typeof isPotatoUltra === 'function' && isPotatoUltra();
  if (!potatoAvatar && (av.startsWith('http://') || av.startsWith('https://') || av.startsWith('data:image/'))) {
    return `<img src="${av}" alt="avatar" class="avatar-img" loading="lazy" decoding="async"/>`;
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

// ===== KHỞI ĐỘNG, GỠ BỎ SERVICE WORKER PWA CŨ & ỨNG DỤNG ĐA NỀN TẢNG (PC PAKE + ANDROID APK + STANDALONE IOS 1.5.1) =====
function isPakeApp() {
  return Boolean(window.rmclassPake?.isPakeApp || window.__TAURI__ || window.__TAURI_INTERNALS__);
}

function isAndroidApp() {
  return Boolean(window.RMAndroidBridge || /RMClassAndroidApp/i.test(navigator.userAgent || ''));
}

function isStandaloneDisplay() {
  try {
    return Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true);
  } catch {
    return false;
  }
}

function isRunningAsApp() {
  return Boolean(isPakeApp() || isAndroidApp() || window.rmclassDesktop?.isDesktopApp || isStandaloneDisplay());
}

function initDesktopShellUXGuards() {
  if (!(isPakeApp() || window.rmclassDesktop?.isDesktopApp) || window.__rmDesktopUxGuardsBound) return;
  window.__rmDesktopUxGuardsBound = true;
  window.addEventListener('keydown', (e) => {
    const key = String(e.key || '').toLowerCase();
    const isReload = key === 'f5' || ((e.ctrlKey || e.metaKey) && key === 'r');
    const isDevTools = key === 'f12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key));
    const isViewSource = (e.ctrlKey || e.metaKey) && key === 'u';
    if (isReload || isDevTools || isViewSource) {
      e.preventDefault();
    }
  }, true);
  window.addEventListener('contextmenu', (e) => {
    const tag = e.target?.tagName;
    const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;
    const hasSelection = Boolean(window.getSelection && window.getSelection().toString().trim());
    if (!isInput && !hasSelection) {
      e.preventDefault();
    }
  }, true);
}

function isInAppBrowser() {
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Messenger|Zalo|Instagram|Line\/|MicroMessenger|; wv\)/i.test(ua);
}

async function cleanupLegacyPwaServiceWorkers() {
  try {
    if (window.RMClassOffline?.purgeLegacyPwaCaches) {
      await window.RMClassOffline.purgeLegacyPwaCaches();
      return;
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister().catch(() => false)));
    }
    if ('caches' in window && caches.keys) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('rmclass-')).map(k => caches.delete(k).catch(() => false)));
    }
  } catch {}
}

function updateInstallAppButton() {
  const installed = isRunningAsApp();
  if (document.body) {
    document.body.classList.toggle('is-installed-app', installed);
  }
  const btn = document.getElementById('btn-download-app') || document.getElementById('btn-install-pwa');
  if (!btn) return;
  if (installed) {
    btn.style.display = 'none';
  } else {
    btn.style.display = 'flex';
    const label = btn.querySelector('.install-btn-label');
    if (label) label.textContent = 'Tải App';
    btn.title = 'Tải App RMClass (Máy tính / Android .apk) & Hướng dẫn iPhone toàn màn hình';
  }
}

function copyAppInstallUrl() {
  const url = window.location.origin;
  navigator.clipboard?.writeText(url).then(() => {
    showToast(`Đã sao chép địa chỉ trang web: ${url}`, 'success');
  }).catch(() => {
    showToast(`Địa chỉ trang web: ${url}`, 'info');
  });
}

async function checkManualAppUpdate(forceReload = false, targetBox = null) {
  const box = targetBox || document.getElementById('settings-ota-status') || document.getElementById('offline-cfg-progress');
  const setMsg = (html) => {
    if (box) {
      box.innerHTML = html;
      box.style.display = 'block';
    }
  };
  setMsg(`<span class="badge badge-warning">${rmIcon('refresh', 13)} Đang kiểm tra phiên bản mới từ máy chủ...</span>`);

  if (window.rmclassDesktop?.checkOtaUpdate) {
    try {
      const res = await window.rmclassDesktop.checkOtaUpdate(true, Boolean(forceReload));
      if (res?.updated === true) {
        setMsg(`<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Đã cập nhật lên bản mới <strong>v${escapeHtml(res.version || '1.6.2')}</strong>!</div>`);
        showToast(`Đã cập nhật bản mới v${res.version || '1.6.2'}!`, 'success');
      } else if (res?.ok && res?.updated === false) {
        setMsg(`<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Bạn đang dùng phiên bản mới nhất (<strong>v${escapeHtml(res.version || '1.6.2')}</strong>).</div>`);
        showToast('Bạn đang dùng bản mới nhất!', 'info');
      } else if (res?.noUrl) {
        setMsg(`<div class="error-msg" style="margin:0">${rmIcon('warning', 15)} Ứng dụng đang chạy bản nội bộ (chưa gắn địa chỉ máy chủ).</div>`);
      } else if (res?.busy) {
        setMsg(`<span class="badge badge-warning">${rmIcon('refresh', 13)} Đang kiểm tra ở tiến trình khác, vui lòng đợi...</span>`);
      } else {
        setMsg(`<div class="error-msg" style="margin:0">${rmIcon('warning', 15)} ${escapeHtml(res?.message || 'Chưa kiểm tra được bản mới lúc này, ứng dụng giữ bản dự phòng an toàn.')}</div>`);
      }
      return res;
    } catch {
      setMsg(`<div class="error-msg" style="margin:0">${rmIcon('cross', 15)} Không kết nối được máy chủ để kiểm tra!</div>`);
      return null;
    }
  }

  try {
    const r = await fetch(`/ota/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    const v = escapeHtml(data.version || '1.6.2');
    setMsg(`<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Máy chủ đang chạy phiên bản mới nhất <strong>V.${v}</strong>. ${forceReload ? 'Đang làm mới giao diện...' : 'Ứng dụng tự động cập nhật trực tiếp từ máy chủ!'}</div>`);
    if (forceReload) {
      if (window.rmclassPake?.forceRefreshFromServer) {
        setTimeout(() => window.rmclassPake.forceRefreshFromServer(), 500);
      } else {
        setTimeout(() => window.location.reload(), 500);
      }
    } else {
      showToast(`Đang ở phiên bản mới nhất: V.${v}`, 'success');
    }
    return data;
  } catch {
    setMsg(`<div class="error-msg" style="margin:0">${rmIcon('warning', 15)} Không thể kết nối tới máy chủ để kiểm tra!</div>`);
    return null;
  }
}

function triggerInstallApp() {
  openInstallGuideModal();
}

async function openInstallGuideModal() {
  const isApp = isRunningAsApp();
  const isDesktopElectron = Boolean(window.rmclassDesktop?.isDesktopApp);
  const inApp = isInAppBrowser();
  const ua = navigator.userAgent || '';
  const isAndroidDevice = /Android/i.test(ua);
  const isIosDevice = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let otaStatus = null;
  if (isDesktopElectron && window.rmclassDesktop?.getOtaStatus) {
    try { otaStatus = await window.rmclassDesktop.getOtaStatus(); } catch {}
  }

  const deviceBadge = '<span class="badge badge-primary" style="font-size:11px;margin-left:auto">Thiết bị của bạn</span>';
  const orderAndroid = isAndroidDevice ? 1 : (isIosDevice ? 2 : 2);
  const orderIos = isIosDevice ? 1 : (isAndroidDevice ? 2 : 3);
  const orderPc = (!isAndroidDevice && !isIosDevice) ? 1 : 3;

  openModal(`
    <div class="modal-title"><img src="/icons/icon-192.png" alt="RMClass" class="rm-logo-img rm-logo-sm"/> Tải &amp; Cài Đặt Ứng Dụng RMClass Manager</div>

    ${isApp ? `
      <div class="success-msg" style="flex-direction:column;align-items:flex-start;gap:4px">
        <div>${rmIcon('check', 16)} Bạn đang sử dụng <strong>Ứng dụng RMClass Manager (V.${escapeHtml(otaStatus?.activeVersion || '1.6.2')})</strong>.</div>
        <small>Mỗi lần mở ứng dụng khi có mạng, bạn sẽ tự động nhận được bản mới nhất từ máy chủ mà không cần cài đặt lại.</small>
      </div>
      <div class="install-ota-card">
        <strong class="install-ota-title" style="font-size:13.5px">${rmIcon('sync', 14)} Kiểm Tra Phiên Bản Mới</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button type="button" class="btn-primary btn-sm" onclick="checkManualAppUpdate(false, document.getElementById('install-modal-ota-msg'))">${rmIcon('sync', 13)} Kiểm tra bản mới</button>
          <button type="button" class="btn-success btn-sm" onclick="checkManualAppUpdate(true, document.getElementById('install-modal-ota-msg'))">${rmIcon('refresh', 13)} Làm mới ứng dụng</button>
        </div>
        <div id="install-modal-ota-msg" style="margin-top:8px"></div>
      </div>
    ` : ''}

    ${inApp ? `
      <div class="error-msg" style="background:#FFF8E1;border-color:#FFB300;color:#BF360C;flex-direction:column;align-items:flex-start;margin-bottom:12px">
        <strong>${rmIcon('warning', 15)} Bạn đang mở trong Messenger / Zalo / Facebook</strong>
        <span>Hãy mở liên kết bằng <strong>Chrome (Android)</strong> hoặc <strong>Safari (iPhone)</strong> để tải tệp cài đặt hoặc ghim app mượt mà nhất!</span>
        <button type="button" class="btn-primary btn-sm" style="margin-top:6px" onclick="copyAppInstallUrl()"><i class="fas fa-copy"></i> Sao chép liên kết (${escapeHtml(window.location.origin)})</button>
      </div>
    ` : ''}

    <div style="display:flex;flex-direction:column;gap:12px;font-size:13px;line-height:1.6">
      <!-- ANDROID APK -->
      <div class="install-platform-card install-box-android" style="order:${orderAndroid}">
        <div class="install-platform-head" style="color:var(--tone-green-title, #065F46)">
          <span>${rmIcon('mobile', 16)} Điện Thoại Android: Tải File Cài Đặt <code>.apk</code> 1 Chạm</span>
          ${isAndroidDevice ? deviceBadge : ''}
        </div>
        <p style="margin:0 0 10px" class="install-platform-desc">
          Cài như ứng dụng Android thông thường, giữ icon ngoài màn hình chính, hỗ trợ tải bài/xuất Excel-Word và <strong>tự động cập nhật</strong> mỗi khi Web nâng cấp!
        </p>
        <div id="install-android-download-box">
          <span class="badge badge-warning">${rmIcon('refresh', 13)} Đang kiểm tra tệp APK...</span>
        </div>
        <div class="install-platform-hint">
          <strong>Hướng dẫn nhanh khi mở file <code>.apk</code>:</strong> Tải xong → bấm mở tệp → nếu Android hỏi quyền, chọn <strong>Cài đặt → Cho phép từ nguồn này</strong> (1 lần duy nhất) → bấm <strong>Cài đặt</strong> là xong!
        </div>
      </div>

      <!-- IPHONE / IPAD STANDALONE (NO SW.JS) -->
      <div class="install-platform-card install-box-ios" style="order:${orderIos}">
        <div class="install-platform-head" style="color:var(--tone-amber-title, #9A3412)">
          <span>${rmIcon('sparkles', 16)} iPhone / iPad (iOS): Mở Toàn Màn Hình Chuẩn App</span>
          ${isIosDevice ? deviceBadge : ''}
        </div>
        <p style="margin:0 0 8px;font-size:12.5px">
          Do Apple chỉ cho cài app ngoài qua App Store, hãy ghim bằng Safari trong 10 giây — mở lên sẽ <strong>ẩn hoàn toàn thanh địa chỉ</strong> hệt như app thật và không bao giờ dính cache lỗi:
        </p>
        <ol style="padding-left:18px;margin:0;line-height:1.65">
          <li>Mở trang web này bằng trình duyệt <strong>Safari</strong> trên iPhone / iPad.</li>
          <li>Bấm biểu tượng <strong>Chia sẻ (ô vuông có mũi tên lên ↑)</strong> ở cạnh dưới màn hình.</li>
          <li>Kéo xuống chọn <strong>Thêm vào MH chính</strong> (<em>Add to Home Screen</em>) → bấm <strong>Thêm</strong>.</li>
        </ol>
      </div>

      <!-- PC WINDOWS / MACOS (PAKE) -->
      <div class="install-platform-card install-box-pc" style="order:${orderPc}">
        <div class="install-platform-head" style="color:var(--tone-blue-title, #1E3A8A)">
          <span>${rmIcon('laptop', 16)} Máy Tính Windows / macOS: Tải App 1 Chạm (Pake)</span>
          ${(!isAndroidDevice && !isIosDevice) ? deviceBadge : ''}
        </div>
        <p class="text-muted" style="margin:0 0 10px">
          Tải 1 tệp duy nhất (<code>.exe</code> / <code>.msi</code>) và cài đặt như phần mềm bình thường — không cần cấu hình gì thêm, tự cập nhật mỗi lần mở!
        </p>
        <div id="install-ota-download-box">
          <span class="badge badge-warning">${rmIcon('refresh', 13)} Đang kiểm tra liên kết tải về...</span>
        </div>
        <div class="install-box-smartscreen" style="margin-top:10px;font-size:12.5px">
          <strong>${rmIcon('check', 13)} Lưu ý mở file lần đầu trên Windows (SmartScreen):</strong>
          <ol style="padding-left:18px;margin:4px 0 0;line-height:1.6">
            <li>Tải tệp cài đặt (<code>.exe</code> / <code>.msi</code>) về máy tính và nhấn đúp để mở.</li>
            <li>Nếu Windows hiện bảng xanh <em>"Windows protected your PC"</em>, bấm chữ <strong>More info</strong> → chọn <strong>Run anyway</strong>.</li>
            <li>Hoặc trên Chrome/Edge bấm <strong>⋮ → Lưu và chia sẻ → Tạo lối tắt</strong> (tích <em>Mở dưới dạng cửa sổ</em>).</li>
          </ol>
        </div>
      </div>

      <details class="install-box-admin" style="order:4">
        <summary style="cursor:pointer;font-weight:700">${rmIcon('code', 13)} Dành cho Quản trị viên (Đóng gói App Máy Tính Pake &amp; Android APK miễn phí)</summary>
        <div style="margin-top:8px;line-height:1.6">
          <div><strong>• Máy tính (Pake CLI — <code>pake-app/</code>):</strong> Cài <code>npm install -g pake-cli</code>, kiểm tra <code>pake --version</code>, chạy <code>pake ${escapeHtml(window.location.origin)} --name RMClassManager --icon ./icon.ico --width 1280 --height 820 --inject ./pake-inject.js</code> → up file lên GitHub Releases/Drive → gán <code>DESKTOP_DOWNLOAD_URL</code>.</div>
          <div style="margin-top:4px"><strong>• Điện thoại Android (GitHub Actions — không cần Android Studio):</strong> Trên repo GitHub vào tab <strong>Actions → Build RMClass Android APK → Run workflow</strong>, nhập link Railway <code>${escapeHtml(window.location.origin)}</code> → tải file <code>RMClassManager-v1.5.1.apk</code> hoặc lấy link Release dán vào biến môi trường <code>ANDROID_DOWNLOAD_URL</code>.</div>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
            <a href="/ota/download/desktop-app.zip" class="btn-secondary btn-sm" style="text-decoration:none" download><i class="fas fa-file-archive"></i> Gói dự phòng Offline Electron (.zip)</a>
            ${isDesktopElectron ? `<button type="button" class="btn-secondary btn-sm" onclick="window.rmclassDesktop?.openServerSetup()">${rmIcon('wrench', 12)} Cấu hình Server App</button>` : ''}
          </div>
        </div>
      </details>
    </div>

    <div class="form-actions">
      <button type="button" class="btn-secondary btn-sm" onclick="copyAppInstallUrl()"><i class="fas fa-link"></i> Sao chép link Web</button>
      <button type="button" class="btn-primary" onclick="closeModal()">Đóng</button>
    </div>
  `);

  try {
    const res = await fetch(`/ota/download-info?t=${Date.now()}`, { cache: 'no-store' });
    const pcBox = document.getElementById('install-ota-download-box');
    const androidBox = document.getElementById('install-android-download-box');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const info = await res.json();

    if (androidBox) {
      if (info.androidAvailable && info.androidUrl) {
        const aSize = info.androidSizeLabel ? ` (${escapeHtml(info.androidSizeLabel)})` : '';
        androidBox.innerHTML = `
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <a href="${escapeHtml(info.androidUrl)}" target="_blank" rel="noopener" class="btn-success" style="text-decoration:none;display:inline-flex;align-items:center;gap:8px;font-weight:700" download>
              <i class="fab fa-android"></i> Tải App Android (${escapeHtml(info.androidName || 'RMClassManager.apk')}${aSize})
            </a>
          </div>
          <div class="install-sub-caption tone-green" style="font-size:12px;margin-top:6px">
            • Phiên bản <strong>V.${escapeHtml(info.version || '1.6.2')}</strong> — Cài đặt 1 chạm, không cần Chrome hay tài khoản lập trình viên.
          </div>
        `;
      } else {
        androidBox.innerHTML = `
          <div class="install-placeholder-box install-placeholder-green">
            <strong>${rmIcon('about', 14)} File <code>.apk</code> Android đang chờ Quản trị viên đính kèm!</strong><br/>
            Hiện tại bạn có thể dùng ngay <strong>Chrome</strong> trên Android → bấm nút <strong>⋮</strong> góc trên phải → <strong>Thêm vào màn hình chính</strong>: biểu tượng <strong>RMClass</strong> sẽ mở toàn màn hình hệt như App thật!
          </div>
        `;
      }
    }

    if (pcBox) {
      if (info.installerAvailable && info.installerUrl) {
        const sizeStr = info.installerSizeLabel ? ` (${escapeHtml(info.installerSizeLabel)})` : '';
        pcBox.innerHTML = `
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <a href="${escapeHtml(info.installerUrl)}" target="_blank" rel="noopener" class="btn-primary" style="text-decoration:none;display:inline-flex;align-items:center;gap:8px;font-weight:700" download>
              <i class="fas fa-download"></i> Tải App Máy Tính (${escapeHtml(info.installerName || 'Setup.exe')}${sizeStr})
            </a>
          </div>
          <div class="install-sub-caption" style="font-size:12px;margin-top:6px">
            • Phiên bản <strong>V.${escapeHtml(info.version || '1.6.2')}</strong> — Mở tệp lên là dùng ngay, tự cập nhật khi có mạng.
          </div>
        `;
      } else {
        pcBox.innerHTML = `
          <div class="install-placeholder-box install-placeholder-blue">
            <strong>${rmIcon('about', 14)} Link tải máy tính (<code>DESKTOP_DOWNLOAD_URL</code>) đang được Admin cập nhật!</strong><br/>
            Trong lúc chờ file <code>.exe</code>/<code>.msi</code>, bạn có thể bấm nút <strong>⋮</strong> trên Chrome/Edge → <strong>Lưu và chia sẻ → Tạo lối tắt</strong> để dùng ngay thành cửa sổ riêng.
          </div>
        `;
      }
    }
  } catch {
    const pcBox = document.getElementById('install-ota-download-box');
    const androidBox = document.getElementById('install-android-download-box');
    if (androidBox) {
      androidBox.innerHTML = `<div class="install-sub-caption tone-green" style="font-size:12.5px">Chưa tải được liên kết APK từ máy chủ. Bạn có thể bấm <strong>⋮ → Thêm vào màn hình chính</strong> trên Chrome để mở toàn màn hình ngay.</div>`;
    }
    if (pcBox) {
      pcBox.innerHTML = `<div class="install-sub-caption" style="font-size:12.5px">Không tải được thông tin máy chủ. Bạn vẫn có thể ghim trực tiếp trang web ra Màn hình chính theo hướng dẫn bên trên.</div>`;
    }
  }
}

window.addEventListener('offline', () => {
  showToast('Mất kết nối mạng! Vui lòng kiểm tra Wi-Fi/4G.', 'warning', 5000);
});

window.addEventListener('online', () => {
  showToast('Đã khôi phục kết nối mạng!', 'success');
});

// ===== QUẢN LÝ CÔNG TẮC HỆ THỐNG REAL-TIME, BỘ ĐẾM BẢO TRÌ & TRANG THÔNG BÁO =====
let systemSettings = {
  allowStudentGradeInput: true,
  lockChat: false,
  lockForum: false,
  lockPrivilegedRegister: false,
  requireEmailVerification: false,
  maintenanceMode: false,
  maintenanceEndAt: null,
  maintenanceAutoDisable: false,
  maintenanceMessage: '',
  enableAiAssistant: true
};
let settingsRealtimeBound = false;
let maintCountdownTimer = null;
let maintAutoRetried = false;

function formatCountdownMs(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hhmmss = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return days > 0 ? `${days} ngày ${hhmmss}` : hhmmss;
}

function syncMaintenanceCountdownUI() {
  const overlayBox = document.getElementById('maint-countdown-box');
  const noteEl = document.getElementById('maint-custom-note');
  const adminTimerEl = document.getElementById('admin-maint-countdown');
  const maintOn = Boolean(systemSettings.maintenanceMode);
  const endAt = Number(systemSettings.maintenanceEndAt || 0);

  if (noteEl) {
    if (systemSettings.maintenanceMessage) {
      noteEl.innerHTML = `${escapeHtml(systemSettings.maintenanceMessage)}`;
    } else {
      noteEl.innerHTML = 'Quản trị viên hiện đang bật <strong>Chế độ Bảo trì</strong> để cập nhật và tối ưu <strong>RMClass Manager</strong>. Toàn bộ chức năng tạm dừng đối với người dùng thông thường, vui lòng quay lại sau ít phút!';
    }
  }

  if (!maintOn) {
    maintAutoRetried = false;
    if (maintCountdownTimer) {
      clearInterval(maintCountdownTimer);
      maintCountdownTimer = null;
    }
    if (overlayBox) overlayBox.classList.add('hidden');
    if (adminTimerEl) adminTimerEl.textContent = '';
    return;
  }

  const remainingMs = endAt ? endAt - Date.now() : 0;
  const etaStr = endAt ? new Date(endAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';

  if (overlayBox) {
    if (endAt > 0) {
      overlayBox.classList.remove('hidden');
      if (remainingMs > 0) {
        overlayBox.innerHTML = `
          <div class="maint-timer-label">${rmIcon('clock', 15)} Thời gian bảo trì dự kiến còn lại</div>
          <div class="maint-timer-digits">${formatCountdownMs(remainingMs)}</div>
          <div class="maint-timer-eta">Dự kiến mở lại lúc <strong>${escapeHtml(etaStr)}</strong>${systemSettings.maintenanceAutoDisable ? ' • Tự động mở lại khi hết giờ' : ''}</div>
        `;
      } else {
        overlayBox.innerHTML = `
          <div class="maint-timer-label">${rmIcon('refresh', 15)} Đã đến giờ dự kiến hoàn tất bảo trì</div>
          <div class="maint-timer-digits">00:00:00</div>
          <div class="maint-timer-eta">Hệ thống đang kiểm tra kết nối mở lại...</div>
        `;
        if (!maintAutoRetried && currentUser?.role !== 'admin') {
          maintAutoRetried = true;
          setTimeout(() => { retryFromMaintenance(); }, 1000);
        }
      }
    } else {
      overlayBox.classList.add('hidden');
    }
  }

  if (adminTimerEl) {
    if (endAt > 0 && remainingMs > 0) {
      adminTimerEl.innerHTML = `Còn lại: <strong>${formatCountdownMs(remainingMs)}</strong> (mở lúc ${escapeHtml(etaStr)})${systemSettings.maintenanceAutoDisable ? ' • Tự mở lại' : ''}`;
    } else if (endAt > 0) {
      adminTimerEl.innerHTML = `Đã hết thời gian hẹn giờ lúc ${escapeHtml(etaStr)}`;
    } else {
      adminTimerEl.textContent = 'Toàn bộ người dùng khác đang thấy trang bảo trì (chưa đặt bộ đếm).';
    }
  }
}

function ensureMaintenanceTimerLoop() {
  syncMaintenanceCountdownUI();
  if (systemSettings.maintenanceMode && !maintCountdownTimer) {
    maintCountdownTimer = setInterval(syncMaintenanceCountdownUI, 1000);
  }
}

function openMaintenanceTimerModal() {
  if (!isAdmin()) return;
  const msgVal = systemSettings.maintenanceMessage || '';
  const autoOn = Boolean(systemSettings.maintenanceAutoDisable);
  openModal(`
    <div class="modal-title">${rmIcon('clock', 18)} Bộ Đếm Thời Gian Bảo Trì</div>
    <p class="text-muted" style="margin-bottom:12px">Đặt thời lượng đếm ngược để học sinh, giáo viên biết rõ lúc nào hệ thống mở lại (có thể chọn tự động tắt bảo trì khi hết giờ).</p>
    <div class="form-group">
      <label>Chọn nhanh thời gian bảo trì</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('maint-timer-mins').value=10">10 phút</button>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('maint-timer-mins').value=15">15 phút</button>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('maint-timer-mins').value=30">30 phút</button>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('maint-timer-mins').value=60">1 giờ</button>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('maint-timer-mins').value=120">2 giờ</button>
      </div>
    </div>
    <div class="form-group">
      <label>Thời lượng đếm ngược (phút)</label>
      <input type="number" id="maint-timer-mins" class="form-input" min="1" max="10080" value="15"/>
    </div>
    <div class="form-group">
      <label>Thông báo bảo trì hiển thị (tùy chọn)</label>
      <input type="text" id="maint-timer-msg" class="form-input" maxlength="260" value="${escapeHtml(msgVal)}" placeholder="VD: Đang nâng cấp bảng điểm V.1.5.1, quay lại sau 15 phút..."/>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:8px">
      <input type="checkbox" id="maint-timer-autodisable" ${autoOn ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer"/>
      <label for="maint-timer-autodisable" style="margin:0;cursor:pointer;font-weight:600">Tự động tắt Chế độ Bảo trì khi đồng hồ về 00:00:00</label>
    </div>
    <div class="form-actions" style="justify-content:space-between;flex-wrap:wrap">
      ${systemSettings.maintenanceMode ? `<button type="button" class="btn-danger btn-sm" onclick="closeModal(); quickDisableMaintenance()">Tắt bảo trì ngay</button>` : '<span></span>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${systemSettings.maintenanceMode && systemSettings.maintenanceEndAt ? `<button type="button" class="btn-secondary" onclick="extendMaintenanceMinutes(15)">+15 phút</button>` : ''}
        <button type="button" class="btn-primary" onclick="saveMaintenanceTimerModal()">${rmIcon('clock', 14)} Bắt đầu đếm ngược</button>
      </div>
    </div>
  `);
}

async function saveMaintenanceTimerModal() {
  const mins = Math.max(1, Math.min(10080, Number(document.getElementById('maint-timer-mins')?.value || 15)));
  const msg = document.getElementById('maint-timer-msg')?.value.trim() || '';
  const autoDisable = Boolean(document.getElementById('maint-timer-autodisable')?.checked);
  const res = await apiCall('/api/admin/settings', 'PUT', {
    maintenanceMode: true,
    maintenanceDurationMinutes: mins,
    maintenanceAutoDisable: autoDisable,
    maintenanceMessage: msg
  });
  if (res.success && res.settings) {
    systemSettings = { ...systemSettings, ...res.settings };
    if (typeof cachedAdminSettingsSnapshot !== 'undefined') cachedAdminSettingsSnapshot = systemSettings;
    closeModal();
    applySystemSettingsUI();
    if (typeof renderAdminTools === 'function' && currentPageName === 'admin' && currentAdminTab === 'admin-tools') renderAdminTools();
    showToast(`Đã bật Bảo trì hẹn giờ ${mins} phút!`, 'success');
  } else {
    showToast('Lỗi: ' + (res.message || 'Không lưu được bộ đếm'), 'error');
  }
}

async function extendMaintenanceMinutes(mins = 15) {
  const res = await apiCall('/api/admin/settings', 'PUT', { extendMaintenanceMinutes: mins });
  if (res.success && res.settings) {
    systemSettings = { ...systemSettings, ...res.settings };
    if (typeof cachedAdminSettingsSnapshot !== 'undefined') cachedAdminSettingsSnapshot = systemSettings;
    closeModal();
    applySystemSettingsUI();
    showToast(`Đã gia hạn bảo trì thêm ${mins} phút!`, 'success');
  } else {
    showToast('Lỗi: ' + (res.message || ''), 'error');
  }
}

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
let lastRenderedSystemNoticeId = '';

function dismissSystemNotice(noticeId) {
  const id = noticeId || systemSettings.systemNotice?.id || '';
  if (id) {
    try { localStorage.setItem('rm_dismissed_sys_notice', id); } catch {}
  }
  const banner = document.getElementById('system-notice-banner');
  if (banner) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
  }
}

function openSystemNoticePopupModal(noticeArg = null) {
  const notice = noticeArg || systemSettings.systemNotice;
  if (!notice || !notice.active) {
    showToast('Hiện không có thông báo hệ thống nào đang bật.', 'info');
    return;
  }
  const levelMap = {
    info: { label: 'Thông báo hệ thống', badge: 'badge-primary', icon: 'megaphone' },
    success: { label: 'Tin vui / Cập nhật', badge: 'badge-success', icon: 'check' },
    warning: { label: 'Lưu ý quan trọng', badge: 'badge-warning', icon: 'warning' },
    important: { label: 'Thông báo khẩn cấp', badge: 'badge-danger', icon: 'bell' }
  };
  const meta = levelMap[notice.level] || levelMap.info;
  const timeStr = notice.updatedAt ? new Date(notice.updatedAt).toLocaleString('vi-VN') : '';

  openModal(`
    <div class="modal-title">${rmIcon(meta.icon, 18)} ${escapeHtml(notice.title || meta.label)}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
      <span class="badge ${meta.badge}">${escapeHtml(meta.label)}</span>
      ${timeStr ? `<small class="text-muted">${rmIcon('clock', 12)} ${escapeHtml(timeStr)}</small>` : ''}
      ${notice.authorName ? `<small class="text-muted">• Đăng bởi: <strong>${escapeHtml(notice.authorName)}</strong></small>` : ''}
    </div>
    <div class="sys-notice-detail-box" style="font-size:14px;line-height:1.6;white-space:pre-line">${escapeHtml(notice.message || '')}</div>
    <div class="form-actions" style="justify-content:space-between;flex-wrap:wrap">
      ${'Notification' in window && Notification.permission === 'default' ? `
        <button type="button" class="btn-secondary btn-sm" onclick="requestSystemBrowserNotification()"><i class="fas fa-bell"></i> Bật thông báo trình duyệt</button>
      ` : '<span></span>'}
      <button type="button" class="btn-primary" onclick="closeModal()">Đã hiểu</button>
    </div>
  `);
}

function requestSystemBrowserNotification() {
  if (!('Notification' in window)) return;
  Notification.requestPermission().then(perm => {
    if (perm === 'granted') {
      showToast('Đã bật thông báo hệ thống trên thiết bị này!', 'success');
    } else {
      showToast('Trình duyệt chưa cấp quyền hiển thị thông báo.', 'info');
    }
  }).catch(() => {});
}

function renderSystemNoticeUI() {
  const banner = document.getElementById('system-notice-banner');
  const notice = systemSettings.systemNotice;
  if (!banner) return;

  if (!notice || !notice.active || (!notice.title && !notice.message)) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }

  const nid = String(notice.id || notice.updatedAt || 'active');
  let dismissedId = '';
  let seenPopupId = '';
  try {
    dismissedId = localStorage.getItem('rm_dismissed_sys_notice') || '';
    seenPopupId = localStorage.getItem('rm_seen_sys_popup') || '';
  } catch {}

  const levelClass = ['success', 'warning', 'important'].includes(notice.level) ? `level-${notice.level}` : '';
  const iconKey = notice.level === 'important' ? 'bell' : notice.level === 'warning' ? 'warning' : notice.level === 'success' ? 'sparkles' : 'megaphone';

  if (dismissedId !== nid) {
    banner.className = `system-notice-bar no-print ${levelClass}`;
    banner.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1">
        ${rmIcon(iconKey, 16)}
        <div style="min-width:0;line-height:1.4">
          ${notice.title ? `<strong>${escapeHtml(notice.title)}:</strong> ` : ''}
          <span>${escapeHtml(notice.message || '')}</span>
        </div>
      </div>
      <div class="sys-notice-actions">
        <button type="button" class="sys-notice-btn" onclick="openSystemNoticePopupModal()">Chi tiết</button>
        <button type="button" class="sys-notice-btn" onclick="dismissSystemNotice('${escapeHtml(nid)}')" title="Ẩn thông báo này">Đã đọc</button>
      </div>
    `;
  } else {
    banner.classList.add('hidden');
    banner.innerHTML = '';
  }

  const blockedByMaint = Boolean(systemSettings.maintenanceMode && currentUser?.role !== 'admin');
  if (!blockedByMaint && notice.showPopup && seenPopupId !== nid && lastRenderedSystemNoticeId !== nid) {
    lastRenderedSystemNoticeId = nid;
    try { localStorage.setItem('rm_seen_sys_popup', nid); } catch {}
    setTimeout(() => {
      openSystemNoticePopupModal(notice);
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(notice.title || 'Thông báo hệ thống RMClass', {
            body: String(notice.message || '').slice(0, 180),
            icon: '/icons/icon-192.png'
          });
        }
      } catch {}
    }, 350);
  }
}

    systemSettings = {
      allowStudentGradeInput: raw.allowStudentGradeInput !== false,
      lockChat: raw.lockChat === true,
      lockForum: raw.lockForum === true,
      lockPrivilegedRegister: raw.lockPrivilegedRegister === true,
      requireEmailVerification: raw.requireEmailVerification === true,
      maintenanceMode: raw.maintenanceMode === true,
      maintenanceEndAt: Number(raw.maintenanceEndAt || 0) || null,
      maintenanceAutoDisable: raw.maintenanceAutoDisable === true,
      maintenanceMessage: raw.maintenanceMessage || '',
      systemNotice: raw.systemNotice || null,
      enableAiAssistant: raw.enableAiAssistant !== false
    };
    maintAutoRetried = false;
    applySystemSettingsUI();
    if (prev.enableAiAssistant !== systemSettings.enableAiAssistant && typeof renderRobertAiDrawerBody === 'function' && typeof robertAiOpen !== 'undefined' && robertAiOpen) {
      renderRobertAiDrawerBody();
    }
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
  ensureMaintenanceTimerLoop();
  if (typeof renderSystemNoticeUI === 'function') renderSystemNoticeUI();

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
  const res = await apiCall('/api/admin/settings', 'PUT', { maintenanceMode: false, maintenanceEndAt: null });
  if (res.success) {
    systemSettings.maintenanceMode = false;
    systemSettings.maintenanceEndAt = null;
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
  if (typeof applyUiPreferences === 'function') applyUiPreferences();
  updateInstallAppButton();
  initDesktopShellUXGuards();
  // Dọn Service Worker PWA cũ & đồng bộ dữ liệu Offline từ OS AppData (Desktop App) trước khi kiểm tra phiên
  cleanupLegacyPwaServiceWorkers();
  if (window.RMClassOffline?.hydrateFromDesktopAppData) {
    await window.RMClassOffline.hydrateFromDesktopAppData();
  }
  // Chờ Firebase init
  await new Promise(r => setTimeout(r, 950));
  
  const [, user] = await Promise.all([loadPublicSystemSettings(), checkSession()]);
  
  // Ẩn loading & ngừng mọi animation splash để tiết kiệm RAM/CPU
  const ls = document.getElementById('loading-screen');
  if (ls) {
    ls.classList.add('done');
    ls.style.opacity = '0';
    setTimeout(() => {
      ls.style.display = 'none';
      ls.innerHTML = '';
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
  if (allUsers[user.uid]) {
    const me = allUsers[user.uid];
    currentUser = {
      ...currentUser,
      avatar: me.avatar ?? currentUser.avatar ?? '',
      banner: me.banner ?? currentUser.banner ?? '',
      wallpaper: me.wallpaper ?? currentUser.wallpaper ?? '',
      wallpaperDim: typeof me.wallpaperDim === 'number' ? me.wallpaperDim : (currentUser.wallpaperDim ?? 28),
      bio: me.bio ?? currentUser.bio ?? '',
      nickname: me.nickname ?? currentUser.nickname ?? '',
      themeSong: me.themeSong !== undefined ? me.themeSong : (currentUser.themeSong || null)
    };
    if (window.RMClassOffline && !user._isOfflineSession) {
      window.RMClassOffline.saveUserSession(currentUser);
    }
  }
  await loadPublicSystemSettings();
  updateNavbar(currentUser);
  if (typeof applyPersonalWallpaper === 'function') applyPersonalWallpaper(currentUser);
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
      <button type="button" class="mobile-nav-item ${currentPageName === 'settings' ? 'active' : ''}" onclick="navigateTo('settings')">
        <i class="fas fa-sliders-h"></i><span>Cài đặt</span>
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

  if (!currentUser) {
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <strong style="font-size:15px;color:var(--primary-dark)">${rmIcon('sparkles', 16)} Menu &amp; Tiện Ích Nhanh</strong>
        <button type="button" class="btn-icon" onclick="closeMobileMoreSheet()"><i class="fas fa-times"></i></button>
      </div>
      <div class="mobile-sheet-grid">
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openQuickAuthTab('login')"><span class="tile-emoji">${rmIconBadge('user', 'blue', 20)}</span><span>Đăng nhập</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openQuickAuthTab('register')"><span class="tile-emoji">${rmIconBadge('edit', 'green', 20)}</span><span>Đăng ký TK</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openEntertainmentMusicTab()"><span class="tile-emoji">${rmIconBadge('music', 'teal', 20)}</span><span>Nghe nhạc</span></button>
        <button type="button" class="mobile-sheet-tile mobile-tile-accent-blue" onclick="closeMobileMoreSheet(); openRobertAiDrawer()"><span class="tile-emoji">${rmIconBadge('robot', 'blue', 20)}</span><span>AI Robert</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('settings')"><span class="tile-emoji">${rmIconBadge('sliders', 'indigo', 20)}</span><span>Mục Cài đặt</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('about')"><span class="tile-emoji">${rmIconBadge('about', 'cyan', 20)}</span><span>Giới thiệu</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openOfflineConfigModal()"><span class="tile-emoji">${rmIconBadge('offline', 'indigo', 20)}</span><span>Chạy Offline</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openQuickFixModal()"><span class="tile-emoji">${rmIconBadge('wrench', 'blue', 20)}</span><span>Sửa lỗi nhanh</span></button>
        <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openTermsModal('all')"><span class="tile-emoji">${rmIconBadge('file', 'green', 20)}</span><span>Điều khoản</span></button>
        ${isRunningAsApp() ? '' : `<button type="button" class="mobile-sheet-tile mobile-tile-accent-blue hide-when-installed-app" onclick="closeMobileMoreSheet(); openInstallGuideModal()"><span class="tile-emoji">${rmIconBadge('laptop', 'amber', 20)}</span><span>Tải App</span></button>`}
      </div>
    `;
    overlay.classList.remove('hidden');
    return;
  }

  const staff = isStaff();
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <strong style="font-size:15px;color:var(--primary-dark)">${rmIcon('sparkles', 16)} Tiện Ích &amp; Điều Hướng</strong>
      <button type="button" class="btn-icon" onclick="closeMobileMoreSheet()"><i class="fas fa-times"></i></button>
    </div>
    <div class="mobile-sheet-grid">
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('videos')"><span class="tile-emoji">${rmIconBadge('videos', 'coral', 20)}</span><span>Video bài giảng</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('conduct')"><span class="tile-emoji">${rmIconBadge('conduct', 'amber', 20)}</span><span>Điểm Trật tự</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('forum')"><span class="tile-emoji">${rmIconBadge('forum', 'cyan', 20)}</span><span>Forum</span></button>
      <button type="button" class="mobile-sheet-tile mobile-tile-accent-teal" onclick="closeMobileMoreSheet(); openEntertainmentMusicTab()"><span class="tile-emoji">${rmIconBadge('music', 'teal', 20)}</span><span>Nghe nhạc</span></button>
      <button type="button" class="mobile-sheet-tile mobile-tile-accent-blue" onclick="closeMobileMoreSheet(); openRobertAiDrawer()"><span class="tile-emoji">${rmIconBadge('robot', 'blue', 20)}</span><span>AI Robert</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('settings')"><span class="tile-emoji">${rmIconBadge('sliders', 'indigo', 20)}</span><span>Mục Cài đặt</span></button>
      ${staff ? `<button type="button" class="mobile-sheet-tile mobile-tile-accent-amber" onclick="closeMobileMoreSheet(); navigateTo('admin')"><span class="tile-emoji">${rmIconBadge('admin', 'amber', 20)}</span><span>Quản lý</span></button>` : ''}
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openAccountSettings()"><span class="tile-emoji">${rmIconBadge('lock', 'indigo', 20)}</span><span>TK &amp; Bảo mật</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); navigateTo('about')"><span class="tile-emoji">${rmIconBadge('about', 'cyan', 20)}</span><span>Giới thiệu</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openQuickFixModal()"><span class="tile-emoji">${rmIconBadge('wrench', 'blue', 20)}</span><span>Sửa lỗi nhanh</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openOfflineConfigModal()"><span class="tile-emoji">${rmIconBadge('offline', 'indigo', 20)}</span><span>Chạy Offline</span></button>
      <button type="button" class="mobile-sheet-tile" onclick="closeMobileMoreSheet(); openTermsModal('all')"><span class="tile-emoji">${rmIconBadge('file', 'green', 20)}</span><span>Chính sách &amp; ĐK</span></button>
      ${isRunningAsApp() ? '' : `<button type="button" class="mobile-sheet-tile mobile-tile-accent-blue hide-when-installed-app" onclick="closeMobileMoreSheet(); openInstallGuideModal()"><span class="tile-emoji">${rmIconBadge('laptop', 'amber', 20)}</span><span>Tải App</span></button>`}
      <button type="button" class="mobile-sheet-tile mobile-tile-accent-danger" onclick="closeMobileMoreSheet(); handleLogout()"><span class="tile-emoji"><span class="rm-ico-badge tone-coral"><i class="fas fa-sign-out-alt"></i></span></span><span>Đăng xuất</span></button>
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

// ===== ĐIỀU HƯỚNG (4 MỤC CHÍNH + SUB-PAGES + NÚT QUAY LẠI TOÀN TRANG) =====
const VALID_PAGES = new Set(['auth', 'home', 'grades', 'videos', 'conduct', 'seating', 'chat', 'forum', 'entertainment', 'admin', 'settings', 'about', '404']);
const PUBLIC_PAGES = new Set(['auth', 'entertainment', 'settings', 'about', '404']);
const PAGE_LABELS = {
  auth: 'Đăng nhập',
  home: 'Trang chủ',
  grades: 'Bảng điểm',
  videos: 'Video bài giảng',
  conduct: 'Điểm trật tự',
  seating: 'Sơ đồ lớp',
  chat: 'Chat lớp',
  forum: 'Diễn đàn',
  entertainment: 'Giải trí',
  admin: 'Quản lý',
  settings: 'Cài đặt',
  about: 'Giới thiệu',
  '404': 'Không tìm thấy'
};
let currentPageName = 'auth';
let navHistoryStack = [];
let rmHandlingPopstate = false;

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
  settings: 'settings',
  about: 'about'
};

function updateGlobalBackBar() {
  const bar = document.getElementById('global-back-bar');
  if (!bar) return;

  if (currentPageName === 'home' || currentPageName === 'auth') {
    bar.classList.add('hidden');
    bar.innerHTML = '';
    return;
  }

  let prevPage = null;
  for (let i = navHistoryStack.length - 1; i >= 0; i--) {
    const candidate = navHistoryStack[i];
    if (candidate && candidate !== currentPageName && (currentUser || PUBLIC_PAGES.has(candidate))) {
      prevPage = candidate;
      break;
    }
  }
  if (!prevPage) prevPage = currentUser ? 'home' : 'auth';
  const prevLabel = PAGE_LABELS[prevPage] || 'Trang trước';
  const curLabel = PAGE_LABELS[currentPageName] || currentPageName;

  bar.classList.remove('hidden');
  bar.innerHTML = `
    <div class="global-back-inner">
      <button type="button" class="btn-global-back" onclick="navigateBack()">
        <i class="fas fa-arrow-left"></i>
        <span>Quay lại ${escapeHtml(prevLabel)}</span>
      </button>
      <div class="global-back-trail">
        <span class="global-back-current">${escapeHtml(curLabel)}</span>
        ${currentUser && prevPage !== 'home' ? `
          <button type="button" class="btn-global-home" onclick="navigateTo('home')" title="Về thẳng Trang chủ">
            ${rmIcon('home', 13)} <span>Trang chủ</span>
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

function navigateBack() {
  // Nếu đang chơi Minigame chi tiết thì quay ra danh sách Minigame trước
  if (currentPageName === 'entertainment' && typeof activeGameSession !== 'undefined' && activeGameSession && typeof exitMinigameSession === 'function') {
    exitMinigameSession();
    return;
  }
  let target = null;
  while (navHistoryStack.length > 0) {
    const candidate = navHistoryStack.pop();
    if (candidate && candidate !== currentPageName && (currentUser || PUBLIC_PAGES.has(candidate))) {
      target = candidate;
      break;
    }
  }
  if (!target) target = currentUser ? 'home' : 'auth';
  navigateTo(target, { isBack: true, skipHistoryState: true });
}

window.addEventListener('popstate', () => {
  if (currentPageName === 'home' || currentPageName === 'auth') return;
  if (rmHandlingPopstate) return;
  rmHandlingPopstate = true;
  try {
    navigateBack();
  } finally {
    rmHandlingPopstate = false;
  }
});

function cleanupInactivePageResources(activePage) {
  const clearDom = typeof shouldAggressiveCleanupDom === 'function' ? shouldAggressiveCleanupDom() : true;
  if (activePage !== 'grades' && typeof cleanupGradesModule === 'function') cleanupGradesModule(clearDom);
  if (activePage !== 'videos' && typeof cleanupVideosModule === 'function') cleanupVideosModule(clearDom);
  if (activePage !== 'conduct' && typeof cleanupConductModule === 'function') cleanupConductModule(clearDom);
  if (activePage !== 'seating' && typeof cleanupSeatingModule === 'function') cleanupSeatingModule(clearDom);
  if (activePage !== 'chat' && typeof cleanupChatModule === 'function') cleanupChatModule(clearDom);
  if (activePage !== 'forum' && typeof cleanupForumModule === 'function') cleanupForumModule(clearDom);
  if (activePage !== 'entertainment' && typeof cleanupEntertainmentModule === 'function') cleanupEntertainmentModule(clearDom);
  if (activePage !== 'admin' && typeof cleanupAdminModule === 'function') cleanupAdminModule(clearDom);
  if (activePage !== 'settings' && typeof cleanupSettingsModule === 'function') cleanupSettingsModule(clearDom);
  if (activePage !== 'home' && typeof cleanupHomeShowcaseModule === 'function') cleanupHomeShowcaseModule();
  if (typeof trimRobertAiMemory === 'function') trimRobertAiMemory(false);
}

function navigateTo(pageName, opts = {}) {
  const prevPage = currentPageName;
  let targetPage = VALID_PAGES.has(pageName) ? pageName : '404';
  if (!currentUser && !PUBLIC_PAGES.has(targetPage)) {
    showToast('Vui lòng đăng nhập để sử dụng tính năng lớp học!', 'info');
    targetPage = 'auth';
  }

  if (prevPage && prevPage !== targetPage) {
    cleanupInactivePageResources(targetPage);
  }

  if (targetPage === 'auth') {
    navHistoryStack = [];
  } else if (!opts.isBack && currentPageName && currentPageName !== targetPage) {
    const last = navHistoryStack[navHistoryStack.length - 1];
    if (last !== currentPageName) {
      navHistoryStack.push(currentPageName);
      if (navHistoryStack.length > 25) navHistoryStack.shift();
    }
  }

  if (!opts.skipHistoryState && !rmHandlingPopstate && targetPage !== currentPageName && targetPage !== 'auth') {
    try {
      window.history.pushState({ rmPage: targetPage }, '', '');
    } catch {}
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
    updateGlobalBackBar();
    return;
  }

  const hubKey = PAGE_TO_HUB[targetPage] || targetPage;
  const navLink = document.querySelector(`.nav-link[data-hub="${hubKey}"]`) || document.querySelector(`.nav-link[data-page="${targetPage}"]`);
  if (navLink) navLink.classList.add('active');
  renderMobileBottomNav();
  updateGlobalBackBar();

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
    if (targetPage === 'settings' && typeof initSettingsPage === 'function') initSettingsPage();
    if (targetPage === 'about') renderUpdateLogs();
    window.scrollTo({ top: 0, behavior: 'auto' });
  } catch (err) {
    console.error('navigateTo error:', err);
    showToast('Phát hiện lỗi hiển thị! Bạn có thể bấm nút Sửa lỗi nhanh.', 'error');
  }
}

const DESKTOP_STUDY_QUOTES = [
  { text: 'Học tập không phải là đổ đầy một chiếc bình, mà là thắp sáng một ngọn lửa.', author: 'Góc Học Đường RMClass' },
  { text: 'Mỗi con điểm tích lũy đều là kết quả của sự chăm chỉ đều đặn từng ngày.', author: 'Raumania Class Manager' },
  { text: 'Cùng bạn bè giữ nề nếp, sẻ chia bài giảng hay và học cùng Trợ lý AI Robert Raumania mỗi ngày!', author: 'V.1.6.2 YouTube & Tối ưu Web' },
  { text: 'Một tập thể lớp vững mạnh bắt đầu từ sự trung thực, tôn trọng và cùng nhau tiến bộ.', author: 'Nội quy lớp học' }
];

function renderDesktopQuoteStrip() {
  const strip = document.getElementById('desktop-quote-strip');
  if (!strip) return;
  const now = new Date();
  const vnTime = new Date(now.getTime() + (now.getTimezoneOffset() + 420) * 60000);
  const dayNames = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayLabel = `${dayNames[vnTime.getDay()]}, ${String(vnTime.getDate()).padStart(2, '0')}/${String(vnTime.getMonth() + 1).padStart(2, '0')}/${vnTime.getFullYear()}`;
  const quote = DESKTOP_STUDY_QUOTES[vnTime.getDate() % DESKTOP_STUDY_QUOTES.length];

  strip.innerHTML = `
    <div class="desktop-quote-main">
      <span class="desktop-quote-icon">${rmIcon('sparkles', 16)}</span>
      <span class="desktop-quote-text">“${escapeHtml(quote.text)}”</span>
      <span class="desktop-quote-author">— ${escapeHtml(quote.author)}</span>
    </div>
    <div class="desktop-quote-meta">
      <span class="badge badge-primary">${rmIcon('semester', 12)} ${escapeHtml(dayLabel)}</span>
      <span class="badge badge-success" style="cursor:pointer" onclick="openEntertainmentGamesTab()">
        ${rmIcon('games', 12)} 13 Minigame Random Hôm Nay!
      </span>
    </div>
  `;
}

function dismissEmailVerifyBannerTemporarily() {
  if (currentUser?.uid) {
    try { sessionStorage.setItem('rm_hide_verify_banner_' + currentUser.uid, '1'); } catch {}
  }
  const el = document.getElementById('email-verify-banner');
  if (el) el.innerHTML = '';
}

function renderEmailVerificationBanner() {
  const wrap = document.getElementById('email-verify-banner');
  if (!wrap) return;
  if (!currentUser || currentUser.emailVerified || currentUser._isOfflineSession) {
    wrap.innerHTML = '';
    return;
  }
  let hidden = false;
  try { hidden = sessionStorage.getItem('rm_hide_verify_banner_' + currentUser.uid) === '1'; } catch {}
  if (hidden) {
    wrap.innerHTML = '';
    return;
  }
  wrap.innerHTML = `
    <div class="email-verify-banner">
      <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:220px">
        ${rmIconBadge('warning', 'amber', 20)}
        <div>
          <strong style="color:#92400E;font-size:13.5px;display:block">Email của bạn (${escapeHtml(currentUser.email || '')}) chưa được xác minh</strong>
          <span style="font-size:12px;color:#78350F">Xác minh email giúp bảo vệ tài khoản khi đổi mật khẩu hoặc khi Admin bật chế độ bắt buộc xác minh.</span>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn-primary btn-sm" onclick="sendVerificationEmailClient()"><i class="fas fa-paper-plane"></i> Gửi email xác minh</button>
        <button type="button" class="btn-success btn-sm" onclick="syncMyEmailVerificationStatus()"><i class="fas fa-sync"></i> Kiểm tra lại</button>
        <button type="button" class="btn-secondary btn-sm" onclick="dismissEmailVerifyBannerTemporarily()" title="Ẩn thông báo này trong phiên hiện tại">Ẩn tạm</button>
      </div>
    </div>
  `;
}

// ===== HOME =====
function renderHome() {
  if (!currentUser) return;
  renderEmailVerificationBanner();

  const me = { ...(allUsers[currentUser.uid] || {}), ...currentUser };
  const bannerEl = document.getElementById('home-welcome-banner');
  if (bannerEl) {
    const bannerCss = typeof getBannerBackgroundCss === 'function' ? getBannerBackgroundCss(me.banner) : '';
    if (bannerCss) {
      bannerEl.style.backgroundImage = bannerCss;
      bannerEl.classList.add('has-user-banner');
    } else {
      bannerEl.style.backgroundImage = '';
      bannerEl.classList.remove('has-user-banner');
    }
  }

  const metaEl = document.getElementById('welcome-profile-meta');
  if (metaEl) {
    metaEl.innerHTML = `
      <span class="clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(me.uid)}')" style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.18);padding:3px 10px 3px 4px;border-radius:999px;border:1px solid rgba(255,255,255,0.3)">
        <span style="width:24px;height:24px;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.28)">${renderAvatarHtml(me, 'student')}</span>
        <span style="font-size:12px;font-weight:700">${me.nickname ? escapeHtml(me.nickname) : 'Hồ sơ của bạn'}</span>
      </span>
      ${me.bio ? `<span style="font-size:12px;opacity:0.9;font-style:italic">“${escapeHtml(me.bio)}”</span>` : ''}
    `;
  }

  document.getElementById('welcome-greeting').textContent = `Chào mừng, ${currentUser.fullName || currentUser.email}!`;
  document.getElementById('welcome-sub').innerHTML =
    currentUser.role === 'admin'
      ? `Bạn đang đăng nhập với quyền Quản trị viên tối cao ${rmRoleIcon('admin', 14)}`
      : currentUser.role === 'modder'
        ? `Bạn đang đăng nhập với quyền Modder (Điều hành cấp cao) ${rmRoleIcon('modder', 14)}`
        : currentUser.role === 'teacher'
          ? `Bạn đang đăng nhập với quyền Giáo viên ${rmRoleIcon('teacher', 14)}`
          : `Đây là trang quản lý điểm học tập của lớp ${rmIcon('book', 14)}`;

  const actionsEl = document.getElementById('welcome-personal-actions');
  if (actionsEl) {
    const shortSong = me.themeSong?.title ? (me.themeSong.title.length > 24 ? me.themeSong.title.slice(0, 24) + '…' : me.themeSong.title) : '';
    actionsEl.innerHTML = `
      ${me.themeSong?.url ? `
        <button type="button" class="welcome-pill-btn" data-theme-song-uid="${escapeHtml(me.uid)}" data-theme-title="${escapeHtml(shortSong)}" onclick="playUserThemeSong('${escapeHtml(me.uid)}')">
          <i class="fas fa-play"></i> Nhạc chủ đề: ${escapeHtml(shortSong)}
        </button>
      ` : ''}
      <button type="button" class="welcome-pill-btn" onclick="openAccountSettings('banner')">
        ${rmIcon('banner', 13)} Banner • Wallpaper • Nhạc
      </button>
      <button type="button" class="welcome-pill-btn" onclick="openRobertAiDrawer()">
        ${rmIcon('robot', 13)} Hỏi AI Robert
      </button>
      <button type="button" class="welcome-pill-btn" onclick="navigateTo('settings')">
        ${rmIcon('sliders', 13)} Mục Cài Đặt
      </button>
      <button type="button" class="welcome-pill-btn" onclick="openUserProfileModal('${escapeHtml(me.uid)}')">
        ${rmIcon('user', 13)} Hồ sơ cá nhân
      </button>
    `;
  }
  if (typeof syncProfileThemeButtonsUI === 'function') syncProfileThemeButtonsUI();

  renderDesktopQuoteStrip();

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
    container.innerHTML = joinHintHtml + sortClassesAZ(Object.values(allClasses)).map(cls => {
      const studentCount = getValidClassStudentUids(cls).length;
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

  // Render banner phát hành chính thức, bố cục tùy chỉnh, khung media lớn, khung giải trí mini, bảng thông báo & bảng xếp hạng
  if (typeof applyCustomHomeWorkspaceLayout === 'function') applyCustomHomeWorkspaceLayout();
  renderReleaseBanner();
  renderHomeMediaShowcase(true);
  renderHomeBentoTrio();
  if (typeof renderEntertainmentMiniWidget === 'function') renderEntertainmentMiniWidget();
  renderAnnouncementAndHonorBoards();
}

function applyCustomHomeWorkspaceLayout(prefsInput = null) {
  const grid = document.getElementById('home-workspace-grid');
  if (!grid) return;
  const prefs = prefsInput || (typeof readUiPreferences === 'function' ? readUiPreferences() : {});
  const isCustom = (prefs.homeDashboardMode || 'classic') === 'custom';
  const blocksEls = grid.querySelectorAll('[data-home-block]');

  if (!isCustom) {
    grid.removeAttribute('data-custom-cols');
    blocksEls.forEach(el => {
      el.classList.remove('rm-custom-hidden-block');
      el.style.removeProperty('order');
      el.style.removeProperty('grid-column');
      el.style.removeProperty('grid-row');
    });
    return;
  }

  const colsMode = ['1', '2-even', '2-asym', '3'].includes(prefs.customGridCols) ? prefs.customGridCols : '2-asym';
  grid.setAttribute('data-custom-cols', colsMode);
  const maxCols = colsMode === '1' ? 1 : colsMode === '3' ? 3 : 2;
  const blocks = typeof normalizeCustomHomeBlocks === 'function'
    ? normalizeCustomHomeBlocks(prefs.customHomeBlocks)
    : (Array.isArray(prefs.customHomeBlocks) ? prefs.customHomeBlocks : []);
  const byId = new Map(blocks.map((b, idx) => [b.id, { ...b, order: idx + 1 }]));

  blocksEls.forEach((el, fallbackIdx) => {
    const id = el.getAttribute('data-home-block');
    const cfg = byId.get(id);
    if (!cfg) {
      el.classList.remove('rm-custom-hidden-block');
      el.style.order = String(10 + fallbackIdx);
      el.style.gridColumn = 'span 1';
      el.style.gridRow = 'span 1';
      return;
    }
    const spanCol = Math.max(1, Math.min(Number(cfg.colSpan) || 1, maxCols));
    const spanRow = Number(cfg.rowSpan) === 2 ? 2 : 1;
    el.style.order = String(cfg.order);
    el.style.gridColumn = `span ${spanCol}`;
    el.style.gridRow = `span ${spanRow}`;
    el.classList.toggle('rm-custom-hidden-block', cfg.visible === false);
  });
}

let homeShowcaseActiveTab = ''; // '' | 'lectures' | 'music' | 'youtube'
let homeShowcaseSelectedVidId = '';
let homeShowcasePlayingVidId = '';
let homeShowcaseSelectedEntYtId = '';
let homeShowcasePlayingEntYtId = '';
let homeShowcaseLoadedOnce = false;

function cleanupHomeShowcaseModule() {
  homeShowcasePlayingVidId = '';
  homeShowcasePlayingEntYtId = '';
  const el = document.getElementById('home-media-showcase');
  if (el) el.innerHTML = '';
}

function setHomeShowcaseQuickMode(mode) {
  homeShowcaseActiveTab = ['music', 'youtube', 'lectures'].includes(mode) ? mode : 'lectures';
  homeShowcasePlayingVidId = '';
  homeShowcasePlayingEntYtId = '';
  renderHomeMediaShowcase(false);
}

function selectHomeShowcaseLecture(vidId, autoPlay = false) {
  homeShowcaseSelectedVidId = vidId || '';
  homeShowcasePlayingVidId = autoPlay ? (vidId || '') : '';
  homeShowcaseActiveTab = 'lectures';
  renderHomeMediaShowcase(false);
}

function selectHomeShowcaseEntYt(vidId, autoPlay = false) {
  homeShowcaseSelectedEntYtId = vidId || '';
  homeShowcasePlayingEntYtId = autoPlay ? (vidId || '') : '';
  homeShowcaseActiveTab = 'youtube';
  if (autoPlay && typeof pauseMusicBeforeYoutubePlay === 'function') pauseMusicBeforeYoutubePlay();
  renderHomeMediaShowcase(false);
}

function renderHomeBentoTrio() {
  const trioEl = document.getElementById('home-bento-trio');
  if (!trioEl) return;
  const prefs = typeof readUiPreferences === 'function' ? readUiPreferences() : {};
  const mode = prefs.homeDashboardMode || 'classic';
  const showTrio = ['bento', 'media-split', 'focus-left', 'three-col-board', 'custom'].includes(mode);
  if (!showTrio) {
    trioEl.innerHTML = '';
    trioEl.classList.add('hidden');
    return;
  }
  trioEl.classList.remove('hidden');
  trioEl.innerHTML = `
    <button type="button" class="home-trio-tile" onclick="openEntertainmentGamesTab()">
      <span class="home-trio-ico">${rmIconBadge('games', 'amber', 22)}</span>
      <strong>13 Minigame &amp; Long MX</strong>
      <span>Chơi đố vui nhận điểm tuần</span>
    </button>
    <button type="button" class="home-trio-tile" onclick="openRobertAiDrawer()">
      <span class="home-trio-ico">${rmIconBadge('robot', 'blue', 22)}</span>
      <strong>AI Robert Raumania</strong>
      <span>Giải bài &amp; Soi lỗi tức thì</span>
    </button>
    <button type="button" class="home-trio-tile" onclick="if(typeof initSettingsPage==='function') initSettingsPage('layout'); navigateTo('settings')">
      <span class="home-trio-ico">${rmIconBadge('layout', 'indigo', 22)}</span>
      <strong>Đổi Bố Cục &amp; Màu</strong>
      <span>Dark Mode • Potato RAM</span>
    </button>
  `;
}

function renderHomeMediaShowcase(triggerFetch = false) {
  const wrap = document.getElementById('home-media-showcase');
  if (!wrap) return;
  const prefs = typeof readUiPreferences === 'function' ? readUiPreferences() : {};
  const dashMode = prefs.homeDashboardMode || 'classic';
  const mediaPref = prefs.showcaseMediaType || 'auto';

  const customShowcaseEntry = dashMode === 'custom' && Array.isArray(prefs.customHomeBlocks)
    ? prefs.customHomeBlocks.find(b => b.id === 'showcase')
    : null;
  const shouldShow =
    mediaPref !== 'hidden' &&
    (!customShowcaseEntry || customShowcaseEntry.visible !== false) &&
    (['bento', 'media-split', 'cinema', 'focus-left', 'three-col-board', 'custom'].includes(dashMode) || ['lectures', 'music', 'youtube'].includes(mediaPref));

  if (!shouldShow) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }
  wrap.classList.remove('hidden');

  if (triggerFetch && !homeShowcaseLoadedOnce) {
    homeShowcaseLoadedOnce = true;
    const jobs = [];
    if (typeof fetchLectureVideos === 'function') jobs.push(fetchLectureVideos(false).catch(() => {}));
    if (typeof fetchMusicTracks === 'function') jobs.push(fetchMusicTracks(false).catch(() => {}));
    if (typeof fetchEntYoutubeVideos === 'function') jobs.push(fetchEntYoutubeVideos(false).catch(() => {}));
    if (jobs.length) {
      Promise.all(jobs).then(() => {
        if (document.getElementById('page-home')?.classList.contains('active')) {
          renderHomeMediaShowcase(false);
        }
      });
    }
  }

  let activeTab = homeShowcaseActiveTab;
  if (!activeTab) {
    if (mediaPref === 'music') activeTab = 'music';
    else if (mediaPref === 'youtube') activeTab = 'youtube';
    else if (mediaPref === 'lectures') activeTab = 'lectures';
    else {
      const musicActive = typeof activeTrackId !== 'undefined' && Boolean(activeTrackId);
      activeTab = musicActive ? 'music' : 'lectures';
    }
  }

  const headerHtml = `
    <div class="home-showcase-head">
      <div class="home-showcase-tabs">
        <button type="button" class="home-sc-tab ${activeTab === 'lectures' ? 'active' : ''}" onclick="setHomeShowcaseQuickMode('lectures')">
          ${rmIcon('videos', 14)} <span>Bài Giảng</span>
        </button>
        <button type="button" class="home-sc-tab ${activeTab === 'music' ? 'active' : ''}" onclick="setHomeShowcaseQuickMode('music')">
          ${rmIcon('music', 14)} <span>Nhạc</span>
        </button>
        <button type="button" class="home-sc-tab ${activeTab === 'youtube' ? 'active' : ''}" onclick="setHomeShowcaseQuickMode('youtube')">
          <i class="fab fa-youtube"></i> <span>YouTube</span>
        </button>
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" class="btn-secondary btn-sm" onclick="if(typeof initSettingsPage==='function') initSettingsPage('layout'); navigateTo('settings')" title="Đổi bố cục trang chủ">
          ${rmIcon('layout', 13)} Bố cục
        </button>
      </div>
    </div>
  `;

  if (activeTab === 'music') {
    const tracks = typeof getAllMusicTracks === 'function' ? getAllMusicTracks() : [];
    const curTrack = typeof getActiveMusicTrack === 'function' ? getActiveMusicTrack() : null;
    const playingNow = typeof isMusicPlaying !== 'undefined' && isMusicPlaying;

    const stageBody = curTrack ? `
      <div class="home-music-showcase-player">
        <div class="home-music-cover">${rmIconBadge('headphones', 'indigo', 28)}</div>
        <div style="flex:1;min-width:170px">
          <div style="font-size:11px;font-weight:700;color:var(--accent-text, var(--primary-dark));text-transform:uppercase;letter-spacing:0.5px">
            ${playingNow ? '🎵 Đang phát nhạc học đường' : '🎵 Sẵn sàng phát'}
          </div>
          <div style="font-size:16px;font-weight:800;margin:2px 0">${escapeHtml(curTrack.title)}</div>
          <div class="text-muted" style="font-size:12.5px">${escapeHtml(curTrack.artist || 'RMClass Playlist')}</div>
        </div>
        <div class="home-music-ctrls">
          <button type="button" class="btn-secondary btn-sm" onclick="if(typeof prevMusicTrack==='function') prevMusicTrack()" title="Bài trước"><i class="fas fa-step-backward"></i></button>
          <button type="button" class="btn-primary btn-sm" onclick="if(typeof togglePlayPauseMusic==='function') togglePlayPauseMusic()">
            <i class="fas ${playingNow ? 'fa-pause' : 'fa-play'}"></i> ${playingNow ? 'Tạm dừng' : 'Phát nhạc'}
          </button>
          <button type="button" class="btn-secondary btn-sm" onclick="if(typeof nextMusicTrack==='function') nextMusicTrack()" title="Bài tiếp"><i class="fas fa-step-forward"></i></button>
        </div>
      </div>
      <div class="home-showcase-list">
        ${tracks.slice(0, 5).map(t => `
          <button type="button" class="home-showcase-list-item ${curTrack?.id === t.id ? 'active' : ''}" onclick="if(typeof playMusicTrack==='function') playMusicTrack('${escapeHtml(t.id)}')">
            <span>${rmIcon(curTrack?.id === t.id && playingNow ? 'pause' : 'play', 12)} ${escapeHtml(t.title)}</span>
            <small class="text-muted">${escapeHtml(t.artist || '')}</small>
          </button>
        `).join('')}
      </div>
    ` : `
      <div class="empty-state" style="padding:26px 12px">
        ${rmIconBadge('music', 'teal', 26)}
        <p style="margin-bottom:10px">Chưa có bài nhạc trong danh sách phát hiện tại. Hãy mở Phòng Nhạc để chọn bài hát hoặc thêm link YouTube/MP3!</p>
        <button type="button" class="btn-primary btn-sm" onclick="openEntertainmentMusicTab()">${rmIcon('music', 13)} Mở Phòng Nhạc Học Đường</button>
      </div>
    `;

    wrap.innerHTML = `
      <div class="home-showcase-card">
        ${headerHtml}
        ${stageBody}
        <div class="home-showcase-foot">
          <span class="text-muted" style="font-size:12px">Nhạc giữ nguyên đoạn khi chuyển trang</span>
          <button type="button" class="btn-secondary btn-sm" onclick="openEntertainmentMusicTab()">Mở Phòng Nhạc Đầy Đủ →</button>
        </div>
      </div>
    `;
    return;
  }

  if (activeTab === 'youtube') {
    const savedYt = typeof cachedEntYoutubeVideos !== 'undefined' && Array.isArray(cachedEntYoutubeVideos) ? cachedEntYoutubeVideos : [];
    const searchYt = typeof cachedEntYtSearchResults !== 'undefined' && Array.isArray(cachedEntYtSearchResults) ? cachedEntYtSearchResults : [];
    const ytPoolMap = new Map();
    [...searchYt, ...savedYt].forEach(v => {
      if (v && v.youtubeId && !ytPoolMap.has(v.youtubeId)) ytPoolMap.set(v.youtubeId, v);
    });
    const ytList = Array.from(ytPoolMap.values());

    if (!ytList.length && typeof ensureEntYtDefaultFeed === 'function' && typeof entYtSearchInitialized !== 'undefined' && !entYtSearchInitialized) {
      ensureEntYtDefaultFeed().then(() => {
        if (document.getElementById('page-home')?.classList.contains('active')) renderHomeMediaShowcase(false);
      });
    }

    const curYt = ytList.find(v => v.id === homeShowcaseSelectedEntYtId || v.youtubeId === homeShowcaseSelectedEntYtId) || ytList[0] || null;
    const playingNow = Boolean(curYt && (homeShowcasePlayingEntYtId === curYt.id || homeShowcasePlayingEntYtId === curYt.youtubeId));
    const hsQuery = typeof entYtSearchQuery !== 'undefined' ? entYtSearchQuery : '';

    const searchStripHtml = `
      <div class="home-showcase-yt-bar">
        <input type="text" id="home-showcase-yt-query" class="form-input" style="flex:1;min-width:160px;padding:6px 10px;font-size:12.5px"
          placeholder="Tìm kiếm YouTube ngay tại đây hoặc dán link..." value="${escapeHtml(hsQuery)}"
          onkeydown="if(event.key==='Enter') runHomeShowcaseYtSearch()"/>
        <button type="button" class="btn-primary btn-sm" style="background:#EF4444;border:none;padding:6px 11px" onclick="runHomeShowcaseYtSearch()">
          <i class="fas fa-search"></i> Tìm / Phát
        </button>
      </div>
    `;

    const ytBodyHtml = curYt ? `
      <div class="home-showcase-video-split">
        <div class="home-showcase-stage">
          ${playingNow ? `
            <div class="home-showcase-iframe-wrap">
              <iframe src="https://www.youtube.com/embed/${escapeHtml(curYt.youtubeId)}?autoplay=1&rel=0"
                title="${escapeHtml(curYt.title)}"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen></iframe>
            </div>
          ` : `
            <div class="home-showcase-thumb-wrap" onclick="selectHomeShowcaseEntYt('${escapeHtml(curYt.youtubeId)}', true)">
              <img src="https://i.ytimg.com/vi/${escapeHtml(curYt.youtubeId)}/hqdefault.jpg" alt="${escapeHtml(curYt.title)}" loading="lazy" decoding="async"/>
              <div class="home-showcase-thumb-overlay">
                <span class="home-showcase-play-btn" style="background:#EF4444"><i class="fab fa-youtube"></i></span>
                <div class="home-showcase-thumb-title">${escapeHtml(curYt.title)}</div>
                <div class="home-showcase-thumb-sub">${escapeHtml(curYt.channelOrAuthor || curYt.category || 'YouTube')} • Bấm để phát ngay</div>
              </div>
            </div>
          `}
        </div>
        <div class="home-showcase-list">
          ${ytList.slice(0, 6).map(v => `
            <button type="button" class="home-showcase-list-item ${curYt.youtubeId === v.youtubeId ? 'active' : ''}" onclick="selectHomeShowcaseEntYt('${escapeHtml(v.youtubeId)}', true)">
              <span><i class="fab fa-youtube" style="color:#EF4444"></i> ${escapeHtml(v.title)}</span>
              <small class="text-muted">${escapeHtml(v.durationText || v.channelOrAuthor || v.category || '')}</small>
            </button>
          `).join('')}
        </div>
      </div>
    ` : `
      <div class="empty-state" style="padding:22px 12px">
        ${rmIconBadge('videos', 'coral', 26)}
        <p style="margin-bottom:10px">${typeof entYtSearchLoading !== 'undefined' && entYtSearchLoading ? 'Đang tìm video YouTube...' : 'Nhập từ khóa vào ô tìm kiếm phía trên hoặc mở Góc YouTube Giải Trí đầy đủ!'}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn-primary btn-sm" style="background:#EF4444;border:none" onclick="openEntertainmentYoutubeTab()"><i class="fab fa-youtube"></i> Mở YouTube Giải Trí</button>
          <button type="button" class="btn-secondary btn-sm" onclick="if(typeof openAddEntYoutubeModal==='function') openAddEntYoutubeModal()">+ Chia sẻ Video YouTube</button>
        </div>
      </div>
    `;
    wrap.innerHTML = `
      <div class="home-showcase-card">
        ${headerHtml}
        ${searchStripHtml}
        ${ytBodyHtml}
        <div class="home-showcase-foot">
          <span class="text-muted" style="font-size:12px">Tìm kiếm &amp; xem YouTube trực tiếp ngay Trang chủ</span>
          <button type="button" class="btn-secondary btn-sm" onclick="openEntertainmentYoutubeTab()">Mở Góc YouTube Đầy Đủ →</button>
        </div>
      </div>
    `;
    return;
  }

  // Tab Bài Giảng Hay
  const videos = typeof cachedLectureVideos !== 'undefined' && Array.isArray(cachedLectureVideos) ? cachedLectureVideos : [];
  const activeVid = videos.find(v => v.id === homeShowcaseSelectedVidId) || videos[0] || null;
  const isPlayingVid = Boolean(activeVid && homeShowcasePlayingVidId === activeVid.id);

  let videoStageHtml = '';
  if (activeVid) {
    const thumbUrl = `https://i.ytimg.com/vi/${escapeHtml(activeVid.youtubeId)}/hqdefault.jpg`;
    videoStageHtml = `
      <div class="home-showcase-video-split">
        <div class="home-showcase-stage">
          ${isPlayingVid ? `
            <div class="home-showcase-iframe-wrap">
              <iframe src="https://www.youtube.com/embed/${escapeHtml(activeVid.youtubeId)}?autoplay=1&rel=0"
                title="${escapeHtml(activeVid.title)}"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen></iframe>
            </div>
          ` : `
            <div class="home-showcase-thumb-wrap" onclick="selectHomeShowcaseLecture('${escapeHtml(activeVid.id)}', true)">
              <img src="${thumbUrl}" alt="${escapeHtml(activeVid.title)}" loading="lazy" decoding="async"/>
              <div class="home-showcase-thumb-overlay">
                <span class="home-showcase-play-btn"><i class="fas fa-play"></i></span>
                <div class="home-showcase-thumb-title">${escapeHtml(activeVid.title)}</div>
                <div class="home-showcase-thumb-sub">${escapeHtml(activeVid.subject || 'Bài giảng')} • Bấm để phát ngay</div>
              </div>
            </div>
          `}
        </div>
        <div class="home-showcase-list">
          ${videos.slice(0, 5).map(v => `
            <button type="button" class="home-showcase-list-item ${activeVid.id === v.id ? 'active' : ''}" onclick="selectHomeShowcaseLecture('${escapeHtml(v.id)}', false)">
              <span>${rmIcon('videos', 12)} ${escapeHtml(v.title)}</span>
              <small class="text-muted">${escapeHtml(v.subject || '')}</small>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    videoStageHtml = `
      <div class="empty-state" style="padding:26px 12px">
        ${rmIconBadge('videos', 'coral', 26)}
        <p style="margin-bottom:10px">Khung Trình Chiếu Bài Giảng Lớn — chia sẻ video YouTube ôn tập hoặc mở kho bài giảng lớp học ngay tại đây!</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn-primary btn-sm" onclick="navigateTo('videos')">${rmIcon('videos', 13)} Mở Kho Bài Giảng</button>
          <button type="button" class="btn-secondary btn-sm" onclick="if(typeof openAddLectureVideoModal==='function') openAddLectureVideoModal()">+ Thêm Video YouTube</button>
        </div>
      </div>
    `;
  }

  wrap.innerHTML = `
    <div class="home-showcase-card">
      ${headerHtml}
      ${videoStageHtml}
      <div class="home-showcase-foot">
        <span class="text-muted" style="font-size:12px">Hỗ trợ tiết kiệm RAM: Chỉ nạp trình phát khi bấm Xem</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn-secondary btn-sm" onclick="navigateTo('videos')">Kho Bài Giảng Đầy Đủ →</button>
        </div>
      </div>
    </div>
  `;
}

async function runHomeShowcaseYtSearch() {
  const q = document.getElementById('home-showcase-yt-query')?.value.trim() || '';
  if (!q) {
    if (typeof searchEntYoutubeInApp === 'function') {
      await searchEntYoutubeInApp('thịnh hành youtube việt nam', { silent: true });
      homeShowcaseSelectedEntYtId = '';
      renderHomeMediaShowcase(false);
    }
    return;
  }
  const parsed = typeof parseClientYouTubeSource === 'function' ? parseClientYouTubeSource(q) : null;
  if (parsed && parsed.kind === 'video') {
    if (typeof pauseMusicBeforeYoutubePlay === 'function') pauseMusicBeforeYoutubePlay();
    if (typeof cachedEntYtSearchResults !== 'undefined') {
      cachedEntYtSearchResults = [
        {
          id: `ytsearch_${parsed.youtubeId}`,
          youtubeId: parsed.youtubeId,
          title: 'Video YouTube theo link nhanh',
          channelOrAuthor: 'YouTube',
          youtubeUrl: `https://www.youtube.com/watch?v=${parsed.youtubeId}`
        },
        ...cachedEntYtSearchResults.filter(x => x.youtubeId !== parsed.youtubeId)
      ];
    }
    homeShowcaseSelectedEntYtId = parsed.youtubeId;
    homeShowcasePlayingEntYtId = parsed.youtubeId;
    renderHomeMediaShowcase(false);
    return;
  }
  if (typeof searchEntYoutubeInApp === 'function') {
    await searchEntYoutubeInApp(q, { silent: true });
    homeShowcaseSelectedEntYtId = '';
    homeShowcasePlayingEntYtId = '';
    renderHomeMediaShowcase(false);
  }
}

function renderReleaseBanner() {
  const el = document.getElementById('release-announcement-banner');
  if (!el || !currentUser) return;
  if (localStorage.getItem('release_1_6_2_banner_hidden') === '1') {
    el.innerHTML = '';
    return;
  }
  const appBadge = isRunningAsApp()
    ? `${rmIcon('laptop', 13)} RMClass App V.1.6.2 (Bundled + OTA)`
    : `${rmIcon('videos', 13)} YOUTUBE & DARK MODE • V.1.6.2`;

  el.innerHTML = `
    <div class="release-banner-card">
      <div class="release-banner-top">
        <span class="release-banner-badge">${appBadge}</span>
        <button type="button" class="release-banner-dismiss" onclick="localStorage.setItem('release_1_6_2_banner_hidden','1'); renderReleaseBanner();"><i class="fas fa-times"></i> Ẩn thông báo</button>
      </div>
      <h3><img src="/icons/icon-192.png" alt="RMClass" class="rm-logo-img rm-logo-sm" style="margin-right:6px"/> Release 1.6.2 — Khu Xem &amp; Tìm Kiếm YouTube Trực Tiếp, Studio Tự Kéo Thả Bố Cục &amp; Dark Mode Chuẩn!</h3>
      <p>
        Nâng cấp toàn diện mục <strong>Giải trí → YouTube</strong> cho phép tìm kiếm &amp; phát video/playlist YouTube ngay trong web, bổ sung <strong>8 bố cục + Studio tự thiết kế khối Trang chủ</strong>, tự đăng nhập ngay sau khi đăng ký, giữ nguyên hình nền khi đổi giao diện và sửa triệt để <strong>Dark Mode</strong>!
      </p>
      <div class="release-banner-actions">
        <button type="button" class="btn-sm" style="background:#FFF8E1;color:#1A233A;font-weight:800;border:none;padding:8px 14px;border-radius:8px;cursor:pointer" onclick="openEntertainmentYoutubeTab()">
          <i class="fab fa-youtube" style="color:#EF4444"></i> Thử YouTube Ngay
        </button>
        <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.4);padding:8px 14px;border-radius:8px;cursor:pointer" onclick="if (typeof initSettingsPage==='function'){ initSettingsPage('layout'); } navigateTo('settings')">
          ${rmIcon('layout', 14)} Tự Thiết Kế Bố Cục
        </button>
        <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.4);padding:8px 14px;border-radius:8px;cursor:pointer" onclick="openEntertainmentGamesTab()">
          ${rmIcon('games', 14)} Chơi Minigame
        </button>
        <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.4);padding:8px 14px;border-radius:8px;cursor:pointer" onclick="openTermsModal('all')">
          ${rmIcon('file', 14)} Điều khoản 1.6.2
        </button>
      </div>
    </div>
  `;
}

function dismissReleaseBanner() {
  localStorage.setItem('release_1_6_1_banner_hidden', '1');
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
          ${sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">Lớp ${c.name}</option>`).join('')}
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

function compareTextAZ(a, b) {
  return String(a || '').trim().localeCompare(String(b || '').trim(), 'vi', { numeric: true, sensitivity: 'base' });
}

function compareUserNameAZ(a, b, fullStringFirst = false) {
  const na = String(a?.fullName || a?.nickname || a?.email || '').trim().replace(/\s+/g, ' ');
  const nb = String(b?.fullName || b?.nickname || b?.email || '').trim().replace(/\s+/g, ' ');
  if (fullStringFirst || na.includes('@') || nb.includes('@') || !na.includes(' ') || !nb.includes(' ')) {
    return compareTextAZ(na, nb);
  }
  const pa = na.split(' ');
  const pb = nb.split(' ');
  const givenCmp = compareTextAZ(pa[pa.length - 1], pb[pb.length - 1]);
  if (givenCmp !== 0) return givenCmp;
  return compareTextAZ(na, nb);
}

function sortClassesAZ(list) {
  return [...(list || [])].sort((a, b) => compareTextAZ(a?.name || '', b?.name || ''));
}

function sortSubjectsAZ(list) {
  return [...(list || [])].sort((a, b) => compareTextAZ(a?.name || '', b?.name || ''));
}

function sortGroupsAZ(list) {
  return [...(list || [])].sort((a, b) => compareTextAZ(a?.name || '', b?.name || ''));
}

function sortUsersAZ(list, fullStringFirst = false) {
  return [...(list || [])].sort((a, b) => compareUserNameAZ(a, b, fullStringFirst));
}

function sortUidsByUserAZ(uids) {
  return [...(uids || [])].sort((uidA, uidB) => {
    const ua = allUsers?.[uidA] || { fullName: uidA };
    const ub = allUsers?.[uidB] || { fullName: uidB };
    return compareUserNameAZ(ua, ub, false);
  });
}

function getValidClassStudentUids(cls) {
  const rawUids = Object.keys(cls?.students || {});
  const valid = (!allUsers || Object.keys(allUsers).length === 0)
    ? rawUids
    : rawUids.filter(uid => Boolean(allUsers[uid]));
  return typeof sortUidsByUserAZ === 'function' ? sortUidsByUserAZ(valid) : valid;
}

function formatStudentDisplayName(uid, fallbackLabel = 'Thành viên chưa đồng bộ') {
  const u = allUsers?.[uid];
  if (u) {
    const name = (u.fullName || u.nickname || u.email || '').trim();
    if (name) return name;
  }
  return fallbackLabel;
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

    const hasLoadedUsers = Boolean(allUsers && Object.keys(allUsers).length > 0);
    const validPinned = cachedPinnedHonors.filter(h => !hasLoadedUsers || Boolean(allUsers[h.uid]));
    const pinnedHtml = validPinned.length > 0 ? `
      <div style="margin-bottom:20px">
        <div style="font-size:14px;font-weight:700;color:#B71C1C;margin-bottom:10px;display:flex;align-items:center;gap:6px">
          ${rmIcon('pin', 14)} Học Sinh Được Ghim Vinh Danh
        </div>
        <div class="pinned-honors-grid">
          ${validPinned.map(h => {
            const u = allUsers[h.uid] || {};
            const clsName = allClasses[h.classId]?.name || (u.classId ? allClasses[u.classId]?.name : '');
            const pinDisplayName = formatStudentDisplayName(h.uid, h.studentName || 'Học sinh');
            return `
              <div class="pinned-honor-card">
                <div class="pin-badge">
                  <span class="badge badge-warning">${rmIcon('pin', 11)} Vinh danh</span>
                  ${staff ? `<button class="btn-icon" title="Bỏ ghim" onclick="unpinHonorStudent('${h.id}')"><i class="fas fa-times" style="color:var(--danger);font-size:12px"></i></button>` : ''}
                </div>
                <div class="podium-avatar clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(h.uid)}')" title="Xem hồ sơ &amp; nhạc chủ đề" style="width:48px;height:48px;border:2px solid #FFB300">${renderAvatarHtml(u, 'star')}</div>
                <div style="flex:1;min-width:0;padding-top:2px">
                  <div class="clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(h.uid)}')" style="font-weight:800;font-size:14px;color:var(--primary-dark)">${escapeHtml(pinDisplayName)}</div>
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
              const rankName = formatStudentDisplayName(r.uid, r.studentName || 'Thành viên');
              return `
                <div class="podium-item rank-${idx + 1} clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(r.uid)}')" title="Xem hồ sơ &amp; nhạc chủ đề">
                  <div class="podium-medal">${medals[idx]}</div>
                  <div class="podium-avatar">${renderAvatarHtml(u, 'student')}</div>
                  <div class="podium-info">
                    <div class="podium-name">${escapeHtml(rankName)}</div>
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
                    const restName = formatStudentDisplayName(r.uid, r.studentName || 'Thành viên');
                    return `
                      <tr>
                        <td><strong>#${idx + 4}</strong></td>
                        <td>
                          <div class="clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(r.uid)}')" style="display:flex;align-items:center;gap:8px" title="Xem hồ sơ &amp; nhạc chủ đề">
                            <span style="width:28px;height:28px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(u, 'student')}</span>
                            <span><strong>${escapeHtml(restName)}</strong> ${getClassRoleBadge(u.classRole)}</span>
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
  const students = sortUsersAZ(Object.values(allUsers).filter(u => u.role === 'student'));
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

// ===== CÀI ĐẶT TÀI KHOẢN, BANNER, WALLPAPER APP & NHẠC CHỦ ĐỀ (V.1.5.3 PERSONAL PATCH) =====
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

const PERSONAL_BANNER_PRESETS = [
  { val: '', label: 'Mặc định', css: 'linear-gradient(135deg, #0D47A1 0%, #1565C0 55%, #00796B 100%)' },
  { val: 'preset:banner-school', label: 'Học đường', css: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 52%, #0EA5E9 100%)' },
  { val: 'preset:banner-aurora', label: 'Cực quang', css: 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 45%, #10B981 100%)' },
  { val: 'preset:banner-sunset', label: 'Hoàng hôn', css: 'linear-gradient(135deg, #9A3412 0%, #F97316 48%, #EC4899 100%)' },
  { val: 'preset:banner-sakura', label: 'Anh đào', css: 'linear-gradient(135deg, #9D174D 0%, #EC4899 50%, #F9A8D4 100%)' },
  { val: 'preset:banner-galaxy', label: 'Ngân hà', css: 'linear-gradient(135deg, #1E1B4B 0%, #6D28D9 52%, #06B6D4 100%)' },
  { val: 'preset:banner-forest', label: 'Rừng xanh', css: 'linear-gradient(135deg, #064E3B 0%, #059669 55%, #6EE7B7 100%)' },
  { val: 'preset:banner-gold', label: 'Vinh danh', css: 'linear-gradient(135deg, #78350F 0%, #D97706 52%, #FDE047 100%)' },
  { val: 'preset:banner-ocean', label: 'Đại dương', css: 'linear-gradient(135deg, #0C4A6E 0%, #0284C7 52%, #2DD4BF 100%)' }
];

const PERSONAL_WALLPAPER_PRESETS = [
  { val: '', label: 'Vở ô ly (Mặc định)', css: 'linear-gradient(145deg, #DCEBFB 0%, #EAF4EC 52%, #FDF5E4 100%)' },
  {
    val: 'preset:wp-starry',
    label: 'Đêm sao',
    css: 'url("data:image/svg+xml,%3Csvg width=%27160%27 height=%27160%27 viewBox=%270 0 160 160%27 xmlns=%27http://www.w3.org/2000/svg%27%3E%3Ccircle cx=%2724%27 cy=%2728%27 r=%271.6%27 fill=%27%23FEF08A%27 opacity=%270.75%27/%3E%3Ccircle cx=%27112%27 cy=%2742%27 r=%271.2%27 fill=%27%23FFFFFF%27 opacity=%270.6%27/%3E%3Ccircle cx=%2778%27 cy=%27118%27 r=%271.8%27 fill=%27%237DD3FC%27 opacity=%270.7%27/%3E%3Ccircle cx=%27142%27 cy=%27130%27 r=%271.4%27 fill=%27%23FEF08A%27 opacity=%270.55%27/%3E%3C/svg%3E"), radial-gradient(circle at 20% 20%, rgba(56,189,248,0.22), transparent 40%), linear-gradient(135deg, #0B1120 0%, #1E1B4B 55%, #0F172A 100%)'
  },
  {
    val: 'preset:wp-sakura',
    label: 'Anh đào',
    css: 'radial-gradient(circle at 15% 15%, rgba(244,114,182,0.28), transparent 38%), radial-gradient(circle at 85% 80%, rgba(251,113,133,0.24), transparent 42%), linear-gradient(145deg, #FFF1F2 0%, #FCE7F3 50%, #FDE68A 100%)'
  },
  {
    val: 'preset:wp-lofi',
    label: 'Lo-Fi Chill',
    css: 'radial-gradient(circle at 80% 18%, rgba(167,139,250,0.34), transparent 36%), radial-gradient(circle at 18% 82%, rgba(45,212,191,0.26), transparent 40%), linear-gradient(145deg, #1E1B4B 0%, #312E81 48%, #4C1D95 100%)'
  },
  {
    val: 'preset:wp-ocean',
    label: 'Biển xanh',
    css: 'radial-gradient(circle at 10% 10%, rgba(186,230,253,0.45), transparent 40%), linear-gradient(155deg, #0284C7 0%, #0EA5E9 45%, #2DD4BF 100%)'
  },
  {
    val: 'preset:wp-forest',
    label: 'Rừng thông',
    css: 'radial-gradient(circle at 85% 12%, rgba(167,243,208,0.3), transparent 36%), linear-gradient(145deg, #064E3B 0%, #047857 52%, #10B981 100%)'
  },
  {
    val: 'preset:wp-sunset',
    label: 'Hoàng hôn',
    css: 'radial-gradient(circle at 75% 22%, rgba(254,240,138,0.35), transparent 38%), linear-gradient(145deg, #7C2D12 0%, #EA580C 48%, #FB7185 100%)'
  },
  {
    val: 'preset:wp-minimal-dark',
    label: 'Đêm dịu mắt',
    css: 'linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(145deg, #0F172A 0%, #1E293B 100%)'
  },
  {
    val: 'preset:wp-pastel-grid',
    label: 'Sổ tay Pastel',
    css: 'radial-gradient(circle at 12% 16%, rgba(147,197,253,0.35), transparent 34%), radial-gradient(circle at 88% 82%, rgba(167,243,208,0.35), transparent 38%), linear-gradient(145deg, #EFF6FF 0%, #F5F3FF 50%, #ECFDF5 100%)'
  }
];

function isSafeMediaImgUrl(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (/^https:\/\/[^\s<>"'`\\)]+$/i.test(trimmed) && trimmed.length <= 700) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 950000) return true;
  return false;
}

function getBannerBackgroundCss(bannerVal) {
  const val = String(bannerVal || '').trim();
  if (!val) return '';
  const preset = PERSONAL_BANNER_PRESETS.find(p => p.val === val);
  if (preset) return preset.css;
  if (isSafeMediaImgUrl(val)) return `url("${val}")`;
  return '';
}

function getWallpaperBackgroundCss(wpVal) {
  const val = String(wpVal || '').trim();
  if (!val) return '';
  const preset = PERSONAL_WALLPAPER_PRESETS.find(p => p.val === val);
  if (preset) return preset.css;
  if (isSafeMediaImgUrl(val)) return `url("${val}")`;
  return '';
}

function applyPersonalWallpaper(userOrUrl = currentUser, optDim = null) {
  const layer = document.getElementById('app-personal-wallpaper');
  if (!layer || !document.body) return;
  const prefs = typeof readUiPreferences === 'function' ? readUiPreferences() : null;
  const wpBlocked = Boolean(prefs && (prefs.disableWallpapers || prefs.potatoTier === 'potato-ultra'));

  const isStringArg = typeof userOrUrl === 'string';
  const userObj = isStringArg ? (typeof currentUser !== 'undefined' ? currentUser : null) : userOrUrl;
  const fallbackWp = (!isStringArg && userObj?.uid && typeof allUsers !== 'undefined')
    ? allUsers[userObj.uid]?.wallpaper
    : '';
  const wpVal = String(isStringArg ? userOrUrl : (userObj?.wallpaper || fallbackWp || '')).trim();
  const cssBg = wpBlocked ? '' : getWallpaperBackgroundCss(wpVal);
  if ((!isStringArg && !userObj) || !cssBg) {
    layer.classList.add('hidden');
    layer.style.backgroundImage = '';
    layer.style.removeProperty('--wp-dim');
    document.body.classList.remove('has-personal-wallpaper');
    return;
  }
  const rawDim = typeof optDim === 'number'
    ? optDim
    : (typeof userObj?.wallpaperDim === 'number' ? userObj.wallpaperDim : 28);
  const clamped = Math.max(0, Math.min(75, Number(rawDim)));
  layer.style.backgroundImage = cssBg;
  layer.style.setProperty('--wp-dim', String((clamped / 100).toFixed(2)));
  layer.classList.remove('hidden');
  document.body.classList.add('has-personal-wallpaper');
}

function getRoleDisplayPill(role) {
  if (role === 'admin') return `<span class="role-badge role-admin">${rmRoleIcon('admin', 12)} Admin</span>`;
  if (role === 'modder') return `<span class="role-badge role-modder">${rmRoleIcon('modder', 12)} Modder</span>`;
  if (role === 'teacher') return `<span class="role-badge role-teacher">${rmRoleIcon('teacher', 12)} Giáo viên</span>`;
  return `<span class="role-badge role-student">${rmRoleIcon('student', 12)} Học sinh</span>`;
}

async function openUserProfileModal(uid) {
  if (!uid) return;
  if (typeof fetchMusicTracks === 'function') fetchMusicTracks(false).catch(() => {});

  let u = uid === currentUser?.uid
    ? { ...(allUsers[uid] || {}), ...currentUser }
    : allUsers[uid];

  if (!u) {
    try {
      const res = await apiCall(`/api/user/${encodeURIComponent(uid)}`);
      if (res.success && res.user) u = res.user;
    } catch {}
  }
  if (!u) {
    showToast('Không tìm thấy thông tin tài khoản!', 'warning');
    return;
  }

  const isSelf = Boolean(currentUser && u.uid === currentUser.uid);
  const bannerCss = getBannerBackgroundCss(u.banner) || 'linear-gradient(135deg, #0D47A1 0%, #1565C0 55%, #00796B 100%)';
  const clsName = u.classId ? (allClasses[u.classId]?.name || '') : '';
  const song = u.themeSong && u.themeSong.url ? u.themeSong : null;

  openModal(`
    <div class="profile-card-modal">
      <div class="profile-banner-cover profile-banner-lg" style="background-image:${escapeHtml(bannerCss)}">
        <div class="profile-banner-overlay"></div>
        <span class="profile-banner-tag">${rmIcon('banner', 12)} ${u.banner ? 'Ảnh Banner tài khoản' : 'Banner mặc định'}</span>
      </div>
      <div class="profile-head-row">
        <div class="profile-avatar-xl">${renderAvatarHtml(u, 'student')}</div>
        <div style="flex:1;min-width:170px;padding-top:40px">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <strong style="font-size:18px;color:var(--primary-dark)">${escapeHtml(u.fullName || u.email || 'Thành viên')}</strong>
            ${u.nickname ? `<span class="nickname-badge">${rmIcon('tag', 11)} ${escapeHtml(u.nickname)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px">
            ${getRoleDisplayPill(u.role)}
            ${u.classRole ? getClassRoleBadge(u.classRole) : ''}
            ${clsName ? `<span class="badge badge-primary">${rmIcon('school', 11)} Lớp ${escapeHtml(clsName)}</span>` : ''}
            ${u.studentCode ? `<span class="badge profile-code-badge">${rmIcon('book', 11)} ${escapeHtml(u.studentCode)}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="profile-bio-box" style="margin-top:14px">
        <div style="font-size:11.5px;font-weight:700;color:var(--text-light);margin-bottom:3px;text-transform:uppercase">Khẩu hiệu / Giới thiệu</div>
        <div style="font-size:13.5px;color:var(--text);line-height:1.5">
          ${u.bio ? escapeHtml(u.bio) : '<span class="text-muted">Chưa viết khẩu hiệu cá nhân.</span>'}
        </div>
      </div>

      <div class="profile-theme-song-card">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
          ${rmIconBadge('headphones', 'indigo', 20)}
          <div style="min-width:0">
            <div class="profile-theme-song-label">Nhạc chủ đề tài khoản</div>
            ${song ? `
              <div style="font-weight:800;font-size:14px;color:var(--primary-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(song.title || 'Nhạc chủ đề')}</div>
              <div class="text-muted" style="font-size:12px">
                ${escapeHtml(song.artist || 'Nhạc cá nhân')} • ${song.kind === 'youtube' ? 'YouTube' : 'Audio Link'}
              </div>
            ` : `<div class="text-muted" style="font-size:12.5px">Chưa cài đặt nhạc chủ đề cá nhân.</div>`}
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          ${song ? `
            <button type="button" class="profile-theme-play-btn" data-theme-song-uid="${escapeHtml(u.uid)}" onclick="playUserThemeSong('${escapeHtml(u.uid)}')">
              <i class="fas fa-play"></i> Phát nhạc chủ đề
            </button>
          ` : isSelf ? `
            <button type="button" class="btn-primary btn-sm" onclick="openAccountSettings('music')">
              ${rmIcon('headphones', 13)} Cài nhạc ngay
            </button>
          ` : ''}
        </div>
      </div>

      <div class="form-actions" style="margin-top:16px">
        ${isSelf ? `<button type="button" class="btn-primary" onclick="openAccountSettings('banner')"><i class="fas fa-sliders-h"></i> Tùy chỉnh Hồ sơ / Banner / Wallpaper / Nhạc</button>` : ''}
        ${u.role === 'student' && (isStaff() || isLopTruong() || isSelf) && u.classId ? `
          <button type="button" class="btn-success" onclick="closeModal(); navigateTo('grades'); setTimeout(async()=>{ const cSel=document.getElementById('grades-class-select'); if(cSel){ cSel.value='${escapeHtml(u.classId)}'; await loadGradesForClass(); } const sSel=document.getElementById('grades-student-select'); if(sSel){ sSel.value='${escapeHtml(u.uid)}'; loadStudentGrades(); } }, 200);">
            <i class="fas fa-table"></i> Xem bảng điểm
          </button>
        ` : ''}
        <button type="button" class="btn-secondary" onclick="closeModal()">Đóng</button>
      </div>
    </div>
  `);
  if (typeof syncProfileThemeButtonsUI === 'function') syncProfileThemeButtonsUI();
}

let selectedSettingsAvatar = '';
let selectedSettingsBanner = '';
let selectedSettingsWallpaper = '';
let selectedSettingsWallpaperDim = 28;
let activeAccountCustomTab = 'avatar';

async function openAccountSettings(initialTab = 'avatar') {
  if (!currentUser) return;
  const profile = { ...(allUsers[currentUser.uid] || {}), ...currentUser };
  selectedSettingsAvatar = profile.avatar || '';
  selectedSettingsBanner = profile.banner || '';
  selectedSettingsWallpaper = profile.wallpaper || '';
  selectedSettingsWallpaperDim = typeof profile.wallpaperDim === 'number' ? profile.wallpaperDim : 28;
  activeAccountCustomTab = ['avatar', 'banner', 'wallpaper', 'music'].includes(initialTab) ? initialTab : 'avatar';
  window.__rmRevertWallpaperOnModalClose = true;

  const song = profile.themeSong && profile.themeSong.url ? profile.themeSong : {};
  const bannerCss = getBannerBackgroundCss(selectedSettingsBanner) || PERSONAL_BANNER_PRESETS[0].css;

  openModal(`
    <div class="modal-title"><i class="fas fa-user-cog"></i> Cài đặt &amp; Tùy chỉnh tài khoản</div>

    <div class="profile-identity-card" id="settings-profile-card-preview">
      <div id="settings-banner-preview" class="profile-banner-cover" style="background-image:${escapeHtml(bannerCss)}">
        <div class="profile-banner-overlay"></div>
        <span class="profile-banner-tag">${rmIcon('banner', 12)} Banner tài khoản</span>
      </div>
      <div class="profile-head-row">
        <div id="settings-avatar-preview" class="profile-avatar-xl">${renderAvatarHtml(profile, 'student')}</div>
        <div style="flex:1;min-width:170px;padding-top:38px">
          <div style="font-weight:800;font-size:16px;color:var(--primary-dark)">
            ${escapeHtml(profile.fullName || currentUser.email)}
            ${profile.nickname ? `<span class="nickname-badge" style="margin-left:6px">${rmIcon('tag', 11)} ${escapeHtml(profile.nickname)}</span>` : ''}
          </div>
          <div class="text-muted" style="font-size:12.5px">${escapeHtml(currentUser.email)} &nbsp;|&nbsp; ${currentUser.role === 'admin' ? `${rmRoleIcon('admin', 12)} Admin` : currentUser.role === 'modder' ? `${rmRoleIcon('modder', 12)} Modder` : currentUser.role === 'teacher' ? `${rmRoleIcon('teacher', 12)} Giáo viên` : `${rmRoleIcon('student', 12)} Học sinh`}</div>
        </div>
      </div>
      <div id="settings-email-verify-row" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px">
        ${currentUser.emailVerified
          ? `<span class="badge badge-success">${rmIcon('check', 11)} Email đã xác minh</span>`
          : `<span class="badge badge-warning">${rmIcon('warning', 11)} Email chưa xác minh</span>
             <button type="button" class="btn-primary btn-sm" style="padding:3px 9px;font-size:11.5px" onclick="sendVerificationEmailClient()"><i class="fas fa-paper-plane"></i> Gửi xác minh</button>
             <button type="button" class="btn-success btn-sm" style="padding:3px 9px;font-size:11.5px" onclick="syncMyEmailVerificationStatus()"><i class="fas fa-sync"></i> Kiểm tra</button>`}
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

    <!-- 4 Tab Tùy chỉnh Cá nhân 1.5.3 -->
    <div class="acct-custom-tabs">
      <button type="button" class="acct-custom-tab ${activeAccountCustomTab === 'avatar' ? 'active' : ''}" data-acct-tab="avatar" onclick="switchAccountCustomTab('avatar')">
        ${rmIcon('user', 14)} Avatar
      </button>
      <button type="button" class="acct-custom-tab ${activeAccountCustomTab === 'banner' ? 'active' : ''}" data-acct-tab="banner" onclick="switchAccountCustomTab('banner')">
        ${rmIcon('banner', 14)} Ảnh Banner
      </button>
      <button type="button" class="acct-custom-tab ${activeAccountCustomTab === 'wallpaper' ? 'active' : ''}" data-acct-tab="wallpaper" onclick="switchAccountCustomTab('wallpaper')">
        ${rmIcon('wallpaper', 14)} Wallpaper App
      </button>
      <button type="button" class="acct-custom-tab ${activeAccountCustomTab === 'music' ? 'active' : ''}" data-acct-tab="music" onclick="switchAccountCustomTab('music')">
        ${rmIcon('headphones', 14)} Nhạc Chủ Đề
      </button>
    </div>

    <!-- Panel 1: Avatar -->
    <div id="acct-tab-avatar" class="acct-custom-panel ${activeAccountCustomTab === 'avatar' ? '' : 'hidden'}">
      <div class="form-group">
        <label>Chọn Avatar Vector có sẵn</label>
        <div class="avatar-picker-grid">
          ${PRESET_AVATARS.map(p => `
            <button type="button" class="avatar-option ${selectedSettingsAvatar === p.val ? 'selected' : ''}" title="${escapeHtml(p.label)}" onclick="selectPresetAvatar('${p.val}', this)">${renderAvatarHtml({ avatar: p.val }, p.icon)}</button>
          `).join('')}
        </div>
      </div>
      <div class="form-group">
        <label>Hoặc tải ảnh đại diện từ máy / dán link ảnh</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input type="file" id="settings-avatar-file" accept="image/*" style="display:none" onchange="handleAvatarFileUpload(this)"/>
          <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('settings-avatar-file').click()">
            <i class="fas fa-upload"></i> Chọn ảnh từ máy
          </button>
          <input type="text" id="settings-avatar-url" class="form-input" style="flex:1;min-width:180px" value="${selectedSettingsAvatar.startsWith('http') ? escapeHtml(selectedSettingsAvatar) : ''}" placeholder="Hoặc dán URL ảnh (https://...)" oninput="previewAvatarUrl(this.value)"/>
        </div>
      </div>
    </div>

    <!-- Panel 2: Ảnh Banner Tài Khoản -->
    <div id="acct-tab-banner" class="acct-custom-panel ${activeAccountCustomTab === 'banner' ? '' : 'hidden'}">
      <div class="form-group">
        <label>${rmIcon('banner', 14)} Chọn mẫu Banner hoặc tải ảnh bìa cho tài khoản</label>
        <div class="preset-thumb-grid" id="banner-preset-grid">
          ${PERSONAL_BANNER_PRESETS.map(b => `
            <button type="button" class="preset-thumb-btn ${selectedSettingsBanner === b.val ? 'selected' : ''}" data-banner-val="${escapeHtml(b.val)}" onclick="selectPresetBanner('${escapeHtml(b.val)}', this)">
              <span class="preset-thumb-swatch" style="background-image:${escapeHtml(b.css)}"></span>
              <span>${escapeHtml(b.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="form-group">
        <label>Hoặc tải ảnh Banner từ máy (tự căn tỉ lệ rộng) / dán link HTTPS</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input type="file" id="settings-banner-file" accept="image/*" style="display:none" onchange="handleBannerFileUpload(this)"/>
          <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('settings-banner-file').click()">
            <i class="fas fa-image"></i> Tải ảnh Banner
          </button>
          <input type="url" id="settings-banner-url" class="form-input" style="flex:1;min-width:180px" value="${selectedSettingsBanner.startsWith('http') ? escapeHtml(selectedSettingsBanner) : ''}" placeholder="Dán URL ảnh banner (https://...)" oninput="previewBannerUrl(this.value)"/>
          <button type="button" class="btn-secondary btn-sm" onclick="selectPresetBanner('', null)">Gỡ Banner</button>
        </div>
      </div>
    </div>

    <!-- Panel 3: Wallpaper Cá Nhân Toàn App -->
    <div id="acct-tab-wallpaper" class="acct-custom-panel ${activeAccountCustomTab === 'wallpaper' ? '' : 'hidden'}">
      <div class="form-group">
        <label>${rmIcon('wallpaper', 14)} Hình nền (Wallpaper) cá nhân phủ toàn ứng dụng</label>
        <div class="preset-thumb-grid" id="wallpaper-preset-grid">
          ${PERSONAL_WALLPAPER_PRESETS.map(w => `
            <button type="button" class="preset-thumb-btn ${selectedSettingsWallpaper === w.val ? 'selected' : ''}" data-wp-val="${escapeHtml(w.val)}" onclick="selectPresetWallpaper('${escapeHtml(w.val)}', this)">
              <span class="preset-thumb-swatch" style="background-image:${escapeHtml(w.css)}"></span>
              <span>${escapeHtml(w.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="form-group">
        <label>Hoặc tải hình nền riêng từ máy / dán link HTTPS</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input type="file" id="settings-wallpaper-file" accept="image/*" style="display:none" onchange="handleWallpaperFileUpload(this)"/>
          <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('settings-wallpaper-file').click()">
            <i class="fas fa-upload"></i> Chọn ảnh Wallpaper
          </button>
          <input type="url" id="settings-wallpaper-url" class="form-input" style="flex:1;min-width:180px" value="${selectedSettingsWallpaper.startsWith('http') ? escapeHtml(selectedSettingsWallpaper) : ''}" placeholder="Dán URL hình nền (https://...)" oninput="previewWallpaperUrl(this.value)"/>
          <button type="button" class="btn-secondary btn-sm" onclick="selectPresetWallpaper('', null)">Về mặc định</button>
        </div>
      </div>
      <div class="form-group wallpaper-dim-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <label style="margin:0;font-size:12.5px">Độ dịu nền tối (giúp dễ đọc chữ trên Wallpaper)</label>
          <strong id="settings-wp-dim-label" style="font-size:12.5px;color:var(--primary)">${selectedSettingsWallpaperDim}%</strong>
        </div>
        <input type="range" id="settings-wallpaper-dim" min="0" max="75" step="5" value="${selectedSettingsWallpaperDim}" style="width:100%" oninput="updateWallpaperDimSlider(this.value)"/>
      </div>
    </div>

    <!-- Panel 4: Nhạc Chủ Đề Tài Khoản -->
    <div id="acct-tab-music" class="acct-custom-panel ${activeAccountCustomTab === 'music' ? '' : 'hidden'}">
      <div class="form-group">
        <label>${rmIcon('headphones', 14)} Chọn nhanh từ Phòng Nhạc lớp</label>
        <select id="settings-themesong-preset" class="form-select" style="width:100%" onchange="applyThemeSongPresetSelect(this.value)">
          <option value="">-- Hoặc nhập link YouTube / MP3 bên dưới --</option>
        </select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Tên bài hát chủ đề</label>
          <input type="text" id="settings-themesong-title" class="form-input" maxlength="120" value="${escapeHtml(song.title || '')}" placeholder="VD: Giai điệu tuổi học trò..."/>
        </div>
        <div class="form-group">
          <label>Nghệ sĩ / Nguồn</label>
          <input type="text" id="settings-themesong-artist" class="form-input" maxlength="80" value="${escapeHtml(song.artist || '')}" placeholder="VD: Chill Beats..."/>
        </div>
      </div>
      <div class="form-group">
        <label>Link YouTube hoặc file âm thanh HTTPS (.mp3 / .m4a / .ogg)</label>
        <input type="url" id="settings-themesong-url" class="form-input" value="${escapeHtml(song.url || '')}" placeholder="https://www.youtube.com/watch?v=... hoặc https://.../song.mp3"/>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <button type="button" class="btn-success btn-sm" onclick="previewAccountThemeSong()">
          <i class="fas fa-play"></i> Nghe thử nhạc chủ đề
        </button>
        <button type="button" class="btn-secondary btn-sm" onclick="clearAccountThemeSongInputs()">
          <i class="fas fa-times"></i> Xóa nhạc chủ đề
        </button>
      </div>
    </div>

    <div class="form-actions" style="margin-top:12px">
      <button class="btn-primary" onclick="saveAccountSettings()"><i class="fas fa-save"></i> Lưu thông tin &amp; tùy chỉnh</button>
      <button class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>

    <div class="divider"></div>
    <div class="acct-sec-card acct-sec-pwd">
      <div class="acct-sec-title">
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

    <div class="acct-sec-card acct-sec-security">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <div class="acct-sec-title danger" style="margin-bottom:0"><i class="fas fa-shield-alt"></i> Trung Tâm Bảo Mật Tài Khoản</div>
        <button type="button" class="btn-danger btn-sm" onclick="revokeAllMySessions()">
          <i class="fas fa-sign-out-alt"></i> Đăng xuất mọi thiết bị
        </button>
      </div>
      <div id="settings-security-activity">
        <p class="text-muted">${rmIcon('refresh', 14)} Đang tải lịch sử đăng nhập &amp; trạng thái bảo mật...</p>
      </div>
    </div>

    <div class="acct-sec-card acct-sec-ota" style="margin-bottom:0">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <div class="acct-sec-title indigo" style="margin-bottom:0">${rmIcon('sync', 15)} Cập Nhật Ứng Dụng &amp; Chế Độ Offline</div>
        <span class="version-pill-dark">V.1.6.2</span>
      </div>
      <p class="text-muted" style="margin:0 0 10px;font-size:12px">
        Kiểm tra phiên bản mới nhất từ máy chủ hoặc bật lưu tạm dữ liệu để vẫn xem được bảng điểm khi mất mạng.
      </p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-primary btn-sm" onclick="checkManualAppUpdate(false)">${rmIcon('sync', 13)} Kiểm tra bản mới</button>
        <button type="button" class="btn-success btn-sm" onclick="checkManualAppUpdate(true)">${rmIcon('refresh', 13)} Làm mới ứng dụng</button>
        <button type="button" class="btn-secondary btn-sm" onclick="closeModal(); openOfflineConfigModal()">${rmIcon('offline', 13)} Cài đặt Offline</button>
      </div>
      <div id="settings-ota-status" style="margin-top:8px;display:none"></div>
    </div>
  `);
  loadAccountSecurityActivity();
  if (typeof fetchMusicTracks === 'function') {
    fetchMusicTracks(false).then(populateAccountThemeSongPresets).catch(() => {});
  } else {
    populateAccountThemeSongPresets();
  }
}

function switchAccountCustomTab(tab) {
  activeAccountCustomTab = tab;
  document.querySelectorAll('.acct-custom-tab').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-acct-tab') === tab);
  });
  document.querySelectorAll('.acct-custom-panel').forEach(p => {
    p.classList.toggle('hidden', p.id !== `acct-tab-${tab}`);
  });
}

function populateAccountThemeSongPresets() {
  const sel = document.getElementById('settings-themesong-preset');
  if (!sel || typeof getAllMusicTracks !== 'function') return;
  const list = getAllMusicTracks().filter(t => t && t.kind !== 'local' && t.url);
  sel.innerHTML = `<option value="">-- Chọn từ ${list.length} bài trong Phòng Nhạc (hoặc dán link dưới) --</option>` +
    list.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.title)}${t.artist ? ` — ${escapeHtml(t.artist)}` : ''} (${t.kind === 'youtube' ? 'YouTube' : 'Audio'})</option>`).join('');
}

function applyThemeSongPresetSelect(trackId) {
  if (!trackId || typeof getAllMusicTracks !== 'function') return;
  const t = getAllMusicTracks().find(x => x.id === trackId);
  if (!t) return;
  const titleEl = document.getElementById('settings-themesong-title');
  const artistEl = document.getElementById('settings-themesong-artist');
  const urlEl = document.getElementById('settings-themesong-url');
  if (titleEl) titleEl.value = t.title || '';
  if (artistEl) artistEl.value = t.artist || '';
  if (urlEl) urlEl.value = t.url || '';
}

function previewAccountThemeSong() {
  const title = document.getElementById('settings-themesong-title')?.value.trim() || '';
  const artist = document.getElementById('settings-themesong-artist')?.value.trim() || '';
  const url = document.getElementById('settings-themesong-url')?.value.trim() || '';
  if (typeof playPreviewThemeSong === 'function') {
    playPreviewThemeSong({ title, artist, url });
  }
}

function clearAccountThemeSongInputs() {
  const sel = document.getElementById('settings-themesong-preset');
  const titleEl = document.getElementById('settings-themesong-title');
  const artistEl = document.getElementById('settings-themesong-artist');
  const urlEl = document.getElementById('settings-themesong-url');
  if (sel) sel.value = '';
  if (titleEl) titleEl.value = '';
  if (artistEl) artistEl.value = '';
  if (urlEl) urlEl.value = '';
  showToast('Đã xóa nhạc chủ đề trên biểu mẫu — bấm Lưu để xác nhận.', 'info');
}

function refreshSettingsBannerPreview() {
  const prev = document.getElementById('settings-banner-preview');
  if (!prev) return;
  prev.style.backgroundImage = getBannerBackgroundCss(selectedSettingsBanner) || PERSONAL_BANNER_PRESETS[0].css;
}

function selectPresetBanner(val, btnEl) {
  selectedSettingsBanner = val || '';
  document.querySelectorAll('#banner-preset-grid .preset-thumb-btn').forEach(b => {
    b.classList.toggle('selected', b.getAttribute('data-banner-val') === selectedSettingsBanner);
  });
  if (btnEl) btnEl.classList.add('selected');
  const urlEl = document.getElementById('settings-banner-url');
  if (urlEl && !selectedSettingsBanner.startsWith('http')) urlEl.value = '';
  refreshSettingsBannerPreview();
}

function previewBannerUrl(url) {
  const val = url.trim();
  selectedSettingsBanner = val;
  document.querySelectorAll('#banner-preset-grid .preset-thumb-btn').forEach(b => b.classList.remove('selected'));
  refreshSettingsBannerPreview();
}

function compressUploadedImageFile(file, { maxW = 800, maxH = 260, coverCrop = false, quality = 0.78 } = {}, onDone) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      if (coverCrop) {
        canvas.width = maxW;
        canvas.height = maxH;
        const ctx = canvas.getContext('2d');
        const targetRatio = maxW / maxH;
        const imgRatio = img.width / img.height;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, maxW, maxH);
      } else {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      onDone(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function handleBannerFileUpload(input) {
  const file = input.files?.[0];
  compressUploadedImageFile(file, { maxW: 800, maxH: 260, coverCrop: true, quality: 0.78 }, (dataUrl) => {
    selectedSettingsBanner = dataUrl;
    document.querySelectorAll('#banner-preset-grid .preset-thumb-btn').forEach(b => b.classList.remove('selected'));
    const urlEl = document.getElementById('settings-banner-url');
    if (urlEl) urlEl.value = '';
    refreshSettingsBannerPreview();
  });
}

function previewPersonalWallpaperLive() {
  applyPersonalWallpaper({
    ...currentUser,
    wallpaper: selectedSettingsWallpaper,
    wallpaperDim: selectedSettingsWallpaperDim
  });
}

function selectPresetWallpaper(val, btnEl) {
  selectedSettingsWallpaper = val || '';
  document.querySelectorAll('#wallpaper-preset-grid .preset-thumb-btn').forEach(b => {
    b.classList.toggle('selected', b.getAttribute('data-wp-val') === selectedSettingsWallpaper);
  });
  if (btnEl) btnEl.classList.add('selected');
  const urlEl = document.getElementById('settings-wallpaper-url');
  if (urlEl && !selectedSettingsWallpaper.startsWith('http')) urlEl.value = '';
  previewPersonalWallpaperLive();
}

function previewWallpaperUrl(url) {
  selectedSettingsWallpaper = url.trim();
  document.querySelectorAll('#wallpaper-preset-grid .preset-thumb-btn').forEach(b => b.classList.remove('selected'));
  previewPersonalWallpaperLive();
}

function handleWallpaperFileUpload(input) {
  const file = input.files?.[0];
  compressUploadedImageFile(file, { maxW: 1280, maxH: 720, coverCrop: false, quality: 0.74 }, (dataUrl) => {
    selectedSettingsWallpaper = dataUrl;
    document.querySelectorAll('#wallpaper-preset-grid .preset-thumb-btn').forEach(b => b.classList.remove('selected'));
    const urlEl = document.getElementById('settings-wallpaper-url');
    if (urlEl) urlEl.value = '';
    previewPersonalWallpaperLive();
  });
}

function updateWallpaperDimSlider(val) {
  selectedSettingsWallpaperDim = Math.max(0, Math.min(75, Number(val || 0)));
  const lbl = document.getElementById('settings-wp-dim-label');
  if (lbl) lbl.textContent = `${selectedSettingsWallpaperDim}%`;
  previewPersonalWallpaperLive();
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

function updateAccountSettingsVerifyBadge(verified) {
  const row = document.getElementById('settings-email-verify-row');
  if (!row) return;
  row.innerHTML = verified
    ? `<span class="badge badge-success">${rmIcon('check', 11)} Email đã xác minh</span>`
    : `<span class="badge badge-warning">${rmIcon('warning', 11)} Email chưa xác minh</span>
       <button type="button" class="btn-primary btn-sm" style="padding:3px 9px;font-size:11.5px" onclick="sendVerificationEmailClient()"><i class="fas fa-paper-plane"></i> Gửi xác minh</button>
       <button type="button" class="btn-success btn-sm" style="padding:3px 9px;font-size:11.5px" onclick="syncMyEmailVerificationStatus()"><i class="fas fa-sync"></i> Kiểm tra</button>`;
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
    if (currentUser && typeof sec.emailVerified === 'boolean') {
      currentUser.emailVerified = sec.emailVerified;
      updateAccountSettingsVerifyBadge(sec.emailVerified);
    }
    const hist = sec.history || [];
    box.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <span class="badge ${sec.emailVerified ? 'badge-success' : 'badge-warning'}">${sec.emailVerified ? `${rmIcon('check', 12)} Email đã xác minh` : `${rmIcon('warning', 12)} Email chưa xác minh`}</span>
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
  const songTitle = document.getElementById('settings-themesong-title')?.value.trim() || '';
  const songArtist = document.getElementById('settings-themesong-artist')?.value.trim() || '';
  const songUrl = document.getElementById('settings-themesong-url')?.value.trim() || '';

  if (!fullName) {
    showToast('Họ và tên không được để trống!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/user/profile', 'PUT', {
      fullName,
      nickname,
      bio,
      avatar: selectedSettingsAvatar,
      banner: selectedSettingsBanner,
      wallpaper: selectedSettingsWallpaper,
      wallpaperDim: selectedSettingsWallpaperDim,
      themeSong: songUrl ? { title: songTitle, artist: songArtist, url: songUrl } : { url: '' }
    });
    if (res.success) {
      const savedSong = res.updates?.themeSong !== undefined ? res.updates.themeSong : (currentUser.themeSong || null);
      const patch = {
        fullName,
        nickname,
        bio,
        avatar: selectedSettingsAvatar,
        banner: selectedSettingsBanner,
        wallpaper: selectedSettingsWallpaper,
        wallpaperDim: selectedSettingsWallpaperDim,
        themeSong: savedSong
      };
      currentUser = { ...currentUser, ...patch };
      if (allUsers[currentUser.uid]) {
        allUsers[currentUser.uid] = { ...allUsers[currentUser.uid], ...patch };
      }
      if (window.RMClassOffline) {
        window.RMClassOffline.saveUserSession(currentUser);
      }
      window.__rmRevertWallpaperOnModalClose = false;
      applyPersonalWallpaper(currentUser);
      updateNavbar(currentUser);
      renderHome();
      closeModal();
      showToast('Đã lưu cài đặt hồ sơ, Banner, Wallpaper & Nhạc chủ đề!', 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== CHÍNH SÁCH RIÊNG TƯ & ĐIỀU KHOẢN DỊCH VỤ ĐẦY ĐỦ (V.1.5.1) =====
let activeLegalTab = 'all';

function setTermsModalTab(tab) {
  activeLegalTab = tab || 'all';
  openTermsModal(activeLegalTab);
}

function openTermsModal(section = 'all') {
  activeLegalTab = ['all', 'privacy', 'terms'].includes(section) ? section : 'all';

  const privacySectionHtml = `
    <div class="legal-doc-box legal-doc-privacy">
      <h4><i class="fas fa-user-shield"></i> PHẦN I — CHÍNH SÁCH RIÊNG TƯ (PRIVACY POLICY)</h4>
      <p class="legal-doc-lead">Chính sách cập nhật theo bản <strong>V.1.6.2</strong> nhằm giải thích rõ cách <strong>RMClass Manager</strong> thu thập, lưu trữ Offline (tách biệt vào AppData trên Desktop App), cập nhật OTA và bảo vệ dữ liệu cá nhân trong phạm vi lớp học.</p>
      <ol style="padding-left:18px;display:flex;flex-direction:column;gap:7px;font-size:12.5px;line-height:1.6">
        <li><strong>Phạm vi thu thập thông tin:</strong> Hệ thống chỉ lưu trữ các thông tin phục vụ quản lý lớp học nội bộ, bao gồm: họ tên, email, mã học sinh, biệt danh, ảnh đại diện/khẩu hiệu, lớp học, tổ nhóm, chức vụ ban cán sự, điểm học tập, điểm trật tự, sơ đồ lớp, tin nhắn chat theo lớp, bài viết diễn đàn, video bài giảng YouTube/nhạc cộng đồng chia sẻ và lịch sử 13 minigame học đường.</li>
        <li><strong>Dữ liệu kỹ thuật &amp; Nhật ký bảo mật:</strong> Để bảo vệ tài khoản và chống truy cập trái phép, máy chủ ghi nhận tối đa 15 lần đăng nhập/thu hồi phiên gần nhất (<code>securityHistory</code>), địa chỉ IP kiểm tra bảo mật 3 lớp (<code>securityLogs</code>) và nhật ký quản trị (<code>adminAuditLogs</code>). Hệ thống không thu thập vị trí GPS, danh bạ hay micro/camera.</li>
        <li><strong>Mục đích sử dụng &amp; Cam kết phi thương mại:</strong> Dữ liệu chỉ dùng phục vụ học tập, thống kê lớp học nội bộ và hiển thị xếp hạng công bằng; tuyệt đối không bán, cho thuê, quảng cáo hay trao đổi với bên thứ ba.</li>
        <li><strong>Bảo mật mật khẩu &amp; Đặc quyền 3 lớp:</strong> Mật khẩu do Firebase Authentication quản lý và mã hóa một chiều (Admin/Dev không thể xem mật khẩu gốc). Các mã đặc quyền Giáo viên, Admin, Master được bảo vệ bằng HMAC-SHA256, PBKDF2-SHA512 (120.000 vòng) và khóa IP tạm 15 phút khi sai quá 5 lần.</li>
        <li><strong>Phân quyền truy cập dữ liệu theo vai trò:</strong> Học sinh xem điểm cá nhân và chat đúng lớp đã tham gia; Tổ trưởng xem điểm tổ mình và gửi báo cáo sai điểm; Lớp trưởng xem điểm trong lớp; Giáo viên quản lý lớp, nhập điểm &amp; xuất báo cáo; Modder điều hành lớp/môn/TK; chỉ Admin xem được nhật ký kiểm toán và điều chỉnh công tắc hệ thống.</li>
        <li><strong>Phiên đăng nhập &amp; Bộ nhớ Chạy Offline cục bộ (AppData &amp; Web Storage):</strong> Ứng dụng dùng Session Cookie bảo mật (<code>httpOnly</code>, <code>sameSite: 'lax'</code>). Khi bật <em>Chế độ Chạy Offline</em>, Web lưu bản sao theo UID trong <code>localStorage</code> và Desktop App sao lưu tách biệt khỏi bộ cài vào thư mục <code>AppData</code> (<code>rmclass-offline-store.json</code>); toàn bộ dữ liệu bộ nhớ đệm tài khoản tự động bị xóa sạch ngay khi người dùng bấm <strong>Đăng xuất</strong> hoặc chọn <em>Xóa cache Offline</em>.</li>
        <li><strong>Thời hạn lưu trữ, Tệp xuất &amp; Cập nhật OTA Desktop App:</strong> Truyện Cười Long MX tự động xóa vĩnh viễn sau <strong>30 ngày</strong>; điểm 13 Minigame lưu theo tuần. Desktop App khi kiểm tra tệp <code>.json</code> OTA (<code>electron-updater</code> &amp; gói giao diện <code>ota-www</code> có xác thực SHA-256 và luôn giữ bản dự phòng <code>ota-www-backup</code>) chỉ tải giao diện ứng dụng mới từ nguồn đã cấu hình, hoàn toàn không đọc dữ liệu cá nhân ngoài phạm vi ứng dụng.</li>
        <li><strong>Quyền kiểm soát &amp; Xóa dữ liệu:</strong> Người dùng có toàn quyền chỉnh sửa hồ sơ, thu hồi phiên trên mọi thiết bị (<code>revoke-sessions</code>), tắt lưu trữ Offline, xóa cache thiết bị hoặc yêu cầu Admin xóa vĩnh viễn tài khoản khỏi hệ thống.</li>
      </ol>
    </div>
  `;

  const termsSectionHtml = `
    <div class="legal-doc-box legal-doc-terms">
      <h4><i class="fas fa-file-contract"></i> PHẦN II — ĐIỀU KHOẢN DỊCH VỤ (TERMS OF SERVICE)</h4>
      <p class="legal-doc-lead">Bằng việc tạo tài khoản, đăng nhập hoặc sử dụng Web hay Desktop App <strong>RMClass Manager</strong>, bạn đồng ý tuân thủ 10 điều khoản dịch vụ sau:</p>
      <ol style="padding-left:18px;display:flex;flex-direction:column;gap:7px;font-size:12.5px;line-height:1.6">
        <li><strong>Chấp thuận điều khoản (Hiệu lực V.1.5.1):</strong> Khi đăng ký hoặc tiếp tục sử dụng từ phiên bản <strong>V.1.5.1</strong> (06/12/2026), bạn xác nhận đã đọc kỹ và chấp thuận toàn bộ Chính sách Riêng tư và Điều khoản Dịch vụ cập nhật này.</li>
        <li><strong>Tuyên bố miễn trừ về SMAS &amp; Phúc khảo (Bắt buộc):</strong> Toàn bộ bảng điểm, điểm trung bình, xếp loại hiển thị trên trang web cũng như trong tệp Excel (<code>.xlsx</code>), Word (<code>.doc</code>) và bản in đều tuân theo quy định: <em>"Điểm số hiện thị ở đây ko liên quan đến SMAS, vui lòng không sử dụng để phúc khảo trong bất kì trường hợp nào!"</em>. Hệ thống chỉ là sổ tay ghi chú học tập tham khảo cá nhân, không phải sổ điểm chính thức của nhà trường hay hệ thống SMAS.</li>
        <li><strong>Định danh trung thực &amp; Giữ bí mật truy cập:</strong> Người dùng đăng ký đúng họ tên thật, tự bảo vệ mật khẩu và giữ bí mật <strong>Mã lớp</strong>; nghiêm cấm mạo danh, tiết lộ mã lớp ra ngoài hoặc cố tình thử dò mã đặc quyền Giáo viên/Admin.</li>
        <li><strong>Quy định nhập điểm, Xếp hạng công bằng &amp; Ban cán sự:</strong> Học sinh chỉ nhập điểm trung thực vào các ô trống của chính mình (nếu Admin mở công tắc cho phép). Hệ thống áp dụng thuật toán xếp hạng tuần Bayesian công bằng theo độ ổn định nhiều đầu điểm. Tổ trưởng, Lớp trưởng, Lớp phó, Bí thư chịu trách nhiệm công tâm khi báo cáo sai điểm và chấm trật tự (Thứ 6 → Thứ 5, gốc 100đ/tuần).</li>
        <li><strong>Chuẩn mực cộng đồng, Video Bài Giảng &amp; Phòng Nhạc:</strong> Chat theo lớp đã tham gia, Forum, Avatar, Long MX, Video Bài Giảng YouTube và Nhạc cộng đồng phải lành mạnh, đúng thuần phong mỹ tục và phục vụ học tập; nghiêm cấm spam, xúc phạm thầy cô/bạn bè hoặc chia sẻ link độc hại, vi phạm bản quyền.</li>
        <li><strong>Quy định Sân chơi Giải trí &amp; 13 Minigame học đường:</strong> 13 Minigame (Toán, Vật lí, Hóa học, Sinh học, Tiếng Anh, Ngữ văn, Lịch sử, Địa lý, Tin học, GDCD, Công nghệ, Mĩ thuật, Âm nhạc) mở cả tuần và tự động random các môn mỗi ngày theo giờ Việt Nam; nghiêm cấm dùng bot, tool tự động hoặc can thiệp token để gian lận Bảng Vàng.</li>
        <li><strong>Trách nhiệm thiết bị khi dùng Chế độ Offline &amp; Tệp xuất:</strong> Không tự ý phát tán danh sách điểm, email bạn học từ tệp Excel/Word hoặc ảnh chụp ra ngoài lớp. Khi sử dụng máy tính dùng chung ở trường/quán, hãy <strong>Đăng xuất</strong> và xóa cache Offline (bao gồm AppData trên Desktop App) trước khi rời máy để bảo vệ thông tin cá nhân.</li>
        <li><strong>Quyền điều hành, Bảo trì &amp; Cập nhật OTA App tự động:</strong> Admin có quyền kích hoạt <em>Chế độ Bảo trì toàn trang</em>, khóa Chat/Forum/Tự nhập điểm hoặc khóa cổng tạo TK đặc quyền bất cứ lúc nào khi cần bảo trì hoặc xử lý sự cố. Desktop App tự kiểm tra tệp <code>.json</code> và cập nhật giao diện OTA (luôn có bản dự phòng Fallback) từ máy chủ chính thức nhằm vá lỗi và đồng bộ tính năng mới nhất.</li>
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
      <span class="version-pill-dark">V.1.6.2</span>
    </div>
    <div style="max-height:60vh;overflow-y:auto;padding-right:6px">
      ${shownHtml}
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal()"><i class="fas fa-check"></i> Tôi đã đọc &amp; Đồng ý</button>
    </div>
  `);
}

function openAboutQrZoomModal() {
  openModal(`
    <div class="modal-title">${rmIcon('mobile', 18)} Mã QR Giới Thiệu RMClass Manager</div>
    <div style="text-align:center;padding:8px 0">
      <div class="about-qr-zoom-frame">
        <img src="/icons/qr-about.png" alt="Mã QR Giới thiệu RMClass Manager" class="about-qr-zoom-img"/>
      </div>
      <p class="text-muted" style="margin:12px 0 14px">Đưa camera điện thoại hoặc Zalo lại gần để quét mã QR chia sẻ &amp; truy cập nhanh hệ thống.</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <a href="/icons/qr-about.png" download="RMClassManager-QR.png" class="btn-primary btn-sm">
          ${rmIcon('download', 14)} Tải ảnh mã QR (.png)
        </a>
        <button type="button" class="btn-secondary btn-sm" onclick="closeModal()">Đóng</button>
      </div>
    </div>
  `);
}

function openAboutPreviewModal() {
  openModal(`
    <div class="modal-title"><img src="/icons/icon-192.png" alt="RMClass" class="rm-logo-img rm-logo-sm"/> Giới thiệu RMClass Manager</div>
    <div style="font-size:13.5px;line-height:1.6;color:var(--text)">
      <p style="margin-bottom:10px"><strong>RMClass Manager</strong> (<em>Raumania Class Manager</em>) — <span class="version-pill-dark">V.1.6.1</span> là hệ thống quản lý lớp học trên Web, App Máy tính 1 chạm (<code>pake-app/</code> .exe/.msi), App Android (<code>android-app/</code> .apk) và mở toàn màn hình iOS/Android dành cho học sinh, ban cán sự, giáo viên và quản trị viên.</p>
      <div class="about-qr-mini-card">
        <img src="/icons/qr-about.png" alt="Mã QR RMClass" class="about-qr-mini-img" onclick="openAboutQrZoomModal()"/>
        <div style="flex:1;min-width:170px">
          <strong style="color:var(--accent-text, var(--primary-dark));display:block;margin-bottom:3px">${rmIcon('mobile', 14)} Mã QR Giới Thiệu Nhanh</strong>
          <small class="text-muted" style="display:block;margin-bottom:8px">Quét trực tiếp hoặc bấm để phóng to / tải mã QR.</small>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn-primary btn-sm" onclick="openAboutQrZoomModal()">Phóng to QR</button>
            <a href="/icons/qr-about.png" download="RMClassManager-QR.png" class="btn-secondary btn-sm">Tải (.png)</a>
          </div>
        </div>
      </div>
      <div class="about-preview-devbox">
        <div style="font-weight:700;color:var(--accent-text, var(--primary-dark));margin-bottom:6px">${rmIcon('code', 14)} Dev Team:</div>
        <div>• Leader Dev: <strong>Raumania Le^</strong></div>
        <div>• Thanks to (Testers): <strong>Nguyễn Kim Đức Huy (Leader tester)</strong>, Lê Tiến Trọng, Diệp Bảo Long, Nguyễn Trần Bảo Nguyên, Nguyễn Thị Bảo Hân, Phan Bá Cường, Đỗ Tiến Đạt</div>
        <div>• Script and Fix Bug: <strong>Antigravity models</strong></div>
      </div>
      <div class="legal-doc-box legal-doc-privacy" style="margin-bottom:10px;font-size:12.5px">
        <strong>${rmIcon('lock', 13)} Chính sách Riêng tư &amp; Điều khoản Dịch vụ:</strong> Dữ liệu bảo mật 3 lớp, phục vụ học tập nội bộ; điểm số không liên quan đến SMAS và không sử dụng để phúc khảo.
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
          <button type="button" class="btn-success btn-sm" onclick="openTermsModal('privacy')">Chính sách Riêng tư</button>
          <button type="button" class="btn-primary btn-sm" onclick="openTermsModal('terms')">Điều khoản Dịch vụ</button>
        </div>
      </div>
      <button type="button" class="btn-secondary btn-sm w-full special-thanks-cta-btn" style="justify-content:center" onclick="openSpecialThanksModal()">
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
    version: 'Release 1.6.2 (YouTube Theater, Custom Layout Studio & Dark Mode Complete)',
    topic: 'Tìm kiếm & xem YouTube trực tiếp trong Giải trí, 8 bố cục + Studio tự thiết kế, Dark Mode hoàn chỉnh & Tự đăng nhập sau đăng ký',
    date: '13/12/2026',
    changes: '• Bổ sung khu vực YouTube Giải Trí đầy đủ (/api/entertainment/youtube/search): tìm kiếm video YouTube trực tiếp không cần rời web, gợi ý 6 chủ đề khám phá nhanh, hỗ trợ Video/Shorts/Playlist, trình phát 2 cột kèm Danh sách tiếp theo, chế độ Rạp phim (Theater Wide), lưu video về kho lớp và tích hợp tìm nhanh ngay trên Khung Media Trang chủ.\n• Mở rộng Cài đặt Bố cục lên 8 mẫu gợi ý SVG kèm Studio Tự Thiết Kế Trang Chủ (kéo-thả đổi vị trí, đổi số cột/chiều cao x2 và ẩn/hiện 5 khối độc lập).\n• Khắc phục toàn diện Dark Mode cho Hộp thoại Tài khoản, Chat lớp, Sơ đồ chỗ ngồi, Bảng Admin, Bảng điểm, Bảng thông báo, Ô Long MX và các thanh tab chuyển mục.\n• Sửa triệt để lỗi mất Wallpaper cá nhân khi đổi giao diện/Dark Mode và bổ sung tự động đăng nhập ngay sau khi đăng ký tài khoản mới.'
  },
  {
    version: 'Release 1.6.1 (Optimization, Potato Mode & Custom UI Patch)',
    topic: 'Tối ưu Web giảm ăn RAM, thêm Cài đặt & Potato Machine cho máy yếu, Tùy chỉnh Màu/Bố cục & Mở rộng Minigame',
    date: '13/12/2026',
    changes: '• Tối ưu RAM thực tế: tự động ngắt Firebase listener ẩn (Bảng điểm, Trật tự, Sơ đồ, Chat, Forum), dừng bộ đếm Giải trí khi rời trang, bỏ backdrop-filter blur nặng trên thẻ, đặt background-attachment: scroll, giải phóng DOM trang ẩn và cắt ảnh base64 thừa trong Robert AI / Offline cache.\n• Thêm mục Cài đặt riêng (#btn-app-settings) với 3 tab: Potato Machine (Tiêu chuẩn / Tiết Kiệm RAM Eco / Potato Siêu Nhẹ + đồng hồ DOM/Heap + nút Dọn RAM ngay), Màu sắc & Dark Mode (8 bảng màu + bộ chọn màu Hex tự do), và Bố cục (Mật độ Compact/Standard/Comfortable, Độ rộng trang, Bo góc, Cỡ chữ & Thu gọn Hero).\n• Mở rộng ngân hàng câu hỏi cho toàn bộ 13 Minigame (tăng mạnh số câu các môn + thêm 3 dạng bài Toán thực tế mới).\n• Tối ưu các module Bảng điểm, Chat (giới hạn DOM tin nhắn theo máy), Forum (nút Xem ảnh tiết kiệm RAM), Video, Quản lý và Electron Desktop (backgroundThrottling + clearCache).'
  },
  {
    version: 'Release 1.6.0 (AI Patch — Robert Raumania)',
    topic: 'Tích hợp Trợ lý AI Robert Raumania hỗ trợ Giải bài tập, Check lỗi sai, Hướng dẫn Web & Bảo vệ riêng tư',
    date: '13/12/2026',
    changes: '• Tích hợp Trợ lý AI "Robert Raumania" dùng Google Gemini Interactions API (@google/genai) ngay trên thanh điều hướng, góc dưới bên trái và Menu di động.\n• Hỗ trợ giải bài tập nhiều môn từng bước chi tiết và kiểm tra/soi lỗi sai trong bài làm học sinh gửi lên (qua văn bản, đính kèm ảnh chụp hoặc dán ảnh trực tiếp Ctrl+V).\n• Hỗ trợ giải đáp nhanh mọi thao tác và chức năng trên RMClass Web/App V.1.6.0.\n• Thiết kế cơ chế bảo vệ riêng tư đa lớp: Robert Raumania không truy cập cơ sở dữ liệu người dùng và từ chối mọi câu hỏi về thông tin cá nhân trên Web.\n• Bổ sung tài liệu hướng dẫn riêng HUONG-DAN-AI-ROBERT-RAUMANIA.md và công tắc bật/tắt AI trong Tools Admin.'
  },
  {
    version: 'Release 1.5.3 (Personal Patch)',
    topic: 'Ảnh Banner cho từng tài khoản, Wallpaper App cá nhân & Nhạc chủ đề riêng theo hồ sơ',
    date: '09/12/2026',
    changes: '• Thêm khả năng đặt Ảnh Banner riêng cho mỗi tài khoản (chọn từ 9 mẫu gradient có sẵn, tải ảnh từ máy tự động căn tỉ lệ 800×260 hoặc dán link HTTPS) hiển thị trên Thẻ hồ sơ & Welcome Banner Trang chủ.\n• Bổ sung Wallpaper cá nhân phủ toàn ứng dụng cho từng người dùng (8 mẫu nghệ thuật cài sẵn hoặc tải ảnh từ máy/URL HTTPS + thanh trượt điều chỉnh Độ dịu nền chống chói).\n• Thêm phần Nhạc chủ đề cá nhân trong hồ sơ tài khoản (chọn nhanh từ Phòng Nhạc lớp hoặc dán link YouTube/MP3 HTTPS); mọi thành viên có thể bấm xem Hồ sơ của nhau trong Chat, Forum, Bảng Vinh Danh, Sơ đồ lớp để ngắm Banner và nghe Nhạc chủ đề.'
  },
  {
    version: 'Release 1.5.2',
    topic: 'Ẩn nút tải trên App đã cài, Music Tạm dừng/Tiếp tục đúng đoạn, Thông báo hệ thống & Tối ưu toàn diện',
    date: '09/12/2026',
    changes: '• Tự động ẩn nút Tải App / Tải xuống trên thanh điều hướng, banner Trang chủ, Footer và Mobile Drawer khi đang sử dụng ứng dụng đã cài (PC Pake, Electron Desktop, Android APK hoặc iOS Standalone).\n• Nâng cấp Trình phát nhạc (YouTube & Audio): giữ nguyên phiên phát khi bấm Tạm dừng và tự động phát tiếp đúng giây đã dừng.\n• Bổ sung chức năng Thông báo Hệ thống thời gian thực (banner nổi nhiều cấp độ, cửa sổ Popup xem chi tiết và thông báo thiết bị) do Admin điều khiển trực tiếp trong Tools Admin.\n• Hoàn thiện Mã QR trang Giới thiệu, nút Quay lại toàn trang (#global-back-bar), chống dính chữ Navbar trên cửa sổ nhỏ, tối ưu Bảng điểm/Lớp học/Mobile, Xuất DS Tài khoản Excel/Word/CSV, Xác minh Email, khóa chỉnh sửa của Modder trong mục Tài khoản & Bộ đếm thời gian Bảo trì.'
  },
  {
    version: 'Release 1.5.1',
    topic: 'App 1 chạm PC/Android (.apk), 13 Minigame mỗi ngày (tách Lý–Hóa–Sinh), Icon đa sắc, Nhạc bền vững & DS A→Z',
    date: '07/12/2026',
    changes: '• Gỡ bỏ Service Worker PWA (sw.js, beforeinstallprompt) và giữ manifest.json toàn màn hình iPhone/Android (không cache dính).\n• Đóng gói App 1 chạm: PC bằng Pake CLI (.exe/.msi qua DESKTOP_DOWNLOAD_URL) & Android (.apk WebView qua GitHub Actions build-android-apk.yml & ANDROID_DOWNLOAD_URL).\n• Nâng cấp 13 Minigame mở cả tuần: tách KHTN thành Vật lí, Hóa học, Sinh học (16 câu/môn) và tự động random 6 môn mở mỗi ngày lúc 00:00 (giờ VN).\n• Thiết kế lại toàn bộ 90+ Icon Vector theo phong cách đa sắc rực rỡ, chống chìm màu trên nền đậm.\n• Sửa triệt để trình phát Nhạc Học Đường (YouTube/Audio): giữ nguyên phát liên tục và không bị reset khi chuyển đi sang trang/tab khác rồi quay lại.\n• Chuẩn hóa sắp xếp tất cả danh sách (Lớp, Học sinh, Tài khoản, Tổ, Môn học, Bảng điểm, Trật tự, Sơ đồ, Nhạc, Video, Minigame, Xuất Excel/Word) theo trình tự A → Z.\n• Dọn sạch UID mồ côi khi xóa tài khoản và tối ưu UI Mobile gọn + trang trí Web PC.'
  },
  {
    version: 'V.1.5.0 (App Upgrade)',
    topic: 'Cấu hình Chạy Offline cho Web, Desktop App gói sẵn giao diện tự cập nhật OTA (.json) & Điều chỉnh Terms',
    date: '06/12/2026',
    changes: '• Thêm động cơ & Cấu hình Chạy Offline (public/js/offline.js): lưu bản sao dữ liệu lớp học, bảng điểm, sơ đồ, trật tự, Long MX và tự đồng bộ khi có mạng trở lại.\n• Nâng cấp kiến trúc Desktop App (desktop-app/) theo mô hình Bundled Offline + OTA Auto-Update: đóng gói sẵn toàn bộ giao diện Web trong www/ kết hợp Local Server & API Proxy giúp mở App chạy ngay không cần mạng; tích hợp cả electron-updater lẫn OTA kiểm tra file /ota/version.json + /ota/web-bundle.json (SHA-256) tự tải đè bản mới & khởi động lại.\n• Điều chỉnh hoàn chỉnh Chính sách Riêng tư (8 điều) & Điều khoản Dịch vụ (10 điều) bao gồm Offline Storage, OTA App, 11 Minigame, Video Bài Giảng YouTube và Xếp hạng Bayesian.\n• Khắc phục triệt để lỗi CSS làm kẹt màn hình Bảo trì & nâng z-index để hộp thoại Đăng nhập Admin luôn hiển thị phía trên.'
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
        <input type="text" id="ul-version" class="form-input" value="V.1.6.2" placeholder="VD: V.1.6.2"/>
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
    if (window.__rmRevertWallpaperOnModalClose) {
      window.__rmRevertWallpaperOnModalClose = false;
      applyPersonalWallpaper(currentUser);
    }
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
      if (data.maintenanceEndAt !== undefined) systemSettings.maintenanceEndAt = data.maintenanceEndAt;
      if (data.maintenanceMessage !== undefined) systemSettings.maintenanceMessage = data.maintenanceMessage;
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
