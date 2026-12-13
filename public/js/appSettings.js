// appSettings.js — Mục Cài đặt Người dùng (Settings Page & Modal): Hồ sơ, Potato Machine, Giao diện, Bố cục & Hệ thống (V.1.6.1)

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

let currentAppSettingsTab = 'account';
let currentModalSettingsTab = 'potato';

function safeEsc(str) {
  if (typeof escapeHtml === 'function') return escapeHtml(str);
  return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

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

function refreshSettingsViews() {
  if (document.getElementById('page-settings')?.classList.contains('active')) {
    renderSettingsPageContent();
  }
  if (document.getElementById('rm-settings-modal-root')) {
    renderAppSettingsModalContent();
  }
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
  refreshSettingsViews();
  return { before, after, freed };
}

function buildPotatoTabHtml(prefs, metrics) {
  return `
    <div class="rm-settings-body-section">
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

      <div style="font-weight:700;font-size:13.5px;margin:16px 0 8px">Chọn chế độ hiệu năng Potato Machine:</div>
      <div class="rm-tier-grid">
        <button type="button" class="rm-tier-card ${prefs.potatoTier === 'standard' ? 'active' : ''}" onclick="setPotatoTier('standard')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('sparkles', 18) : ''} Tiêu chuẩn</div>
          <div class="rm-tier-desc">Đủ hiệu ứng mượt, tự động giải phóng DOM trang ẩn khi chuyển mục.</div>
        </button>
        <button type="button" class="rm-tier-card ${prefs.potatoTier === 'eco' ? 'active' : ''}" onclick="setPotatoTier('eco')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('bolt', 18) : ''} Tiết Kiệm RAM (Eco)</div>
          <div class="rm-tier-desc">Tắt hiệu ứng chuyển động &amp; bóng mờ GPU, giới hạn 40 tin chat DOM.</div>
        </button>
        <button type="button" class="rm-tier-card ${prefs.potatoTier === 'potato-ultra' ? 'active' : ''}" onclick="setPotatoTier('potato-ultra')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('potato', 18) : ''} Potato Siêu Nhẹ</div>
          <div class="rm-tier-desc">Cho máy yếu/cũ: Tắt wallpaper &amp; avatar bitmap, ẩn ảnh Forum chờ bấm, tối đa 25 tin chat.</div>
        </button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:16px 0 8px">Tùy chỉnh từng mục tối ưu RAM:</div>
      <div class="rm-opt-list">
        <label class="rm-opt-row">
          <span><strong>Dọn DOM &amp; ngắt Listener trang ẩn</strong><small>Tự giải phóng bảng điểm/sơ đồ/forum/đồng hồ ngầm khi rời trang</small></span>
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
}

function buildAppearanceTabHtml(prefs) {
  return `
    <div class="rm-settings-body-section">
      <label class="rm-opt-row" style="margin-bottom:14px;border-radius:12px">
        <span style="display:flex;align-items:center;gap:10px">
          ${typeof rmIcon === 'function' ? rmIcon(prefs.darkMode ? 'moon' : 'sun', 22) : ''}
          <span><strong>Chế độ Tối (Dark Mode)</strong><small>Dịu mắt ban đêm, giảm chói màn hình khi học bài khuya</small></span>
        </span>
        <input type="checkbox" ${prefs.darkMode ? 'checked' : ''} onchange="setThemeDarkMode(this.checked)"/>
      </label>

      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px">Bảng màu chủ đạo (Accent Theme):</div>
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
          <div class="text-muted" style="font-size:12px">Chọn bất kỳ tông màu yêu thích nào: <code>${safeEsc(prefs.customColor || '#1565C0')}</code></div>
        </div>
        <input type="color" value="${/^#[0-9A-Fa-f]{6}$/.test(prefs.customColor) ? prefs.customColor : '#1565C0'}" onchange="setThemeCustomColor(this.value)" style="width:48px;height:36px;border:none;border-radius:8px;cursor:pointer;background:transparent"/>
      </div>
    </div>
  `;
}

function buildLayoutTabHtml(prefs) {
  return `
    <div class="rm-settings-body-section">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px">Mật độ khoảng cách (Layout Density):</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.layoutDensity === 'comfortable' ? 'active' : ''}" onclick="setLayoutPref('layoutDensity', 'comfortable')">Thoáng rộng</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutDensity === 'standard' ? 'active' : ''}" onclick="setLayoutPref('layoutDensity', 'standard')">Tiêu chuẩn</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutDensity === 'compact' ? 'active' : ''}" onclick="setLayoutPref('layoutDensity', 'compact')">Thu gọn (Compact)</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Độ rộng khung nội dung:</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.layoutWidth === 'standard' ? 'active' : ''}" onclick="setLayoutPref('layoutWidth', 'standard')">Chuẩn (1220px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutWidth === 'wide' ? 'active' : ''}" onclick="setLayoutPref('layoutWidth', 'wide')">Rộng (1440px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutWidth === 'full' ? 'active' : ''}" onclick="setLayoutPref('layoutWidth', 'full')">Tràn màn hình (98%)</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Kiểu bo góc thẻ (Border Radius):</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.layoutRadius === 'rounded' ? 'active' : ''}" onclick="setLayoutPref('layoutRadius', 'rounded')">Mềm mại (18px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutRadius === 'standard' ? 'active' : ''}" onclick="setLayoutPref('layoutRadius', 'standard')">Cân đối (12px)</button>
        <button type="button" class="rm-seg-btn ${prefs.layoutRadius === 'sharp' ? 'active' : ''}" onclick="setLayoutPref('layoutRadius', 'sharp')">Vuông gọn (5px)</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Kích thước chữ hiển thị:</div>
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
}

