// appSettings.js — Cài đặt Hệ thống, Chế độ Potato Machine (Thiết bị yếu), Giao diện Màu sắc & Bố cục (V.1.6.1)

const RM_UI_PREFS_KEY = 'rm_ui_prefs_v1';

const DEFAULT_RM_UI_PREFS = {
  potatoTier: 'standard', // 'standard' | 'eco' | 'potato-ultra'
  disableAnimations: false,
  disableShadowsBlur: false,
  disableWallpapers: false,
  deferForumImages: false,
  aggressiveDomCleanup: true,
  chatMaxDomMessages: 60,
  darkMode: false,
  themeColor: 'blue',
  customColor: '#1565C0',
  layoutDensity: 'standard', // 'comfortable' | 'standard' | 'compact'
  layoutWidth: 'standard',   // 'standard' | 'wide' | 'full'
  layoutRadius: 'standard',  // 'rounded' | 'standard' | 'sharp'
  fontScale: '100',          // '92' | '100' | '108'
  compactHero: false
};

const RM_THEME_PALETTES = {
  blue: {
    name: 'Xanh Học Đường',
    primary: '#1565C0',
    primaryLight: '#1E88E5',
    primaryDark: '#0D47A1',
    navGrad: 'linear-gradient(125deg, #0D47A1 0%, #1565C0 55%, #00695C 100%)',
    heroGrad: 'linear-gradient(135deg, #0D47A1 0%, #1565C0 55%, #00796B 100%)',
    swatch: '#1565C0'
  },
  emerald: {
    name: 'Ngọc Lục Bảo',
    primary: '#059669',
    primaryLight: '#10B981',
    primaryDark: '#065F46',
    navGrad: 'linear-gradient(125deg, #065F46 0%, #059669 60%, #0D9488 100%)',
    heroGrad: 'linear-gradient(135deg, #064E3B 0%, #059669 55%, #0284C7 100%)',
    swatch: '#059669'
  },
  indigo: {
    name: 'Tím Indigo',
    primary: '#4F46E5',
    primaryLight: '#6366F1',
    primaryDark: '#3730A3',
    navGrad: 'linear-gradient(125deg, #312E81 0%, #4F46E5 58%, #7C3AED 100%)',
    heroGrad: 'linear-gradient(135deg, #312E81 0%, #4F46E5 58%, #0284C7 100%)',
    swatch: '#4F46E5'
  },
  amber: {
    name: 'Hổ Phách Ấm',
    primary: '#D97706',
    primaryLight: '#F59E0B',
    primaryDark: '#92400E',
    navGrad: 'linear-gradient(125deg, #92400E 0%, #D97706 58%, #EA580C 100%)',
    heroGrad: 'linear-gradient(135deg, #78350F 0%, #D97706 60%, #B91C1C 100%)',
    swatch: '#D97706'
  },
  pink: {
    name: 'Hồng Sakura',
    primary: '#DB2777',
    primaryLight: '#EC4899',
    primaryDark: '#9D174D',
    navGrad: 'linear-gradient(125deg, #831843 0%, #DB2777 60%, #7C3AED 100%)',
    heroGrad: 'linear-gradient(135deg, #9D174D 0%, #DB2777 58%, #F43F5E 100%)',
    swatch: '#DB2777'
  },
  cyan: {
    name: 'Đại Dương Cyan',
    primary: '#0891B2',
    primaryLight: '#06B6D4',
    primaryDark: '#155E75',
    navGrad: 'linear-gradient(125deg, #164E63 0%, #0891B2 60%, #2563EB 100%)',
    heroGrad: 'linear-gradient(135deg, #155E75 0%, #0891B2 55%, #059669 100%)',
    swatch: '#0891B2'
  },
  crimson: {
    name: 'Đỏ Nhiệt Huyết',
    primary: '#DC2626',
    primaryLight: '#EF4444',
    primaryDark: '#991B1B',
    navGrad: 'linear-gradient(125deg, #7F1D1D 0%, #DC2626 58%, #EA580C 100%)',
    heroGrad: 'linear-gradient(135deg, #991B1B 0%, #DC2626 58%, #B45309 100%)',
    swatch: '#DC2626'
  },
  slate: {
    name: 'Than Tối Giản',
    primary: '#334155',
    primaryLight: '#475569',
    primaryDark: '#0F172A',
    navGrad: 'linear-gradient(125deg, #0F172A 0%, #334155 60%, #1E293B 100%)',
    heroGrad: 'linear-gradient(135deg, #0F172A 0%, #334155 60%, #1D4ED8 100%)',
    swatch: '#334155'
  }
};

