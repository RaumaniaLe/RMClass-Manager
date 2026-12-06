// offline.js — Cấu hình & Động cơ Chạy Offline cho Web & App RMClass Manager (V.1.5.0)

const OFFLINE_CONFIG_KEY = 'rmclass_offline_config_v1';
const OFFLINE_LAST_USER_KEY = 'rmclass_offline_last_uid_v1';
const OFFLINE_SNAPSHOT_PREFIX = 'rmclass_offline_snapshot_v1_';

const DEFAULT_OFFLINE_CONFIG = {
  enabled: true,
  autoCacheData: true,
  autoSyncOnline: true,
  offlineScope: 'full' // 'essential' | 'full'
};

function readOfflineConfig() {
  try {
    const raw = localStorage.getItem(OFFLINE_CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_OFFLINE_CONFIG, ...JSON.parse(raw) };
    }
  } catch {}
  return { ...DEFAULT_OFFLINE_CONFIG };
}

function saveOfflineConfig(partial = {}) {
  const next = { ...readOfflineConfig(), ...partial };
  try {
    localStorage.setItem(OFFLINE_CONFIG_KEY, JSON.stringify(next));
  } catch {}
  renderOfflineModeBar();
  return next;
}

function getActiveSnapshotUid() {
  if (typeof currentUser !== 'undefined' && currentUser?.uid) return currentUser.uid;
  try {
    return localStorage.getItem(OFFLINE_LAST_USER_KEY) || '';
  } catch {
    return '';
  }
}

function readOfflineSnapshot(uid = getActiveSnapshotUid()) {
  if (!uid) return { user: null, api: {}, queue: [], lastSyncedAt: 0 };
  try {
    const raw = localStorage.getItem(OFFLINE_SNAPSHOT_PREFIX + uid);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        user: parsed.user || null,
        api: parsed.api || {},
        queue: Array.isArray(parsed.queue) ? parsed.queue : [],
        lastSyncedAt: Number(parsed.lastSyncedAt || 0)
      };
    }
  } catch {}
  return { user: null, api: {}, queue: [], lastSyncedAt: 0 };
}

function writeOfflineSnapshot(uid, snapshot) {
  if (!uid) return false;
  try {
    localStorage.setItem(OFFLINE_SNAPSHOT_PREFIX + uid, JSON.stringify(snapshot));
    localStorage.setItem(OFFLINE_LAST_USER_KEY, uid);
    return true;
  } catch {
    return false;
  }
}

function sanitizeUserForOffline(u) {
  if (!u || !u.uid) return null;
  return {
    uid: u.uid,
    email: u.email || '',
    role: u.role || 'student',
    fullName: u.fullName || '',
    nickname: u.nickname || '',
    classRole: u.classRole || '',
    classId: u.classId || '',
    avatar: u.avatar || '',
    bio: u.bio || '',
    themeColor: u.themeColor || ''
  };
}

function normalizeCacheUrl(url) {
  return String(url || '').split('#')[0];
}

function shouldPersistApiOffline(url, scope = 'full') {
  const u = normalizeCacheUrl(url);
  const essential =
    u.startsWith('/api/class') ||
    u.startsWith('/api/admin/subjects') ||
    u.startsWith('/api/admin/users') ||
    u.startsWith('/api/user/directory') ||
    u.startsWith('/api/grades/') ||
    u.startsWith('/api/conduct/') ||
    u.startsWith('/api/announcements');
  if (essential) return true;
  if (scope !== 'full') return false;
  return (
    u.startsWith('/api/entertainment') ||
    u.startsWith('/api/lectures') ||
    u.startsWith('/api/forum') ||
    u.startsWith('/api/public/settings')
  );
}