function buildUserAccountTabHtml() {
  const user = typeof currentUser !== 'undefined' ? currentUser : null;
  if (!user) {
    return `
      <div class="rm-settings-body-section" style="text-align:center;padding:24px 14px">
        <div style="margin-bottom:10px">${typeof rmIconBadge === 'function' ? rmIconBadge('user', 'blue', 26) : ''}</div>
        <h3 style="margin-bottom:6px">Bạn chưa đăng nhập tài khoản</h3>
        <p class="text-muted" style="max-width:460px;margin:0 auto 16px;font-size:13px">
          Các cài đặt Giao diện, Dark Mode, Bố cục &amp; Potato Machine vẫn hoạt động bình thường cho khách. Đăng nhập để chỉnh sửa Avatar, Biệt danh, Ảnh Banner, Wallpaper cá nhân, Nhạc chủ đề và Mật khẩu!
        </p>
        <button type="button" class="btn-primary" onclick="openQuickAuthTab('login')">
          <i class="fas fa-sign-in-alt"></i> Đăng nhập ngay
        </button>
      </div>
    `;
  }
  const u = (typeof allUsers !== 'undefined' && allUsers[user.uid]) ? { ...allUsers[user.uid], ...user } : user;
  const clsName = u.classId && typeof allClasses !== 'undefined' && allClasses[u.classId] ? allClasses[u.classId].name : 'Chưa gán lớp';
  const roleLabel = u.role === 'admin' ? 'Admin' : u.role === 'modder' ? 'Modder' : u.role === 'teacher' ? 'Giáo viên' : 'Học sinh';
  const songLabel = u.themeSong?.title ? `${u.themeSong.title}${u.themeSong.artist ? ' — ' + u.themeSong.artist : ''}` : 'Chưa cài nhạc chủ đề';

  return `
    <div class="rm-settings-body-section">
      <div class="rm-user-summary-card">
        <div class="user-avatar" style="width:54px;height:54px;flex-shrink:0">
          ${typeof renderAvatarHtml === 'function' ? renderAvatarHtml(u, 'student') : ''}
        </div>
        <div style="flex:1;min-width:180px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="font-size:16px">${safeEsc(u.fullName || u.email)}</strong>
            ${u.nickname ? `<span class="nickname-badge">${typeof rmIcon === 'function' ? rmIcon('tag', 11) : ''} ${safeEsc(u.nickname)}</span>` : ''}
            <span class="badge badge-primary">${safeEsc(roleLabel)}</span>
          </div>
          <div class="text-muted" style="font-size:12.5px;margin-top:3px">
            ${safeEsc(u.email)} • Lớp: <strong>${safeEsc(clsName)}</strong> • Email: ${u.emailVerified ? '<span style="color:var(--success);font-weight:700">Đã xác minh</span>' : '<span style="color:#D97706;font-weight:700">Chưa xác minh</span>'}
          </div>
        </div>
        <button type="button" class="btn-primary btn-sm" onclick="openUserProfileModal('${safeEsc(u.uid)}')">
          ${typeof rmIcon === 'function' ? rmIcon('user', 14) : ''} Xem thẻ Hồ sơ
        </button>
      </div>

      <div class="rm-settings-action-grid">
        <button type="button" class="rm-settings-action-tile" onclick="openAccountSettings('avatar')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('user', 'blue', 22) : ''}
          <div><strong>Avatar, Biệt danh &amp; Tên</strong><span>Chỉnh sửa tên hiển thị, tiểu sử &amp; ảnh đại diện</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="openAccountSettings('banner')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('banner', 'indigo', 22) : ''}
          <div><strong>Ảnh Banner cá nhân</strong><span>${u.banner ? 'Đã cài Banner riêng' : 'Đặt ảnh bìa cho Thẻ hồ sơ &amp; Trang chủ'}</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="openAccountSettings('wallpaper')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('wallpaper', 'teal', 22) : ''}
          <div><strong>Wallpaper nền ứng dụng</strong><span>${u.wallpaper ? 'Đang bật hình nền riêng' : 'Chọn 8 mẫu hoặc tải ảnh nền riêng'}</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="openAccountSettings('themesong')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('music', 'coral', 22) : ''}
          <div><strong>Nhạc chủ đề hồ sơ</strong><span>${safeEsc(songLabel)}</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="openAccountSettings()">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('lock', 'amber', 22) : ''}
          <div><strong>Mật khẩu &amp; Bảo mật</strong><span>Đổi mật khẩu, xác minh Email &amp; đăng xuất thiết bị</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" style="border-color:#FECDD3" onclick="handleLogout()">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('warning', 'coral', 22) : ''}
          <div><strong style="color:var(--danger)">Đăng xuất tài khoản</strong><span>Thoát khỏi phiên đăng nhập hiện tại an toàn</span></div>
        </button>
      </div>
    </div>
  `;
}