let currentAppSettingsTab = 'potato';

function adjustHexColor(hex, factor = 0) {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(String(hex || '').trim()) ? String(hex).trim() : '#1565C0';
  const num = parseInt(clean.slice(1), 16);
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  if (factor < 0) {
    const k = 1 + factor;
    r = Math.max(0, Math.round(r * k));
    g = Math.max(0, Math.round(g * k));
    b = Math.max(0, Math.round(b * k));
  } else if (factor > 0) {
    r = Math.min(255, Math.round(r + (255 - r) * factor));
    g = Math.min(255, Math.round(g + (255 - g) * factor));
    b = Math.min(255, Math.round(b + (255 - b) * factor));
  }
  return `#${[r, g, b].map(x => x.toString(16).padStart(2, '0')).join('')}`;
}

function readUiPreferences() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(RM_UI_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_RM_UI_PREFS, ...parsed };
        }
      }
    }
  } catch {}
  return { ...DEFAULT_RM_UI_PREFS };
}

function saveUiPreferences(partial = {}) {
  const next = { ...readUiPreferences(), ...partial };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RM_UI_PREFS_KEY, JSON.stringify(next));
    }
  } catch {}
  applyUiPreferences(next);
  return next;
}

function applyUiPreferences(prefsInput = null) {
  const prefs = prefsInput || readUiPreferences();
  if (typeof document === 'undefined' || !document.body) return prefs;

  const root = document.documentElement;
  const body = document.body;

  const isEco = prefs.potatoTier === 'eco';
  const isUltra = prefs.potatoTier === 'potato-ultra';
  const isPotato = isEco || isUltra;

  body.classList.toggle('potato-mode', isPotato);
  body.classList.toggle('potato-eco', isEco);
  body.classList.toggle('potato-ultra', isUltra);
  body.classList.toggle('potato-no-anim', Boolean(prefs.disableAnimations || isPotato));
  body.classList.toggle('potato-no-shadow', Boolean(prefs.disableShadowsBlur || isPotato));
  body.classList.toggle('potato-no-wallpaper', Boolean(prefs.disableWallpapers || isUltra));
  body.classList.toggle('dark-mode', Boolean(prefs.darkMode));

  body.classList.toggle('density-comfortable', prefs.layoutDensity === 'comfortable');
  body.classList.toggle('density-compact', prefs.layoutDensity === 'compact');

  body.classList.toggle('layout-wide', prefs.layoutWidth === 'wide');
  body.classList.toggle('layout-full', prefs.layoutWidth === 'full');

  body.classList.toggle('radius-rounded', prefs.layoutRadius === 'rounded');
  body.classList.toggle('radius-sharp', prefs.layoutRadius === 'sharp');
  body.classList.toggle('compact-hero', Boolean(prefs.compactHero));

  const scaleMap = { '92': '0.92', '100': '1', '108': '1.08' };
  const fontScaleVal = scaleMap[String(prefs.fontScale)] || '1';
  if (root && root.style) {
    if (fontScaleVal === '1') {
      root.style.removeProperty('font-size');
    } else {
      root.style.fontSize = `${Math.round(parseFloat(fontScaleVal) * 16)}px`;
    }

    if (prefs.themeColor === 'custom') {
      const base = /^#[0-9A-Fa-f]{6}$/.test(prefs.customColor) ? prefs.customColor : '#1565C0';
      const dark = adjustHexColor(base, -0.28);
      const light = adjustHexColor(base, 0.22);
      root.style.setProperty('--primary', base);
      root.style.setProperty('--primary-dark', dark);
      root.style.setProperty('--primary-light', light);
      root.style.setProperty('--bg-nav', `linear-gradient(125deg, ${dark} 0%, ${base} 60%, ${light} 100%)`);
      root.style.setProperty('--hero-gradient', `linear-gradient(135deg, ${dark} 0%, ${base} 62%, ${light} 100%)`);
    } else if (prefs.themeColor && prefs.themeColor !== 'blue' && RM_THEME_PALETTES[prefs.themeColor]) {
      const p = RM_THEME_PALETTES[prefs.themeColor];
      root.style.setProperty('--primary', p.primary);
      root.style.setProperty('--primary-dark', p.primaryDark);
      root.style.setProperty('--primary-light', p.primaryLight);
      root.style.setProperty('--bg-nav', p.navGrad);
      root.style.setProperty('--hero-gradient', p.heroGrad);
    } else {
      root.style.removeProperty('--primary');
      root.style.removeProperty('--primary-dark');
      root.style.removeProperty('--primary-light');
      root.style.removeProperty('--bg-nav');
      root.style.removeProperty('--hero-gradient');
    }
  }

  // Re-evaluate personal wallpaper & meta theme-color
  if (typeof applyPersonalWallpaper === 'function' && typeof currentUser !== 'undefined') {
    applyPersonalWallpaper(currentUser?.wallpaper || null, currentUser?.wallpaperDim);
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const activePrimary = prefs.darkMode
      ? '#0F172A'
      : (prefs.themeColor === 'custom'
        ? prefs.customColor
        : (RM_THEME_PALETTES[prefs.themeColor]?.primary || '#1565C0'));
    metaTheme.setAttribute('content', activePrimary);
  }

  return prefs;
}