const RMClassOffline = {
  isEnabled() {
    return Boolean(readOfflineConfig().enabled);
  },

  isNetworkOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  },

  getConfig() {
    return readOfflineConfig();
  },

  updateConfig(partial) {
    return saveOfflineConfig(partial);
  },

  saveUserSession(user) {
    if (!this.isEnabled() || !user?.uid) return;
    const snap = readOfflineSnapshot(user.uid);
    snap.user = sanitizeUserForOffline(user);
    snap.lastSyncedAt = Date.now();
    writeOfflineSnapshot(user.uid, snap);
    renderOfflineModeBar();
  },

  getRestorableOfflineUser() {
    if (!this.isEnabled()) return null;
    const uid = getActiveSnapshotUid();
    if (!uid) return null;
    const snap = readOfflineSnapshot(uid);
    if (!snap.user) return null;
    return { ...snap.user, _isOfflineSession: true };
  },

  clearUserData(uid = getActiveSnapshotUid()) {
    try {
      if (uid) localStorage.removeItem(OFFLINE_SNAPSHOT_PREFIX + uid);
      if (localStorage.getItem(OFFLINE_LAST_USER_KEY) === uid) {
        localStorage.removeItem(OFFLINE_LAST_USER_KEY);
      }
      if (navigator.serviceWorker?.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' });
      }
    } catch {}
    renderOfflineModeBar();
  },

  putApiCache(url, data) {
    const cfg = readOfflineConfig();
    if (!cfg.enabled || !cfg.autoCacheData) return;
    const uid = getActiveSnapshotUid();
    if (!uid || !data || data.success === false) return;
    if (!shouldPersistApiOffline(url, cfg.offlineScope)) return;

    const snap = readOfflineSnapshot(uid);
    const key = normalizeCacheUrl(url);
    snap.api[key] = {
      savedAt: Date.now(),
      data
    };
    snap.lastSyncedAt = Date.now();
    writeOfflineSnapshot(uid, snap);
  },

  getApiCache(url) {
    if (!this.isEnabled()) return null;
    const uid = getActiveSnapshotUid();
    if (!uid) return null;
    const snap = readOfflineSnapshot(uid);
    const entry = snap.api[normalizeCacheUrl(url)];
    return entry ? { ...entry.data, _fromOfflineCache: true, _cachedAt: entry.savedAt } : null;
  },

  enqueueMutation(url, method, body, label = 'Thao tác Offline') {
    const cfg = readOfflineConfig();
    if (!cfg.enabled) return { queued: false };
    const uid = getActiveSnapshotUid();
    if (!uid) return { queued: false };

    const snap = readOfflineSnapshot(uid);
    if (snap.queue.length >= 40) snap.queue.shift();
    snap.queue.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      url: normalizeCacheUrl(url),
      method,
      body,
      label,
      queuedAt: Date.now()
    });
    writeOfflineSnapshot(uid, snap);
    renderOfflineModeBar();
    return { queued: true, count: snap.queue.length };
  },

  getStorageStats() {
    const uid = getActiveSnapshotUid();
    const snap = readOfflineSnapshot(uid);
    let bytes = 0;
    try {
      const raw = uid ? localStorage.getItem(OFFLINE_SNAPSHOT_PREFIX + uid) || '' : '';
      bytes = raw.length * 2;
    } catch {}
    return {
      uid,
      hasUser: Boolean(snap.user),
      cachedEndpoints: Object.keys(snap.api || {}).length,
      queueCount: (snap.queue || []).length,
      lastSyncedAt: snap.lastSyncedAt || 0,
      sizeKb: Math.max(1, Math.round(bytes / 1024))
    };
  },

  async syncQueue() {
    if (this.isNetworkOffline()) return { synced: 0, remaining: this.getStorageStats().queueCount };
    const uid = getActiveSnapshotUid();
    if (!uid) return { synced: 0, remaining: 0 };
    const snap = readOfflineSnapshot(uid);
    if (!snap.queue.length) return { synced: 0, remaining: 0 };

    const remaining = [];
    let synced = 0;
    for (const item of snap.queue) {
      try {
        const res = await fetch(item.url, {
          method: item.method || 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: item.body ? JSON.stringify(item.body) : undefined
        });
        if (res.ok) {
          synced++;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    snap.queue = remaining;
    if (synced > 0) snap.lastSyncedAt = Date.now();
    writeOfflineSnapshot(uid, snap);
    renderOfflineModeBar();
    return { synced, remaining: remaining.length };
  },

  async preloadOfflinePack() {
    if (this.isNetworkOffline()) {
      showToast('Bạn đang Offline, hãy kết nối Internet để tải gói dữ liệu mới nhất!', 'warning');
      return false;
    }
    if (!this.isEnabled()) {
      saveOfflineConfig({ enabled: true, autoCacheData: true });
    }
    const statusBox = document.getElementById('offline-cfg-progress');
    if (statusBox) {
      statusBox.innerHTML = `<span class="badge badge-warning">${rmIcon('refresh', 13)} Đang tải gói Offline &amp; đồng bộ Service Worker...</span>`;
    }

    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'PRECACHE_SHELL' });
    }

    const cfg = readOfflineConfig();
    const targets = [
      '/api/public/settings',
      '/api/class',
      '/api/admin/subjects',
      typeof isStaff === 'function' && isStaff() ? '/api/admin/users' : '/api/user/directory'
    ];
    if (typeof currentUser !== 'undefined' && currentUser?.classId) {
      targets.push(`/api/announcements/${currentUser.classId}`);
      if (currentUser.uid) {
        targets.push(`/api/grades/${currentUser.classId}/${currentUser.uid}`);
      }
    }
    if (cfg.offlineScope === 'full') {
      targets.push('/api/entertainment', '/api/entertainment/minigames/status', '/api/entertainment/music', '/api/lectures');
    }

    let okCount = 0;
    for (const url of targets) {
      try {
        const r = await apiCall(url);
        if (r && r.success !== false) okCount++;
      } catch {}
    }
    if (typeof currentUser !== 'undefined' && currentUser) {
      this.saveUserSession(currentUser);
    }

    const stats = this.getStorageStats();
    if (statusBox) {
      statusBox.innerHTML = `<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Đã đóng gói ${okCount}/${targets.length} nguồn dữ liệu (${stats.cachedEndpoints} mục • ~${stats.sizeKb} KB) sẵn sàng chạy Offline!</div>`;
    }
    showToast(`Đã tải xong gói Offline (${okCount} mục)!`, 'success');
    refreshOfflineModalStatsUI();
    return true;
  }
};