function buildSystemToolsTabHtml() {
  const isApp = typeof isRunningAsApp === 'function' && isRunningAsApp();
  return `
    <div class="rm-settings-body-section">
      <div class="rm-settings-action-grid">
        <button type="button" class="rm-settings-action-tile" onclick="openOfflineConfigModal()">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('offline', 'indigo', 22) : ''}
          <div><strong>Chế độ Offline &amp; Đồng bộ</strong><span>Cấu hình lưu bảng điểm/lớp học dùng khi mất mạng</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="openQuickFixModal()">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('wrench', 'blue', 22) : ''}
          <div><strong>Sửa lỗi nhanh (Quick Fix)</strong><span>Kiểm tra máy chủ, đồng bộ lại dữ liệu &amp; Realtime</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="openRobertAiDrawer('web')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('robot', 'blue', 22) : ''}
          <div><strong>Hỏi Trợ lý AI Robert</strong><span>Hỏi cách sử dụng mọi tính năng trên RMClass V.1.6.1</span></div>
        </button>
        ${isApp ? '' : `
          <button type="button" class="rm-settings-action-tile hide-when-installed-app" onclick="openInstallGuideModal()">
            ${typeof rmIconBadge === 'function' ? rmIconBadge('laptop', 'amber', 22) : ''}
            <div><strong>Tải App PC &amp; Android (.apk)</strong><span>Cài đặt ứng dụng 1 chạm, không còn cache dính PWA</span></div>
          </button>
        `}
        <button type="button" class="rm-settings-action-tile" onclick="openTermsModal('all')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('file', 'green', 22) : ''}
          <div><strong>Chính sách &amp; Điều khoản</strong><span>Xem quy định riêng tư &amp; sử dụng dịch vụ V.1.6.1</span></div>
        </button>
        <button type="button" class="rm-settings-action-tile" onclick="resetAllUiPrefs()">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('refresh', 'amber', 22) : ''}
          <div><strong>Khôi phục cài đặt gốc UI</strong><span>Đặt lại màu xanh mặc định, sáng, bố cục chuẩn</span></div>
        </button>
      </div>
    </div>
  `;
}