function isPotatoMode() {
  const p = readUiPreferences();
  return p.potatoTier === 'eco' || p.potatoTier === 'potato-ultra';
}

function isPotatoUltra() {
  return readUiPreferences().potatoTier === 'potato-ultra';
}

function shouldDeferForumImages() {
  const p = readUiPreferences();
  return Boolean(p.deferForumImages || p.potatoTier === 'potato-ultra');
}

function shouldAggressiveCleanupDom() {
  const p = readUiPreferences();
  return p.aggressiveDomCleanup !== false;
}

function getMaxChatDomMessages() {
  const p = readUiPreferences();
  const n = parseInt(p.chatMaxDomMessages, 10);
  if (p.potatoTier === 'potato-ultra') return Math.min(25, n || 25);
  if (p.potatoTier === 'eco') return Math.min(40, n || 40);
  return Number.isFinite(n) && n >= 15 ? n : 60;
}

function getLiveMemoryMetrics() {
  const domNodes = typeof document !== 'undefined' ? document.getElementsByTagName('*').length : 0;
  const imgCount = typeof document !== 'undefined' ? document.getElementsByTagName('img').length : 0;
  let heapUsedMb = null;
  let heapLimitMb = null;
  if (typeof performance !== 'undefined' && performance.memory) {
    heapUsedMb = Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
    heapLimitMb = Math.round((performance.memory.jsHeapSizeLimit / (1024 * 1024)) * 10) / 10;
  }
  return { domNodes, imgCount, heapUsedMb, heapLimitMb };
}