function renderOfflineModeBar() {
  const bar = document.getElementById('offline-mode-bar');
  if (!bar) return;
  const offlineNow = (typeof navigator !== 'undefined' && navigator.onLine === false) || Boolean(typeof currentUser !== 'undefined' && currentUser?._isOfflineSession);
  const stats = RMClassOffline.getStorageStats();
  const cfg = RMClassOffline.getConfig();

  if (!offlineNow && stats.queueCount === 0) {
    bar.classList.add('hidden');
    return;
  }

  bar.classList.remove('hidden');
  const timeText = stats.lastSyncedAt
    ? new Date(stats.lastSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : 'Chưa có';

  if (offlineNow) {
    bar.innerHTML = `
      <span>
        ${rmIcon('offline', 15)}
        <strong>CHẾ ĐỘ OFFLINE</strong> — ${cfg.enabled ? `Đang dùng dữ liệu lưu cục bộ (đồng bộ lúc ${timeText})` : 'Chế độ lưu Offline đang tắt'}.
        ${stats.queueCount > 0 ? `<span class="badge" style="background:rgba(255,255,255,0.22);color:white;margin-left:6px">${stats.queueCount} chờ đồng bộ</span>` : ''}
      </span>
      <button type="button" class="btn-sm" style="background:white;color:#1E3A8A;border:none;font-weight:800;padding:4px 10px;border-radius:6px;cursor:pointer" onclick="openOfflineConfigModal()">
        ${rmIcon('wrench', 13)} Cấu hình Offline
      </button>
    `;
  } else {
    bar.innerHTML = `
      <span>
        ${rmIcon('sync', 15)}
        Có <strong>${stats.queueCount}</strong> thao tác Offline đang chờ đồng bộ lên máy chủ.
      </span>
      <button type="button" class="btn-sm" style="background:white;color:#1E3A8A;border:none;font-weight:800;padding:4px 10px;border-radius:6px;cursor:pointer" onclick="triggerManualOfflineSync()">
        ${rmIcon('refresh', 13)} Đồng bộ ngay
      </button>
    `;
  }
  if (typeof hydrateRmIcons === 'function') hydrateRmIcons(bar);
}

async function triggerManualOfflineSync() {
  const res = await RMClassOffline.syncQueue();
  if (res.synced > 0) {
    showToast(`Đã đồng bộ ${res.synced} thao tác lên máy chủ!`, 'success');
    if (typeof loadGlobalData === 'function') await loadGlobalData();
  } else if (res.remaining > 0) {
    showToast(`Còn ${res.remaining} mục chưa đồng bộ được, kiểm tra lại kết nối mạng.`, 'warning');
  } else {
    showToast('Không có dữ liệu nào đang chờ đồng bộ.', 'info');
  }
}

function refreshOfflineModalStatsUI() {
  const statsBox = document.getElementById('offline-stats-summary');
  if (!statsBox) return;
  const stats = RMClassOffline.getStorageStats();
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  const lastSyncStr = stats.lastSyncedAt
    ? new Date(stats.lastSyncedAt).toLocaleString('vi-VN')
    : 'Chưa từng tải gói Offline';
  statsBox.innerHTML = `
    <div class="admin-kpi-bar" style="margin:0">
      <div class="admin-kpi-pill"><strong style="color:${isOnline ? '#16A34A' : '#EA580C'}">${isOnline ? 'Online' : 'Offline'}</strong><span>Kết nối mạng</span></div>
      <div class="admin-kpi-pill"><strong style="color:#1565C0">${stats.cachedEndpoints}</strong><span>Mục đã lưu</span></div>
      <div class="admin-kpi-pill"><strong style="color:#7E22CE">~${stats.sizeKb} KB</strong><span>Bộ nhớ Offline</span></div>
      <div class="admin-kpi-pill"><strong style="color:#B45309">${stats.queueCount}</strong><span>Hàng đợi đồng bộ</span></div>
    </div>
    <div style="font-size:12px;color:var(--text-secondary);margin-top:8px">Đồng bộ gần nhất: <strong>${escapeHtml(lastSyncStr)}</strong></div>
  `;
}

function onToggleOfflineSettingInput() {
  const enabled = Boolean(document.getElementById('off-cfg-enabled')?.checked);
  const autoCacheData = Boolean(document.getElementById('off-cfg-autocache')?.checked);
  const autoSyncOnline = Boolean(document.getElementById('off-cfg-autosync')?.checked);
  const offlineScope = document.getElementById('off-cfg-scope')?.value || 'full';
  RMClassOffline.updateConfig({ enabled, autoCacheData, autoSyncOnline, offlineScope });
  showToast('Đã lưu cấu hình chạy Offline!', 'success');
}

function clearAllOfflineStoragePrompt() {
  RMClassOffline.clearUserData();
  refreshOfflineModalStatsUI();
  const statusBox = document.getElementById('offline-cfg-progress');
  if (statusBox) {
    statusBox.innerHTML = `<div class="success-msg" style="margin:0">${rmIcon('check', 15)} Đã xóa toàn bộ bộ nhớ đệm Offline trên thiết bị này!</div>`;
  }
  showToast('Đã dọn sạch dữ liệu Offline!', 'success');
}

async function openOfflineConfigModal() {
  const cfg = RMClassOffline.getConfig();
  const isDesktop = Boolean(window.rmclassDesktop?.isDesktopApp);
  let otaInfo = null;
  if (isDesktop && typeof window.rmclassDesktop.getOtaStatus === 'function') {
    try { otaInfo = await window.rmclassDesktop.getOtaStatus(); } catch {}
  }

  openModal(`
    <div class="modal-title">${rmIcon('offline', 20)} Cấu Hình Chạy Offline &amp; Đồng Bộ (V.1.5.0)</div>
    <p class="text-muted" style="margin-bottom:12px">
      Tùy chỉnh khả năng chạy không cần mạng trên Web / PWA và kiểm tra gói giao diện OTA trên Desktop App.
    </p>

    <div id="offline-stats-summary" style="margin-bottom:14px"></div>

    <div style="background:var(--card-surface);border:1.5px solid #C8DDF4;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
      <label class="confirm-check-row" style="margin:0">
        <input type="checkbox" id="off-cfg-enabled" ${cfg.enabled ? 'checked' : ''} onchange="onToggleOfflineSettingInput()"/>
        <span><strong>Bật Chế độ Chạy Offline</strong><br/><small class="text-muted">Cho phép mở app, xem lại Bảng điểm, Sơ đồ lớp, Trật tự, Long MX và Nghe nhạc nội bộ ngay cả khi mất Internet.</small></span>
      </label>
      <label class="confirm-check-row" style="margin:0">
        <input type="checkbox" id="off-cfg-autocache" ${cfg.autoCacheData ? 'checked' : ''} onchange="onToggleOfflineSettingInput()"/>
        <span><strong>Tự động sao lưu dữ liệu đã xem theo tài khoản</strong><br/><small class="text-muted">Lưu bản sao cục bộ trong trình duyệt hiện tại và tự xóa khi bạn Đăng xuất.</small></span>
      </label>
      <label class="confirm-check-row" style="margin:0">
        <input type="checkbox" id="off-cfg-autosync" ${cfg.autoSyncOnline ? 'checked' : ''} onchange="onToggleOfflineSettingInput()"/>
        <span><strong>Tự động đồng bộ hàng đợi khi có mạng trở lại</strong></span>
      </label>
      <div class="form-group" style="margin:4px 0 0">
        <label style="font-size:12.5px">Phạm vi dữ liệu Offline</label>
        <select id="off-cfg-scope" class="form-select" onchange="onToggleOfflineSettingInput()">
          <option value="full" ${cfg.offlineScope === 'full' ? 'selected' : ''}>Đầy đủ (Bảng điểm, Lớp học, Thông báo, Long MX, Playlist, Video)</option>
          <option value="essential" ${cfg.offlineScope === 'essential' ? 'selected' : ''}>Tinh gọn (Chỉ Hồ sơ, Lớp học, Bảng điểm, Sơ đồ &amp; Trật tự)</option>
        </select>
      </div>
    </div>

    ${isDesktop ? `
      <div style="background:linear-gradient(155deg,#EEF2FF,#E0E7FF);border:1.5px solid #A5B4FC;border-radius:12px;padding:12px 14px;margin-bottom:14px">
        <div style="font-weight:800;color:#3730A3;font-size:13.5px;margin-bottom:4px">
          ${rmIcon('laptop', 15)} Gói Giao Diện Nội Bộ &amp; Tự Cập Nhật OTA (Desktop App)
        </div>
        <div style="font-size:12.5px;color:#312E81;line-height:1.5">
          • Giao diện đang dùng: <strong>v${escapeHtml(otaInfo?.activeVersion || '1.5.0')}</strong> (${otaInfo?.source === 'ota-downloaded' ? 'Bản tải OTA mới nhất' : 'Bản đóng gói sẵn trong App'})<br/>
          • Máy chủ / Nguồn OTA: <code>${escapeHtml(otaInfo?.manifestUrl || 'Tự động theo URL Server')}</code>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button type="button" class="btn-primary btn-sm" onclick="window.rmclassDesktop?.checkOtaUpdate(true)">${rmIcon('sync', 13)} Kiểm tra bản cập nhật OTA</button>
          <button type="button" class="btn-secondary btn-sm" onclick="window.rmclassDesktop?.openServerSetup()">${rmIcon('wrench', 13)} Cấu hình Server &amp; Link .json OTA</button>
        </div>
      </div>
    ` : ''}

    <div id="offline-cfg-progress" style="margin-bottom:12px"></div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-primary btn-sm" onclick="RMClassOffline.preloadOfflinePack()">${rmIcon('install', 14)} Tải gói Offline ngay</button>
        <button type="button" class="btn-success btn-sm" onclick="triggerManualOfflineSync()">${rmIcon('sync', 14)} Đồng bộ hàng đợi</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-danger btn-sm" onclick="clearAllOfflineStoragePrompt()">Xóa cache Offline</button>
        <button type="button" class="btn-secondary btn-sm" onclick="closeModal()">Đóng</button>
      </div>
    </div>
  `);
  refreshOfflineModalStatsUI();
}

window.RMClassOffline = RMClassOffline;

window.addEventListener('online', async () => {
  renderOfflineModeBar();
  const cfg = RMClassOffline.getConfig();
  if (cfg.enabled && cfg.autoSyncOnline) {
    const res = await RMClassOffline.syncQueue();
    if (res.synced > 0) {
      showToast(`Đã tự động đồng bộ ${res.synced} thao tác Offline lên máy chủ!`, 'success');
    }
  }
  if (typeof currentUser !== 'undefined' && currentUser?._isOfflineSession && typeof checkSession === 'function') {
    const verified = await checkSession();
    if (verified && !verified._isOfflineSession && typeof onUserLoggedIn === 'function') {
      await onUserLoggedIn(verified);
    }
  }
});

window.addEventListener('offline', () => {
  renderOfflineModeBar();
});