function initSettingsPage(presetTab = null) {
  if (presetTab && ['account', 'potato', 'appearance', 'layout', 'system'].includes(presetTab)) {
    currentAppSettingsTab = presetTab;
  } else if (!['account', 'potato', 'appearance', 'layout', 'system'].includes(currentAppSettingsTab)) {
    currentAppSettingsTab = (typeof currentUser !== 'undefined' && currentUser) ? 'account' : 'potato';
  }
  renderSettingsPageContent();
}

function switchSettingsPageTab(tab) {
  currentAppSettingsTab = ['account', 'potato', 'appearance', 'layout', 'system'].includes(tab) ? tab : 'account';
  renderSettingsPageContent();
}

function renderSettingsPageContent() {
  const wrap = document.getElementById('settings-page-content');
  if (!wrap) return;

  const prefs = readUiPreferences();
  const metrics = getLiveMemoryMetrics();

  let panelHtml = '';
  if (currentAppSettingsTab === 'potato') panelHtml = buildPotatoTabHtml(prefs, metrics);
  else if (currentAppSettingsTab === 'appearance') panelHtml = buildAppearanceTabHtml(prefs);
  else if (currentAppSettingsTab === 'layout') panelHtml = buildLayoutTabHtml(prefs);
  else if (currentAppSettingsTab === 'system') panelHtml = buildSystemToolsTabHtml();
  else panelHtml = buildUserAccountTabHtml();

  const navItems = [
    { key: 'account', icon: 'user', label: 'Tài khoản & Hồ sơ', desc: 'Avatar, Banner, Wallpaper, Nhạc, Mật khẩu' },
    { key: 'potato', icon: 'potato', label: 'Potato Machine & RAM', desc: 'Tối ưu máy yếu, dọn DOM & cache' },
    { key: 'appearance', icon: 'palette', label: 'Màu sắc & Nền tối', desc: 'Dark Mode & 8+ bảng màu giao diện' },
    { key: 'layout', icon: 'layout', label: 'Bố cục & Cỡ chữ', desc: 'Mật độ thẻ, độ rộng, bo góc, cỡ chữ' },
    { key: 'system', icon: 'wrench', label: 'Hệ thống & Offline', desc: 'Lưu Offline, Quick Fix, Điều khoản' }
  ];

  wrap.innerHTML = `
    <div class="settings-page-shell">
      <aside class="settings-sidebar">
        ${navItems.map(item => `
          <button type="button" class="settings-nav-item ${currentAppSettingsTab === item.key ? 'active' : ''}" onclick="switchSettingsPageTab('${item.key}')">
            <span class="settings-nav-ico">${typeof rmIcon === 'function' ? rmIcon(item.icon, 19) : ''}</span>
            <span class="settings-nav-txt">
              <strong>${item.label}</strong>
              <small>${item.desc}</small>
            </span>
          </button>
        `).join('')}
      </aside>
      <div class="settings-main-card">
        ${panelHtml}
      </div>
    </div>
  `;
}

function cleanupSettingsModule(clearDom = true) {
  if (clearDom) {
    const wrap = document.getElementById('settings-page-content');
    if (wrap) wrap.innerHTML = '';
  }
}

function openAppSettingsModal(tab = 'potato') {
  currentModalSettingsTab = ['potato', 'appearance', 'layout', 'account'].includes(tab) ? tab : 'potato';
  renderAppSettingsModalContent();
}

function switchAppSettingsTab(tab) {
  currentModalSettingsTab = ['potato', 'appearance', 'layout', 'account'].includes(tab) ? tab : 'potato';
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
  refreshSettingsViews();
}