async function runManualRamCleanup(silent = false) {
  const before = getLiveMemoryMetrics();
  if (typeof cleanupInactivePageResources === 'function') {
    cleanupInactivePageResources(typeof currentPageName !== 'undefined' ? currentPageName : '');
  }
  if (typeof trimRobertAiMemory === 'function') {
    trimRobertAiMemory(true);
  }
  if (window.RMClassOffline?.pruneOldCache) {
    window.RMClassOffline.pruneOldCache();
  }
  if (window.rmclassDesktop?.trimMemory) {
    try { await window.rmclassDesktop.trimMemory(); } catch {}
  }
  const after = getLiveMemoryMetrics();
  const freed = Math.max(0, before.domNodes - after.domNodes);
  if (!silent && typeof showToast === 'function') {
    showToast(
      `Đã dọn bộ nhớ! Hiện còn ${after.domNodes} DOM nodes${freed > 0 ? ` (giải phóng ${freed} node ẩn)` : ''}.`,
      'success'
    );
  }
  if (document.getElementById('rm-settings-modal-root')) {
    renderAppSettingsModalContent();
  }
  return { before, after, freed };
}

function openAppSettingsModal(tab = 'potato') {
  currentAppSettingsTab = ['potato', 'appearance', 'layout'].includes(tab) ? tab : 'potato';
  renderAppSettingsModalContent();
}

function switchAppSettingsTab(tab) {
  currentAppSettingsTab = ['potato', 'appearance', 'layout'].includes(tab) ? tab : 'potato';
  renderAppSettingsModalContent();
}

function setPotatoTier(tier) {
  if (tier === 'standard') {
    saveUiPreferences({
      potatoTier: 'standard',
      disableAnimations: false,
      disableShadowsBlur: false,
      disableWallpapers: false,
      deferForumImages: false,
      aggressiveDomCleanup: true,
      chatMaxDomMessages: 60
    });
  } else if (tier === 'eco') {
    saveUiPreferences({
      potatoTier: 'eco',
      disableAnimations: true,
      disableShadowsBlur: true,
      disableWallpapers: false,
      deferForumImages: false,
      aggressiveDomCleanup: true,
      chatMaxDomMessages: 40
    });
  } else {
    saveUiPreferences({
      potatoTier: 'potato-ultra',
      disableAnimations: true,
      disableShadowsBlur: true,
      disableWallpapers: true,
      deferForumImages: true,
      aggressiveDomCleanup: true,
      chatMaxDomMessages: 25
    });
    runManualRamCleanup(true);
  }
  if (typeof showToast === 'function') {
    const labels = {
      standard: 'Đã chuyển về chế độ Tiêu chuẩn',
      eco: 'Đã bật Chế độ Tiết Kiệm RAM (Eco)',
      'potato-ultra': 'Đã bật Potato Machine Siêu Nhẹ cho thiết bị yếu!'
    };
    showToast(labels[tier] || 'Đã cập nhật hiệu năng!', 'success');
  }
  renderAppSettingsModalContent();
}

function togglePotatoOpt(key, checked) {
  const allowed = ['disableAnimations', 'disableShadowsBlur', 'disableWallpapers', 'deferForumImages', 'aggressiveDomCleanup'];
  if (!allowed.includes(key)) return;
  saveUiPreferences({ [key]: Boolean(checked) });
  renderAppSettingsModalContent();
}

function setThemeDarkMode(enabled) {
  saveUiPreferences({ darkMode: Boolean(enabled) });
  renderAppSettingsModalContent();
}

function setThemeAccentPreset(presetKey) {
  if (!RM_THEME_PALETTES[presetKey]) return;
  saveUiPreferences({
    themeColor: presetKey,
    customColor: RM_THEME_PALETTES[presetKey].primary
  });
  renderAppSettingsModalContent();
}

function setThemeCustomColor(hex) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(String(hex || ''))) return;
  saveUiPreferences({
    themeColor: 'custom',
    customColor: hex
  });
  renderAppSettingsModalContent();
}

function setLayoutPref(key, value) {
  const allowed = ['layoutDensity', 'layoutWidth', 'layoutRadius', 'fontScale', 'compactHero'];
  if (!allowed.includes(key)) return;
  saveUiPreferences({ [key]: key === 'compactHero' ? Boolean(value) : value });
  renderAppSettingsModalContent();
}

function resetAllUiPrefs() {
  saveUiPreferences({ ...DEFAULT_RM_UI_PREFS });
  if (typeof showToast === 'function') {
    showToast('Đã khôi phục toàn bộ Cài đặt & Giao diện mặc định!', 'info');
  }
  renderAppSettingsModalContent();
}

function renderAppSettingsModalContent() {
  if (typeof openModal !== 'function') return;
  const prefs = readUiPreferences();
  const metrics = getLiveMemoryMetrics();

  const tabPotatoHtml = `
    <div class="rm-settings-panel">
      <div class="rm-ram-meter-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div>
            <div style="font-weight:800;font-size:14px;display:flex;align-items:center;gap:6px">
              ${typeof rmIcon === 'function' ? rmIcon('ram', 18) : ''} Bộ nhớ &amp; DOM hiện tại
            </div>
            <div class="text-muted" style="font-size:12px;margin-top:3px">
              DOM Nodes: <strong>${metrics.domNodes}</strong> • Ảnh đang nạp: <strong>${metrics.imgCount}</strong>${metrics.heapUsedMb !== null ? ` • JS Heap: <strong>${metrics.heapUsedMb} MB</strong> / ${metrics.heapLimitMb} MB` : ''}
            </div>
          </div>
          <button type="button" class="btn-primary btn-sm" onclick="runManualRamCleanup(false)">
            <i class="fas fa-broom"></i> Dọn RAM ngay
          </button>
        </div>
      </div>

      <div style="font-weight:700;font-size:13px;margin:14px 0 8px">Chọn mức tối ưu Potato Machine cho thiết bị:</div>
      <div class="rm-tier-grid">
        <button type="button" class="rm-tier-card ${prefs.potatoTier === 'standard' ? 'active' : ''}" onclick="setPotatoTier('standard')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('sparkles', 18) : ''} Tiêu chuẩn</div>
          <div class="rm-tier-desc">Đủ hiệu ứng mượt, vẫn tự dọn trang ẩn khi chuyển mục để giảm RAM.</div>
        </button>
        <button type="button" class="rm-tier-card ${prefs.potatoTier === 'eco' ? 'active' : ''}" onclick="setPotatoTier('eco')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('bolt', 18) : ''} Tiết Kiệm RAM (Eco)</div>
          <div class="rm-tier-desc">Tắt hiệu ứng chuyển động &amp; bóng mờ GPU, giới hạn 40 tin chat DOM.</div>
        </button>
        <button type="button" class="rm-tier-card ${prefs.potatoTier === 'potato-ultra' ? 'active' : ''}" onclick="setPotatoTier('potato-ultra')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('potato', 18) : ''} Potato Siêu Nhẹ</div>
          <div class="rm-tier-desc">Cho máy RAM yếu/cũ: Tắt nền wallpaper nặng, ẩn ảnh Forum chờ bấm, tối đa 25 tin chat.</div>
        </button>
      </div>

      <div style="font-weight:700;font-size:13px;margin:14px 0 8px">Tùy chỉnh chi tiết từng tối ưu:</div>
      <div class="rm-opt-list">
        <label class="rm-opt-row">
          <span><strong>Dọn DOM &amp; ngắt Listener trang ẩn</strong><small>Giải phóng bảng điểm/sơ đồ/forum/đồng hồ ngầm khi chuyển trang khác</small></span>
          <input type="checkbox" ${prefs.aggressiveDomCleanup !== false ? 'checked' : ''} onchange="togglePotatoOpt('aggressiveDomCleanup', this.checked)"/>
        </label>
        <label class="rm-opt-row">
          <span><strong>Tắt toàn bộ hiệu ứng &amp; chuyển động</strong><small>Giảm tải CPU/GPU khi cuộn trang hoặc mở hộp thoại</small></span>
          <input type="checkbox" ${prefs.disableAnimations ? 'checked' : ''} onchange="togglePotatoOpt('disableAnimations', this.checked)"/>
        </label>
        <label class="rm-opt-row">
          <span><strong>Tắt đổ bóng (box-shadow) &amp; làm mờ (blur)</strong><small>Giảm mạnh VRAM bộ nhớ đồ họa trên máy yếu &amp; điện thoại cũ</small></span>
          <input type="checkbox" ${prefs.disableShadowsBlur ? 'checked' : ''} onchange="togglePotatoOpt('disableShadowsBlur', this.checked)"/>
        </label>
        <label class="rm-opt-row">
          <span><strong>Ẩn hình nền Wallpaper cá nhân &amp; họa tiết nền</strong><small>Dùng nền đơn sắc siêu nhẹ, không giải mã ảnh nền lớn</small></span>
          <input type="checkbox" ${prefs.disableWallpapers ? 'checked' : ''} onchange="togglePotatoOpt('disableWallpapers', this.checked)"/>
        </label>
        <label class="rm-opt-row">
          <span><strong>Chỉ tải ảnh Forum khi bấm xem</strong><small>Không tự động giải mã ảnh lớn trong Bảng tin Forum</small></span>
          <input type="checkbox" ${prefs.deferForumImages ? 'checked' : ''} onchange="togglePotatoOpt('deferForumImages', this.checked)"/>
        </label>
      </div>
    </div>
  `;

  const tabAppearanceHtml = `
    <div class="rm-settings-panel">
      <label class="rm-opt-row" style="margin-bottom:14px;border-radius:12px">
        <span style="display:flex;align-items:center;gap:10px">
          ${typeof rmIcon === 'function' ? rmIcon(prefs.darkMode ? 'moon' : 'sun', 22) : ''}
          <span><strong>Chế độ Tối (Dark Mode)</strong><small>Dịu mắt ban đêm, giảm chói màn hình khi học bài khuya</small></span>
        </span>
        <input type="checkbox" ${prefs.darkMode ? 'checked' : ''} onchange="setThemeDarkMode(this.checked)"/>
      </label>

      <div style="font-weight:700;font-size:13px;margin-bottom:8px">Bảng màu chủ đạo (Accent Theme):</div>
      <div class="rm-swatch-grid">
        ${Object.entries(RM_THEME_PALETTES).map(([k, p]) => `
          <button type="button" class="rm-swatch-btn ${prefs.themeColor === k ? 'active' : ''}" onclick="setThemeAccentPreset('${k}')">
            <span class="rm-swatch-dot" style="background:${p.swatch}"></span>
            <span>${p.name}</span>
          </button>
        `).join('')}
      </div>

      <div style="margin-top:14px;padding:12px;border-radius:12px;border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>
          <strong style="font-size:13px">Màu tùy chọn riêng (Custom Color)</strong>
          <div class="text-muted" style="font-size:12px">Tự chọn bất kỳ tông màu nào bạn thích: <code>${escapeHtml(prefs.customColor || '#1565C0')}</code></div>
        </div>
        <input type="color" value="${/^#[0-9A-Fa-f]{6}$/.test(prefs.customColor) ? prefs.customColor : '#1565C0'}" onchange="setThemeCustomColor(this.value)" style="width:48px;height:36px;border:none;border-radius:8px;cursor:pointer;background:transparent"/>
      </div>
    </div>
  `;

  const tabLayoutHtml = `
    <div class="rm-settings-panel">
      <div style="font-weight:700;font-size:13px;margin-bottom:8px">Mật độ khoảng cách (Layout Density):</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.layoutDensity === 'comfortable' ? 'active' : ''}" onclick="setLayoutPref('layoutDensity', 'comfortable')">Thoáng rộng</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutDensity === 'standard' ? 'active' : ''}" onclick="setLayoutPref('layoutDensity', 'standard')">Tiêu chuẩn</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutDensity === 'compact' ? 'active' : ''}" onclick="setLayoutPref('layoutDensity', 'compact')">Thu gọn (Compact)</button>
      </div>

      <div style="font-weight:700;font-size:13px;margin:14px 0 8px">Độ rộng khung nội dung:</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.layoutWidth === 'standard' ? 'active' : ''}" onclick="setLayoutPref('layoutWidth', 'standard')">Chuẩn (1220px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutWidth === 'wide' ? 'active' : ''}" onclick="setLayoutPref('layoutWidth', 'wide')">Rộng (1440px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutWidth === 'full' ? 'active' : ''}" onclick="setLayoutPref('layoutWidth', 'full')">Tràn màn hình (98%)</button>
      </div>

      <div style="font-weight:700;font-size:13px;margin:14px 0 8px">Kiểu bo góc thẻ (Border Radius):</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.layoutRadius === 'rounded' ? 'active' : ''}" onclick="setLayoutPref('layoutRadius', 'rounded')">Mềm mại (18px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutRadius === 'standard' ? 'active' : ''}" onclick="setLayoutPref('layoutRadius', 'standard')">Cân đối (12px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutRadius === 'sharp' ? 'active' : ''}" onclick="setLayoutPref('layoutRadius', 'sharp')">Vuông gọn (5px)</button>
      </div>

      <div style="font-weight:700;font-size:13px;margin:14px 0 8px">Kích thước chữ hiển thị:</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.fontScale === '92' ? 'active' : ''}" onclick="setLayoutPref('fontScale', '92')">Nhỏ gọn (92%)</button>
        <button type="button" class="rm-seg-btn ${prefs.fontScale === '100' ? 'active' : ''}" onclick="setLayoutPref('fontScale', '100')">Chuẩn (100%)</button>
        <button type="button" class="rm-seg-btn ${prefs.fontScale === '108' ? 'active' : ''}" onclick="setLayoutPref('fontScale', '108')">Chữ lớn (108%)</button>
      </div>

      <label class="rm-opt-row" style="margin-top:14px;border-radius:12px">
        <span><strong>Thu gọn Banner chào mừng Trang chủ</strong><small>Tiết kiệm diện tích cuộn trang cho màn hình nhỏ</small></span>
        <input type="checkbox" ${prefs.compactHero ? 'checked' : ''} onchange="setLayoutPref('compactHero', this.checked)"/>
      </label>
    </div>
  `;

  openModal(`
    <div id="rm-settings-modal-root">
      <div class="modal-title">${typeof rmIcon === 'function' ? rmIcon('sliders', 20) : ''} Cài Đặt Giao Diện &amp; Tối Ưu RAM (V.1.6.1)</div>
      <div class="admin-tabs" style="margin-bottom:14px">
        <button type="button" class="admin-tab ${currentAppSettingsTab === 'potato' ? 'active' : ''}" onclick="switchAppSettingsTab('potato')">
          ${typeof rmIcon === 'function' ? rmIcon('potato', 14) : ''} Potato Machine &amp; RAM
        </button>
        <button type="button" class="admin-tab ${currentAppSettingsTab === 'appearance' ? 'active' : ''}" onclick="switchAppSettingsTab('appearance')">
          ${typeof rmIcon === 'function' ? rmIcon('palette', 14) : ''} Màu sắc &amp; Nền tối
        </button>
        <button type="button" class="admin-tab ${currentAppSettingsTab === 'layout' ? 'active' : ''}" onclick="switchAppSettingsTab('layout')">
          ${typeof rmIcon === 'function' ? rmIcon('layout', 14) : ''} Bố cục &amp; Cỡ chữ
        </button>
      </div>

      ${currentAppSettingsTab === 'potato' ? tabPotatoHtml : ''}
      ${currentAppSettingsTab === 'appearance' ? tabAppearanceHtml : ''}
      ${currentAppSettingsTab === 'layout' ? tabLayoutHtml : ''}

      <div class="form-actions" style="margin-top:16px;justify-content:space-between">
        <button type="button" class="btn-secondary btn-sm" onclick="resetAllUiPrefs()"><i class="fas fa-undo"></i> Khôi phục mặc định</button>
        <button type="button" class="btn-primary" onclick="closeModal()">Hoàn tất</button>
      </div>
    </div>
  `);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyUiPreferences());
  } else {
    applyUiPreferences();
  }
}