function togglePotatoOpt(key, checked) {
  const allowed = ['disableAnimations', 'disableShadowsBlur', 'disableWallpapers', 'deferForumImages', 'aggressiveDomCleanup'];
  if (!allowed.includes(key)) return;
  saveUiPreferences({ [key]: Boolean(checked) });
  refreshSettingsViews();
}

function setThemeDarkMode(enabled) {
  saveUiPreferences({ darkMode: Boolean(enabled) });
  refreshSettingsViews();
}

function setThemeAccentPreset(presetKey) {
  if (!RM_THEME_PALETTES[presetKey]) return;
  saveUiPreferences({
    themeColor: presetKey,
    customColor: RM_THEME_PALETTES[presetKey].primary
  });
  refreshSettingsViews();
}

function setThemeCustomColor(hex) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(String(hex || ''))) return;
  saveUiPreferences({
    themeColor: 'custom',
    customColor: hex
  });
  refreshSettingsViews();
}

function setLayoutPref(key, value) {
  const allowed = ['layoutDensity', 'layoutWidth', 'layoutRadius', 'fontScale', 'compactHero'];
  if (!allowed.includes(key)) return;
  saveUiPreferences({ [key]: key === 'compactHero' ? Boolean(value) : value });
  refreshSettingsViews();
}

function resetAllUiPrefs() {
  saveUiPreferences({ ...DEFAULT_RM_UI_PREFS });
  if (typeof showToast === 'function') {
    showToast('Đã khôi phục toàn bộ Cài đặt & Giao diện mặc định!', 'info');
  }
  refreshSettingsViews();
}

function renderAppSettingsModalContent() {
  if (typeof openModal !== 'function') return;
  const prefs = readUiPreferences();
  const metrics = getLiveMemoryMetrics();

  let tabBody = '';
  if (currentModalSettingsTab === 'appearance') tabBody = buildAppearanceTabHtml(prefs);
  else if (currentModalSettingsTab === 'layout') tabBody = buildLayoutTabHtml(prefs);
  else if (currentModalSettingsTab === 'account') tabBody = buildUserAccountTabHtml();
  else tabBody = buildPotatoTabHtml(prefs, metrics);

  openModal(`
    <div id="rm-settings-modal-root">
      <div class="modal-title">${typeof rmIcon === 'function' ? rmIcon('sliders', 20) : ''} Cài Đặt Người Dùng &amp; Tối Ưu RAM (V.1.6.1)</div>
      <div class="admin-tabs" style="margin-bottom:14px">
        <button type="button" class="admin-tab ${currentModalSettingsTab === 'potato' ? 'active' : ''}" onclick="switchAppSettingsTab('potato')">
          ${typeof rmIcon === 'function' ? rmIcon('potato', 14) : ''} Potato &amp; RAM
        </button>
        <button type="button" class="admin-tab ${currentModalSettingsTab === 'appearance' ? 'active' : ''}" onclick="switchAppSettingsTab('appearance')">
          ${typeof rmIcon === 'function' ? rmIcon('palette', 14) : ''} Màu sắc &amp; Tối
        </button>
        <button type="button" class="admin-tab ${currentModalSettingsTab === 'layout' ? 'active' : ''}" onclick="switchAppSettingsTab('layout')">
          ${typeof rmIcon === 'function' ? rmIcon('layout', 14) : ''} Bố cục
        </button>
        <button type="button" class="admin-tab ${currentModalSettingsTab === 'account' ? 'active' : ''}" onclick="switchAppSettingsTab('account')">
          ${typeof rmIcon === 'function' ? rmIcon('user', 14) : ''} Tài khoản
        </button>
      </div>

      <div class="rm-settings-panel">${tabBody}</div>

      <div class="form-actions" style="margin-top:16px;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <button type="button" class="btn-secondary btn-sm" onclick="resetAllUiPrefs()"><i class="fas fa-undo"></i> Khôi phục mặc định</button>
        <div style="display:flex;gap:8px">
          ${typeof navigateTo === 'function' ? `<button type="button" class="btn-secondary btn-sm" onclick="closeModal(); navigateTo('settings')">Mở trang Cài đặt đầy đủ</button>` : ''}
          <button type="button" class="btn-primary" onclick="closeModal()">Hoàn tất</button>
        </div>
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
