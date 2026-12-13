// appSettings.js — Mục Cài đặt Người dùng (Settings Page & Modal): Hồ sơ, Potato Machine, Giao diện, Bố cục & Hệ thống (V.1.6.2)

const RM_UI_PREFS_KEY = 'rm_ui_prefs_v1';

const DEFAULT_CUSTOM_HOME_BLOCKS = [
  { id: 'info', colSpan: 1, rowSpan: 1, visible: true },
  { id: 'showcase', colSpan: 1, rowSpan: 2, visible: true },
  { id: 'hubs', colSpan: 1, rowSpan: 1, visible: true },
  { id: 'trio', colSpan: 1, rowSpan: 1, visible: true },
  { id: 'classes', colSpan: 2, rowSpan: 1, visible: true }
];

const RM_HOME_BLOCKS_META = {
  info:     { label: 'Thống kê & Lời chúc', desc: 'Câu nói hay, Thông báo phiên bản & 4 ô thống kê nhanh', icon: 'grades' },
  showcase: { label: 'Khung Media Lớn (Bài Giảng / Nhạc)', desc: 'Phát trực tiếp Video Bài Giảng hoặc Phòng Nhạc ngay Trang chủ', icon: 'videos' },
  hubs:     { label: '4 Mục Học Tập Chính', desc: 'Học tập, Lớp học, Cộng đồng & Giải trí', icon: 'hubStudy' },
  trio:     { label: '3 Ô Tiện Ích + Bảng Xếp Hạng', desc: 'Minigame, Trợ lý AI Robert, Cài đặt & Vinh danh tuần', icon: 'games' },
  classes:  { label: 'Danh Sách Lớp Học', desc: 'Thẻ truy cập nhanh các lớp đang tham gia', icon: 'school' }
};

function normalizeCustomHomeBlocks(blocksInput) {
  const validIds = ['info', 'showcase', 'hubs', 'trio', 'classes'];
  const list = Array.isArray(blocksInput) ? blocksInput : [];
  const seen = new Set();
  const clean = [];
  list.forEach(item => {
    if (!item || !validIds.includes(item.id) || seen.has(item.id)) return;
    seen.add(item.id);
    const col = [1, 2, 3].includes(Number(item.colSpan)) ? Number(item.colSpan) : 1;
    const row = Number(item.rowSpan) === 2 ? 2 : 1;
    clean.push({ id: item.id, colSpan: col, rowSpan: row, visible: item.visible !== false });
  });
  DEFAULT_CUSTOM_HOME_BLOCKS.forEach(def => {
    if (!seen.has(def.id)) {
      seen.add(def.id);
      clean.push({ ...def });
    }
  });
  return clean;
}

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
  layoutDensity: 'standard',   // 'comfortable' | 'standard' | 'compact'
  layoutWidth: 'standard',     // 'standard' | 'wide' | 'full'
  layoutRadius: 'standard',    // 'rounded' | 'standard' | 'sharp'
  fontScale: '100',            // '92' | '100' | '108'
  compactHero: false,
  homeGridCols: 'auto',        // 'auto' | '2col' | '3col' | 'list'
  cardStyle: 'tinted',         // 'tinted' | 'flat' | 'bordered'
  settingsLayout: 'sidebar',   // 'sidebar' | 'top-tabs'
  navStyle: 'standard',        // 'standard' | 'compact-nav' | 'floating-pill'
  hideFloatingAi: false,
  homeDashboardMode: 'classic', // 'classic' | 'bento' | 'media-split' | 'cinema' | 'focus-left' | 'three-col-board' | 'zen' | 'custom'
  showcaseMediaType: 'auto',    // 'auto' | 'lectures' | 'music' | 'hidden'
  customGridCols: '2-asym',     // '1' | '2-even' | '2-asym' | '3'
  customHomeBlocks: DEFAULT_CUSTOM_HOME_BLOCKS.map(b => ({ ...b }))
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
          return {
            ...DEFAULT_RM_UI_PREFS,
            ...parsed,
            customHomeBlocks: normalizeCustomHomeBlocks(parsed.customHomeBlocks)
          };
        }
      }
    }
  } catch {}
  return {
    ...DEFAULT_RM_UI_PREFS,
    customHomeBlocks: DEFAULT_CUSTOM_HOME_BLOCKS.map(b => ({ ...b }))
  };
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

  body.classList.toggle('home-grid-2col', prefs.homeGridCols === '2col');
  body.classList.toggle('home-grid-3col', prefs.homeGridCols === '3col');
  body.classList.toggle('home-grid-list', prefs.homeGridCols === 'list');

  body.classList.toggle('card-style-flat', prefs.cardStyle === 'flat');
  body.classList.toggle('card-style-bordered', prefs.cardStyle === 'bordered');

  body.classList.toggle('settings-top-tabs', prefs.settingsLayout === 'top-tabs');
  body.classList.toggle('nav-compact', prefs.navStyle === 'compact-nav');
  body.classList.toggle('nav-floating', prefs.navStyle === 'floating-pill');
  body.classList.toggle('hide-floating-ai', Boolean(prefs.hideFloatingAi));

  const dashMode = prefs.homeDashboardMode || 'classic';
  body.classList.toggle('home-layout-bento', dashMode === 'bento');
  body.classList.toggle('home-layout-media-split', dashMode === 'media-split');
  body.classList.toggle('home-layout-cinema', dashMode === 'cinema');
  body.classList.toggle('home-layout-focus-left', dashMode === 'focus-left');
  body.classList.toggle('home-layout-three-col', dashMode === 'three-col-board');
  body.classList.toggle('home-layout-zen', dashMode === 'zen');
  body.classList.toggle('home-layout-custom', dashMode === 'custom');

  if (typeof applyCustomHomeWorkspaceLayout === 'function') {
    applyCustomHomeWorkspaceLayout(prefs);
  }
  if (typeof renderHomeMediaShowcase === 'function' && document.getElementById('page-home')?.classList.contains('active')) {
    renderHomeMediaShowcase();
    if (typeof renderHomeBentoTrio === 'function') renderHomeBentoTrio();
  }

  if (root && root.classList) {
    root.classList.toggle('dark-mode', Boolean(prefs.darkMode));
  }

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
      const accentInk = prefs.darkMode ? adjustHexColor(base, 0.56) : dark;
      root.style.setProperty('--primary', base);
      root.style.setProperty('--primary-dark', dark);
      root.style.setProperty('--primary-light', light);
      root.style.setProperty('--accent-text', accentInk);
      root.style.setProperty('--bg-nav', `linear-gradient(125deg, ${dark} 0%, ${base} 60%, ${light} 100%)`);
      root.style.setProperty('--hero-gradient', `linear-gradient(135deg, ${dark} 0%, ${base} 62%, ${light} 100%)`);
    } else if (prefs.themeColor && prefs.themeColor !== 'blue' && RM_THEME_PALETTES[prefs.themeColor]) {
      const p = RM_THEME_PALETTES[prefs.themeColor];
      const accentInk = prefs.darkMode ? adjustHexColor(p.primaryLight || p.primary, 0.52) : p.primaryDark;
      root.style.setProperty('--primary', p.primary);
      root.style.setProperty('--primary-dark', p.primaryDark);
      root.style.setProperty('--primary-light', p.primaryLight);
      root.style.setProperty('--accent-text', accentInk);
      root.style.setProperty('--bg-nav', p.navGrad);
      root.style.setProperty('--hero-gradient', p.heroGrad);
    } else {
      root.style.removeProperty('--primary');
      root.style.removeProperty('--primary-dark');
      root.style.removeProperty('--primary-light');
      root.style.removeProperty('--accent-text');
      root.style.removeProperty('--bg-nav');
      root.style.removeProperty('--hero-gradient');
    }
  }

  if (typeof applyPersonalWallpaper === 'function' && typeof currentUser !== 'undefined') {
    if (typeof window !== 'undefined' && window.__rmRevertWallpaperOnModalClose && typeof selectedSettingsWallpaper !== 'undefined') {
      applyPersonalWallpaper({
        ...(currentUser || {}),
        wallpaper: selectedSettingsWallpaper,
        wallpaperDim: typeof selectedSettingsWallpaperDim === 'number' ? selectedSettingsWallpaperDim : currentUser?.wallpaperDim
      });
    } else {
      applyPersonalWallpaper(currentUser);
    }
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

function renderLayoutWireframeSvg(mode) {
  const stroke = 'currentColor';
  if (mode === 'bento') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="4" y="4" width="172" height="12" rx="3" fill="currentColor" opacity="0.22" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="21" width="76" height="24" rx="3" fill="currentColor" opacity="0.1" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="86" y="21" width="90" height="42" rx="4" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="1.6"/>
      <polygon points="126,34 140,42 126,50" fill="var(--primary)"/>
      <rect x="4" y="50" width="76" height="42" rx="3" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="86" y="68" width="27" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="117.5" y="68" width="27" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="149" y="68" width="27" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    </svg>`;
  }
  if (mode === 'media-split') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="4" y="4" width="172" height="12" rx="3" fill="currentColor" opacity="0.2" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="21" width="102" height="46" rx="4" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="1.6"/>
      <polygon points="50,36 64,44 50,52" fill="var(--primary)"/>
      <rect x="112" y="21" width="64" height="21" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="112" y="46" width="64" height="21" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="72" width="54" height="20" rx="3" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="63" y="72" width="54" height="20" rx="3" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="122" y="72" width="54" height="20" rx="3" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2"/>
    </svg>`;
  }
  if (mode === 'cinema') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="4" y="4" width="172" height="10" rx="3" fill="currentColor" opacity="0.2" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="18" width="172" height="44" rx="4" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="1.6"/>
      <polygon points="84,32 100,40 84,48" fill="var(--primary)"/>
      <rect x="4" y="67" width="40" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="48" y="67" width="40" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="92" y="67" width="40" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="136" y="67" width="40" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    </svg>`;
  }
  if (mode === 'focus-left') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="4" y="4" width="172" height="10" rx="3" fill="currentColor" opacity="0.2" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="18" width="48" height="48" rx="3" fill="currentColor" opacity="0.15" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="70" width="48" height="22" rx="3" fill="currentColor" opacity="0.1" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="57" y="18" width="119" height="42" rx="4" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="1.6"/>
      <polygon points="110,31 124,39 110,47" fill="var(--primary)"/>
      <rect x="57" y="65" width="57" height="27" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="119" y="65" width="57" height="27" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    </svg>`;
  }
  if (mode === 'three-col-board') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="4" y="4" width="172" height="10" rx="3" fill="currentColor" opacity="0.2" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="4" y="18" width="52" height="74" rx="3" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="61" y="18" width="58" height="45" rx="4" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="1.6"/>
      <polygon points="85,33 98,40 85,47" fill="var(--primary)"/>
      <rect x="61" y="68" width="58" height="24" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="124" y="18" width="52" height="74" rx="3" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2"/>
    </svg>`;
  }
  if (mode === 'zen') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="30" y="6" width="120" height="12" rx="3" fill="currentColor" opacity="0.22" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="30" y="23" width="57" height="26" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="93" y="23" width="57" height="26" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
      <rect x="30" y="54" width="120" height="36" rx="4" fill="currentColor" opacity="0.09" stroke="${stroke}" stroke-width="1.2"/>
    </svg>`;
  }
  if (mode === 'custom') {
    return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
      <rect x="4" y="4" width="84" height="26" rx="4" fill="var(--primary)" fill-opacity="0.16" stroke="var(--primary)" stroke-width="1.4" stroke-dasharray="4 2"/>
      <rect x="92" y="4" width="84" height="44" rx="4" fill="var(--primary)" fill-opacity="0.25" stroke="var(--primary)" stroke-width="1.6"/>
      <rect x="4" y="34" width="84" height="26" rx="4" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="4 2"/>
      <rect x="92" y="52" width="84" height="40" rx="4" fill="currentColor" opacity="0.12" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="4 2"/>
      <rect x="4" y="64" width="84" height="28" rx="4" fill="currentColor" opacity="0.1" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="4 2"/>
      <circle cx="134" cy="26" r="6" fill="var(--primary)"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 180 96" class="rm-wireframe-svg" aria-hidden="true">
    <rect x="4" y="4" width="172" height="15" rx="3" fill="currentColor" opacity="0.2" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="4" y="24" width="40" height="28" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="48" y="24" width="40" height="28" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="92" y="24" width="40" height="28" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="136" y="24" width="40" height="28" rx="3" fill="currentColor" opacity="0.14" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="4" y="57" width="84" height="34" rx="3" fill="currentColor" opacity="0.1" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="92" y="57" width="84" height="34" rx="3" fill="currentColor" opacity="0.1" stroke="${stroke}" stroke-width="1.2"/>
  </svg>`;
}

function renderCustomLayoutBuilderHtml(prefs) {
  const blocks = normalizeCustomHomeBlocks(prefs.customHomeBlocks);
  const gridMode = prefs.customGridCols || '2-asym';
  const maxCols = gridMode === '1' ? 1 : gridMode === '3' ? 3 : 2;
  const isCustomActive = prefs.homeDashboardMode === 'custom';
  const visibleBlocks = blocks.filter(b => b.visible !== false);

  const previewCellsHtml = visibleBlocks.length
    ? visibleBlocks.map((b, idx) => {
        const meta = RM_HOME_BLOCKS_META[b.id] || { label: b.id, icon: 'layout' };
        const spanCol = Math.max(1, Math.min(Number(b.colSpan) || 1, maxCols));
        const spanRow = Number(b.rowSpan) === 2 ? 2 : 1;
        const isMedia = b.id === 'showcase';
        return `
          <div class="rm-custom-preview-cell ${isMedia ? 'is-showcase' : ''}"
               style="grid-column:span ${spanCol};grid-row:span ${spanRow}"
               title="Nhấn hoặc kéo bên dưới để chỉnh khối ${safeEsc(meta.label)}">
            <div class="rm-preview-cell-head">
              <span class="rm-preview-idx">#${idx + 1}</span>
              ${typeof rmIcon === 'function' ? rmIcon(meta.icon, 14) : ''}
              <strong>${safeEsc(meta.label)}</strong>
            </div>
            <div class="rm-preview-cell-meta">${spanCol} cột${spanRow === 2 ? ' • Cao x2' : ''}</div>
          </div>
        `;
      }).join('')
    : '<div class="text-muted" style="grid-column:1/-1;padding:18px;text-align:center">Tất cả khối đang ẩn — hãy bật lại ít nhất 1 khối bên dưới!</div>';

  const blockRowsHtml = blocks.map((b, idx) => {
    const meta = RM_HOME_BLOCKS_META[b.id] || { label: b.id, desc: '', icon: 'layout' };
    const colVal = Number(b.colSpan) || 1;
    const colLabel = colVal >= 3 ? 'Rộng 3 ô' : colVal === 2 ? 'Rộng 2 ô' : '1 ô chuẩn';
    const isTall = Number(b.rowSpan) === 2;
    const isVis = b.visible !== false;
    return `
      <div class="rm-custom-block-row ${isVis ? '' : 'is-hidden-blk'}"
           draggable="true"
           ondragstart="onCustomBlockDragStart(event, ${idx})"
           ondragover="onCustomBlockDragOver(event)"
           ondragenter="this.classList.add('drag-over')"
           ondragleave="this.classList.remove('drag-over')"
           ondrop="onCustomBlockDrop(event, ${idx})"
           ondragend="onCustomBlockDragEnd()">
        <div class="rm-blk-drag-main">
          <span class="rm-blk-handle" title="Kéo thả để đổi vị trí">⋮⋮</span>
          <span class="rm-blk-order">${idx + 1}</span>
          <span class="rm-blk-ico">${typeof rmIcon === 'function' ? rmIcon(meta.icon, 17) : ''}</span>
          <div class="rm-blk-info">
            <strong>${safeEsc(meta.label)}</strong>
            <small>${safeEsc(meta.desc)}</small>
          </div>
        </div>
        <div class="rm-blk-controls">
          <button type="button" class="rm-blk-btn" title="Đưa lên trên" onclick="moveCustomHomeBlock(${idx}, -1)" ${idx === 0 ? 'disabled' : ''}>▲</button>
          <button type="button" class="rm-blk-btn" title="Đưa xuống dưới" onclick="moveCustomHomeBlock(${idx}, 1)" ${idx === blocks.length - 1 ? 'disabled' : ''}>▼</button>
          <button type="button" class="rm-blk-btn wide" title="Bấm để đổi độ rộng cột" onclick="cycleCustomBlockColSpan(${idx})">${colLabel}</button>
          <button type="button" class="rm-blk-btn ${isTall ? 'active' : ''}" title="Phóng cao gấp đôi cho Media/Danh sách" onclick="toggleCustomBlockRowSpan(${idx})">${isTall ? 'Cao x2' : 'Cao x1'}</button>
          <button type="button" class="rm-blk-btn ${isVis ? 'on' : 'off'}" title="Ẩn hoặc hiện khối này" onclick="toggleCustomBlockVisible(${idx})">${isVis ? 'Đang hiện' : 'Đang ẩn'}</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div id="rm-custom-layout-builder" class="rm-custom-builder-card ${isCustomActive ? 'is-active' : ''}" style="margin-bottom:18px">
      <div class="rm-custom-builder-head">
        <div>
          <div style="font-weight:800;font-size:14.5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            ${typeof rmIcon === 'function' ? rmIcon('sliders', 17) : ''}
            <span>Tự Điều Chỉnh Bố Cục Trang Chủ (Kéo Thả &amp; Đổi Kích Thước)</span>
            <span class="badge ${isCustomActive ? 'badge-success' : 'badge-primary'}">${isCustomActive ? 'Đang áp dụng' : 'Tùy biến tự do'}</span>
          </div>
          <p class="text-muted" style="font-size:12px;margin:4px 0 0">
            Kéo thả trực tiếp hoặc dùng nút <strong>▲ / ▼</strong> để sắp thứ tự, đổi số cột, phóng cao x2 cho Khung Video/Nhạc hoặc ẩn bớt khối ít dùng.
          </p>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn-secondary btn-sm" onclick="activateCustomHomeLayout()">
            ${typeof rmIcon === 'function' ? rmIcon('sparkles', 14) : ''} Áp dụng Tùy Chỉnh
          </button>
          ${typeof currentUser !== 'undefined' && currentUser ? `
            <button type="button" class="btn-primary btn-sm" onclick="applyCustomAndGoHome()">
              ${typeof rmIcon === 'function' ? rmIcon('home', 14) : ''} Xem Trang Chủ
            </button>
          ` : ''}
        </div>
      </div>

      <div style="margin:12px 0 6px;font-weight:700;font-size:12.5px">1. Chia số cột cho Lưới Trang Chủ Tự Thiết Kế:</div>
      <div class="rm-seg-row" style="grid-template-columns:repeat(4,1fr);margin-bottom:12px">
        <button type="button" class="rm-seg-btn ${gridMode === '1' ? 'active' : ''}" onclick="setCustomGridCols('1')">1 Cột Dọc</button>
        <button type="button" class="rm-seg-btn ${gridMode === '2-even' ? 'active' : ''}" onclick="setCustomGridCols('2-even')">2 Cột Đều (50/50)</button>
        <button type="button" class="rm-seg-btn ${gridMode === '2-asym' ? 'active' : ''}" onclick="setCustomGridCols('2-asym')">2 Cột Lệch (45/55)</button>
        <button type="button" class="rm-seg-btn ${gridMode === '3' ? 'active' : ''}" onclick="setCustomGridCols('3')">3 Cột Đa Năng</button>
      </div>

      <div style="margin:8px 0 6px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span style="font-weight:700;font-size:12.5px">2. Xem trước Bố Cục Trực Tiếp:</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="text-muted" style="font-size:11.5px">Nạp mẫu khởi đầu:</span>
          <button type="button" class="rm-blk-btn" onclick="loadCustomBlocksFromPreset('bento')">Bento</button>
          <button type="button" class="rm-blk-btn" onclick="loadCustomBlocksFromPreset('media-split')">Media Trái</button>
          <button type="button" class="rm-blk-btn" onclick="loadCustomBlocksFromPreset('cinema')">Rạp Chiếu</button>
          <button type="button" class="rm-blk-btn" onclick="loadCustomBlocksFromPreset('three-col-board')">3 Cột</button>
        </div>
      </div>

      <div class="rm-custom-preview-grid cols-${gridMode}" style="margin-bottom:12px">
        ${previewCellsHtml}
      </div>

      <div style="font-weight:700;font-size:12.5px;margin-bottom:6px">3. Kéo thả &amp; Tùy chỉnh từng Khối Trang Chủ:</div>
      <div class="rm-custom-block-list">
        ${blockRowsHtml}
      </div>
    </div>
  `;
}

function buildLayoutTabHtml(prefs) {
  const dashMode = prefs.homeDashboardMode || 'classic';
  const mediaType = prefs.showcaseMediaType || 'auto';
  return `
    <div class="rm-settings-body-section">
      <div style="font-weight:800;font-size:14px;margin-bottom:4px">✨ Gợi Ý Bố Cục Trang Chủ &amp; Khung Media Lớn (Nhấn chọn theo hình)</div>
      <p class="text-muted" style="font-size:12px;margin-bottom:10px">
        8 kiểu bố cục trực quan từ tối giản đến đa nhiệm — các khung màu xanh hỗ trợ phát trực tiếp <strong>Video Bài Giảng</strong> hoặc <strong>Phòng Nhạc Học Đường</strong> ngay tại Trang chủ!
      </p>

      <div class="rm-wireframe-grid" style="margin-bottom:16px">
        <button type="button" class="rm-wireframe-card ${dashMode === 'bento' ? 'active' : ''}" onclick="applyLayoutPreset('bento')">
          ${renderLayoutWireframeSvg('bento')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('sparkles', 15) : ''} Bento Học Đường</div>
          <div class="rm-tier-desc">Thanh trên ngang + Ô lớn Phải-Trên (Bài giảng/Nhạc) + Ô lớn Trái-Dưới + 3 ô vuông Phải-Dưới.</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'media-split' ? 'active' : ''}" onclick="applyLayoutPreset('media-split')">
          ${renderLayoutWireframeSvg('media-split')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('videos', 15) : ''} Sân Khấu Đôi (Media Trái)</div>
          <div class="rm-tier-desc">Khung Bài giảng/Nhạc cỡ lớn bên trái, các mục lớp học bên phải &amp; dãy 3 ô nhanh dưới.</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'cinema' ? 'active' : ''}" onclick="applyLayoutPreset('cinema')">
          ${renderLayoutWireframeSvg('cinema')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('music', 15) : ''} Rạp Chiếu / Phòng Nhạc</div>
          <div class="rm-tier-desc">Khung Media TO trải ngang toàn chiều rộng trên đầu trang, 4 mục học tập xếp đều bên dưới.</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'focus-left' ? 'active' : ''}" onclick="applyLayoutPreset('focus-left')">
          ${renderLayoutWireframeSvg('focus-left')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('layout', 15) : ''} Cột Trái Tập Trung</div>
          <div class="rm-tier-desc">Cột menu &amp; lớp học gọn bên trái như thanh điều hướng, Sân khấu Media + Tiện ích mở rộng bên phải.</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'three-col-board' ? 'active' : ''}" onclick="applyLayoutPreset('three-col-board')">
          ${renderLayoutWireframeSvg('three-col-board')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('grades', 15) : ''} Bảng Điều Khiển 3 Cột</div>
          <div class="rm-tier-desc">Chia 3 cột cân đối trên màn hình lớn: Học tập (Trái) — Video/Nhạc &amp; Tiện ích (Giữa) — Lớp học (Phải).</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'zen' ? 'active' : ''}" onclick="applyLayoutPreset('zen')">
          ${renderLayoutWireframeSvg('zen')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('book', 15) : ''} Tối Giản Học Bài (Zen)</div>
          <div class="rm-tier-desc">Loại bỏ thanh trang trí rườm rà, tập trung thẳng vào Bảng điểm, Lớp học &amp; chữ to rõ nét.</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'classic' ? 'active' : ''}" onclick="applyLayoutPreset('default')">
          ${renderLayoutWireframeSvg('classic')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('home', 15) : ''} Cổ Điển Truyền Thống</div>
          <div class="rm-tier-desc">4 thẻ Mục chính hàng ngang truyền thống, thống kê và danh sách lớp rõ ràng.</div>
        </button>

        <button type="button" class="rm-wireframe-card ${dashMode === 'custom' ? 'active' : ''}" onclick="applyLayoutPreset('custom')">
          ${renderLayoutWireframeSvg('custom')}
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('sliders', 15) : ''} Tự Thiết Kế Của Bạn</div>
          <div class="rm-tier-desc">Tự kéo thả thứ tự từng khối, chỉnh kích thước cột/hàng và ẩn hiện theo ý muốn ở khung dưới!</div>
        </button>
      </div>

      ${renderCustomLayoutBuilderHtml(prefs)}

      <div class="rm-media-slot-box" style="margin-bottom:16px">
        <div style="font-weight:700;font-size:13.5px;margin-bottom:6px">${typeof rmIcon === 'function' ? rmIcon('videos', 16) : ''} Nội dung hiển thị trong Khung TO (Bố cục Media Lớn):</div>
        <div class="rm-seg-row" style="grid-template-columns:repeat(5,1fr)">
          <button type="button" class="rm-seg-btn ${mediaType === 'auto' ? 'active' : ''}" onclick="setLayoutPref('showcaseMediaType', 'auto')">Tự động</button>
          <button type="button" class="rm-seg-btn ${mediaType === 'lectures' ? 'active' : ''}" onclick="setLayoutPref('showcaseMediaType', 'lectures')">📺 Bài Giảng</button>
          <button type="button" class="rm-seg-btn ${mediaType === 'music' ? 'active' : ''}" onclick="setLayoutPref('showcaseMediaType', 'music')">🎵 Nhạc</button>
          <button type="button" class="rm-seg-btn ${mediaType === 'youtube' ? 'active' : ''}" onclick="setLayoutPref('showcaseMediaType', 'youtube')">▶️ YouTube</button>
          <button type="button" class="rm-seg-btn ${mediaType === 'hidden' ? 'active' : ''}" onclick="setLayoutPref('showcaseMediaType', 'hidden')">Ẩn</button>
        </div>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px">Gợi Ý Kết Hợp Nhanh Khác (Style &amp; Tỉ lệ):</div>
      <div class="rm-tier-grid" style="margin-bottom:16px">
        <button type="button" class="rm-tier-card ${prefs.cardStyle === 'flat' && prefs.layoutWidth === 'wide' ? 'active' : ''}" onclick="applyLayoutPreset('reading')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('book', 16) : ''} Tập Trung Đọc Sạch</div>
          <div class="rm-tier-desc">Khung rộng 1440px, thẻ phẳng, 2 cột lớn, chữ 108%.</div>
        </button>
        <button type="button" class="rm-tier-card ${prefs.layoutDensity === 'compact' && prefs.settingsLayout === 'top-tabs' ? 'active' : ''}" onclick="applyLayoutPreset('compact-laptop')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('laptop', 16) : ''} Gọn Màn Hình Nhỏ</div>
          <div class="rm-tier-desc">Mật độ thu gọn, tab ngang, ẩn nút nổi AI dưới góc.</div>
        </button>
        <button type="button" class="rm-tier-card ${prefs.navStyle === 'floating-pill' && prefs.cardStyle === 'bordered' ? 'active' : ''}" onclick="applyLayoutPreset('modern-float')">
          <div class="rm-tier-title">${typeof rmIcon === 'function' ? rmIcon('sparkles', 16) : ''} Hiện Đại Nổi Khối</div>
          <div class="rm-tier-desc">Navbar nổi bo tròn, viền thẻ sắc nét, lưới 3 cột.</div>
        </button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px">Bố cục Thanh Điều Hướng (Navbar):</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.navStyle === 'standard' ? 'active' : ''}" onclick="setLayoutPref('navStyle', 'standard')">Chuẩn đầy đủ</button>
        <button type="button" class="rm-seg-btn ${prefs.navStyle === 'compact-nav' ? 'active' : ''}" onclick="setLayoutPref('navStyle', 'compact-nav')">Thu gọn nút phải</button>
        <button type="button" class="rm-seg-btn ${prefs.navStyle === 'floating-pill' ? 'active' : ''}" onclick="setLayoutPref('navStyle', 'floating-pill')">Thanh nổi bo tròn</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Bố cục Mục Cài Đặt:</div>
      <div class="rm-seg-row" style="grid-template-columns:repeat(2,1fr)">
        <button type="button" class="rm-seg-btn ${prefs.settingsLayout === 'sidebar' ? 'active' : ''}" onclick="setLayoutPref('settingsLayout', 'sidebar')">Thanh bên trái (Sidebar)</button>
        <button type="button" class="rm-seg-btn ${prefs.settingsLayout === 'top-tabs' ? 'active' : ''}" onclick="setLayoutPref('settingsLayout', 'top-tabs')">Tab ngang phía trên</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Chia cột Lưới Trang chủ (4 Mục Chính):</div>
      <div class="rm-seg-row" style="grid-template-columns:repeat(4,1fr)">
        <button type="button" class="rm-seg-btn ${prefs.homeGridCols === 'auto' ? 'active' : ''}" onclick="setLayoutPref('homeGridCols', 'auto')">Tự động</button>
        <button type="button" class="rm-seg-btn ${prefs.homeGridCols === '2col' ? 'active' : ''}" onclick="setLayoutPref('homeGridCols', '2col')">2 Cột</button>
        <button type="button" class="rm-seg-btn ${prefs.homeGridCols === '3col' ? 'active' : ''}" onclick="setLayoutPref('homeGridCols', '3col')">3 Cột</button>
        <button type="button" class="rm-seg-btn ${prefs.homeGridCols === 'list' ? 'active' : ''}" onclick="setLayoutPref('homeGridCols', 'list')">Danh sách</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Phong cách Thẻ Card:</div>
      <div class="rm-seg-row">
        <button type="button" class="rm-seg-btn ${prefs.cardStyle === 'tinted' ? 'active' : ''}" onclick="setLayoutPref('cardStyle', 'tinted')">Pha sắc dịu mắt</button>
        <button type="button" class="rm-seg-btn ${prefs.cardStyle === 'flat' ? 'active' : ''}" onclick="setLayoutPref('cardStyle', 'flat')">Phẳng tối giản</button>
        <button type="button" class="rm-seg-btn ${prefs.cardStyle === 'bordered' ? 'active' : ''}" onclick="setLayoutPref('cardStyle', 'bordered')">Viền sắc nét</button>
      </div>

      <div style="font-weight:700;font-size:13.5px;margin:14px 0 8px">Mật độ khoảng cách (Layout Density):</div>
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

      <div class="rm-opt-list" style="margin-top:14px">
        <label class="rm-opt-row">
          <span><strong>Thu gọn Banner chào mừng Trang chủ</strong><small>Tiết kiệm diện tích cuộn trang cho màn hình nhỏ</small></span>
          <input type="checkbox" ${prefs.compactHero ? 'checked' : ''} onchange="setLayoutPref('compactHero', this.checked)"/>
        </label>
        <label class="rm-opt-row">
          <span><strong>Ẩn nút nổi Robert AI ở góc dưới trái</strong><small>Giữ chân trang thoáng sạch (vẫn mở được Robert AI trên thanh điều hướng)</small></span>
          <input type="checkbox" ${prefs.hideFloatingAi ? 'checked' : ''} onchange="setLayoutPref('hideFloatingAi', this.checked)"/>
        </label>
      </div>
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
          <div><strong>Hỏi Trợ lý AI Robert</strong><span>Hỏi cách sử dụng mọi tính năng trên RMClass V.1.6.2</span></div>
        </button>
        ${isApp ? '' : `
          <button type="button" class="rm-settings-action-tile hide-when-installed-app" onclick="openInstallGuideModal()">
            ${typeof rmIconBadge === 'function' ? rmIconBadge('laptop', 'amber', 22) : ''}
            <div><strong>Tải App PC &amp; Android (.apk)</strong><span>Cài đặt ứng dụng 1 chạm, không còn cache dính PWA</span></div>
          </button>
        `}
        <button type="button" class="rm-settings-action-tile" onclick="openTermsModal('all')">
          ${typeof rmIconBadge === 'function' ? rmIconBadge('file', 'green', 22) : ''}
          <div><strong>Chính sách &amp; Điều khoản</strong><span>Xem quy định riêng tư &amp; sử dụng dịch vụ V.1.6.2</span></div>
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
  const allowed = [
    'layoutDensity', 'layoutWidth', 'layoutRadius', 'fontScale',
    'compactHero', 'homeGridCols', 'cardStyle', 'settingsLayout', 'navStyle', 'hideFloatingAi',
    'homeDashboardMode', 'showcaseMediaType', 'customGridCols'
  ];
  if (!allowed.includes(key)) return;
  const boolKeys = new Set(['compactHero', 'hideFloatingAi']);
  saveUiPreferences({ [key]: boolKeys.has(key) ? Boolean(value) : value });
  refreshSettingsViews();
}

let rmCustomDragSourceIdx = -1;

function onCustomBlockDragStart(e, idx) {
  rmCustomDragSourceIdx = idx;
  try {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  } catch {}
  e.currentTarget?.classList?.add('dragging');
}

function onCustomBlockDragOver(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (e && e.dataTransfer) {
    try { e.dataTransfer.dropEffect = 'move'; } catch {}
  }
}

function onCustomBlockDrop(e, targetIdx) {
  if (e && e.preventDefault) e.preventDefault();
  e.currentTarget?.classList?.remove('drag-over');
  let fromIdx = rmCustomDragSourceIdx;
  if (fromIdx < 0 && e?.dataTransfer) {
    const parsed = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (!Number.isNaN(parsed)) fromIdx = parsed;
  }
  rmCustomDragSourceIdx = -1;
  if (fromIdx >= 0 && fromIdx !== targetIdx) {
    reorderCustomHomeBlocks(fromIdx, targetIdx);
  }
}

function onCustomBlockDragEnd() {
  rmCustomDragSourceIdx = -1;
  document.querySelectorAll('.rm-custom-block-row.dragging, .rm-custom-block-row.drag-over').forEach(el => {
    el.classList.remove('dragging', 'drag-over');
  });
}

function reorderCustomHomeBlocks(fromIdx, toIdx) {
  const prefs = readUiPreferences();
  const blocks = normalizeCustomHomeBlocks(prefs.customHomeBlocks);
  if (fromIdx < 0 || fromIdx >= blocks.length || toIdx < 0 || toIdx >= blocks.length || fromIdx === toIdx) return;
  const [moved] = blocks.splice(fromIdx, 1);
  blocks.splice(toIdx, 0, moved);
  saveUiPreferences({ homeDashboardMode: 'custom', customHomeBlocks: blocks });
  refreshSettingsViews();
}

function moveCustomHomeBlock(index, delta) {
  reorderCustomHomeBlocks(index, index + delta);
}

function cycleCustomBlockColSpan(index) {
  const prefs = readUiPreferences();
  const blocks = normalizeCustomHomeBlocks(prefs.customHomeBlocks);
  if (!blocks[index]) return;
  const maxSpan = prefs.customGridCols === '3' ? 3 : prefs.customGridCols === '1' ? 1 : 2;
  const cur = Number(blocks[index].colSpan) || 1;
  blocks[index].colSpan = cur >= maxSpan ? 1 : cur + 1;
  saveUiPreferences({ homeDashboardMode: 'custom', customHomeBlocks: blocks });
  refreshSettingsViews();
}

function toggleCustomBlockRowSpan(index) {
  const prefs = readUiPreferences();
  const blocks = normalizeCustomHomeBlocks(prefs.customHomeBlocks);
  if (!blocks[index]) return;
  blocks[index].rowSpan = Number(blocks[index].rowSpan) === 2 ? 1 : 2;
  saveUiPreferences({ homeDashboardMode: 'custom', customHomeBlocks: blocks });
  refreshSettingsViews();
}

function toggleCustomBlockVisible(index) {
  const prefs = readUiPreferences();
  const blocks = normalizeCustomHomeBlocks(prefs.customHomeBlocks);
  if (!blocks[index]) return;
  blocks[index].visible = blocks[index].visible === false;
  saveUiPreferences({ homeDashboardMode: 'custom', customHomeBlocks: blocks });
  refreshSettingsViews();
}

function setCustomGridCols(cols) {
  if (!['1', '2-even', '2-asym', '3'].includes(cols)) return;
  saveUiPreferences({ homeDashboardMode: 'custom', customGridCols: cols });
  refreshSettingsViews();
}

function loadCustomBlocksFromPreset(presetKey) {
  const templates = {
    bento: {
      customGridCols: '2-asym',
      blocks: [
        { id: 'info', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'showcase', colSpan: 1, rowSpan: 2, visible: true },
        { id: 'hubs', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'trio', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'classes', colSpan: 2, rowSpan: 1, visible: true }
      ]
    },
    'media-split': {
      customGridCols: '2-asym',
      blocks: [
        { id: 'info', colSpan: 2, rowSpan: 1, visible: true },
        { id: 'showcase', colSpan: 1, rowSpan: 2, visible: true },
        { id: 'hubs', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'classes', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'trio', colSpan: 2, rowSpan: 1, visible: true }
      ]
    },
    cinema: {
      customGridCols: '2-even',
      blocks: [
        { id: 'showcase', colSpan: 2, rowSpan: 1, visible: true },
        { id: 'info', colSpan: 2, rowSpan: 1, visible: true },
        { id: 'hubs', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'classes', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'trio', colSpan: 2, rowSpan: 1, visible: true }
      ]
    },
    'three-col-board': {
      customGridCols: '3',
      blocks: [
        { id: 'info', colSpan: 3, rowSpan: 1, visible: true },
        { id: 'hubs', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'showcase', colSpan: 1, rowSpan: 2, visible: true },
        { id: 'classes', colSpan: 1, rowSpan: 1, visible: true },
        { id: 'trio', colSpan: 2, rowSpan: 1, visible: true }
      ]
    }
  };
  const chosen = templates[presetKey] || templates.bento;
  saveUiPreferences({
    homeDashboardMode: 'custom',
    customGridCols: chosen.customGridCols,
    customHomeBlocks: chosen.blocks.map(b => ({ ...b }))
  });
  if (typeof showToast === 'function') showToast('Đã nạp mẫu vào trình Tự Thiết Kế — hãy kéo thả chỉnh thêm nếu muốn!', 'success');
  refreshSettingsViews();
}

function activateCustomHomeLayout() {
  saveUiPreferences({ homeDashboardMode: 'custom' });
  if (typeof showToast === 'function') showToast('Đã kích hoạt Bố cục Tự Thiết Kế của riêng bạn!', 'success');
  refreshSettingsViews();
}

function applyCustomAndGoHome() {
  saveUiPreferences({ homeDashboardMode: 'custom' });
  if (typeof closeModal === 'function') closeModal();
  if (typeof navigateTo === 'function') navigateTo('home');
}

function applyLayoutPreset(preset) {
  const map = {
    default: {
      layoutDensity: 'standard', layoutWidth: 'standard', layoutRadius: 'standard',
      fontScale: '100', compactHero: false, homeGridCols: 'auto',
      cardStyle: 'tinted', settingsLayout: 'sidebar', navStyle: 'standard', hideFloatingAi: false,
      homeDashboardMode: 'classic', showcaseMediaType: 'auto'
    },
    bento: {
      layoutDensity: 'standard', layoutWidth: 'wide', layoutRadius: 'rounded',
      fontScale: '100', compactHero: false, homeGridCols: '2col',
      cardStyle: 'tinted', settingsLayout: 'sidebar', navStyle: 'standard', hideFloatingAi: false,
      homeDashboardMode: 'bento', showcaseMediaType: 'auto'
    },
    'media-split': {
      layoutDensity: 'standard', layoutWidth: 'wide', layoutRadius: 'rounded',
      fontScale: '100', compactHero: true, homeGridCols: '2col',
      cardStyle: 'tinted', settingsLayout: 'sidebar', navStyle: 'standard', hideFloatingAi: false,
      homeDashboardMode: 'media-split', showcaseMediaType: 'lectures'
    },
    cinema: {
      layoutDensity: 'comfortable', layoutWidth: 'wide', layoutRadius: 'rounded',
      fontScale: '100', compactHero: true, homeGridCols: 'auto',
      cardStyle: 'flat', settingsLayout: 'top-tabs', navStyle: 'floating-pill', hideFloatingAi: false,
      homeDashboardMode: 'cinema', showcaseMediaType: 'auto'
    },
    'focus-left': {
      layoutDensity: 'standard', layoutWidth: 'wide', layoutRadius: 'rounded',
      fontScale: '100', compactHero: true, homeGridCols: 'list',
      cardStyle: 'tinted', settingsLayout: 'sidebar', navStyle: 'standard', hideFloatingAi: false,
      homeDashboardMode: 'focus-left', showcaseMediaType: 'auto'
    },
    'three-col-board': {
      layoutDensity: 'compact', layoutWidth: 'full', layoutRadius: 'standard',
      fontScale: '100', compactHero: true, homeGridCols: '2col',
      cardStyle: 'bordered', settingsLayout: 'sidebar', navStyle: 'standard', hideFloatingAi: false,
      homeDashboardMode: 'three-col-board', showcaseMediaType: 'auto'
    },
    zen: {
      layoutDensity: 'comfortable', layoutWidth: 'standard', layoutRadius: 'standard',
      fontScale: '108', compactHero: true, homeGridCols: '2col',
      cardStyle: 'flat', settingsLayout: 'top-tabs', navStyle: 'compact-nav', hideFloatingAi: true,
      homeDashboardMode: 'zen', showcaseMediaType: 'hidden'
    },
    custom: {
      layoutWidth: 'wide',
      homeDashboardMode: 'custom'
    },
    reading: {
      layoutDensity: 'comfortable', layoutWidth: 'wide', layoutRadius: 'rounded',
      fontScale: '108', compactHero: true, homeGridCols: '2col',
      cardStyle: 'flat', settingsLayout: 'sidebar', navStyle: 'standard', hideFloatingAi: false,
      homeDashboardMode: 'classic'
    },
    'compact-laptop': {
      layoutDensity: 'compact', layoutWidth: 'full', layoutRadius: 'sharp',
      fontScale: '92', compactHero: true, homeGridCols: '2col',
      cardStyle: 'bordered', settingsLayout: 'top-tabs', navStyle: 'compact-nav', hideFloatingAi: true,
      homeDashboardMode: 'classic'
    },
    'modern-float': {
      layoutDensity: 'standard', layoutWidth: 'wide', layoutRadius: 'rounded',
      fontScale: '100', compactHero: false, homeGridCols: '3col',
      cardStyle: 'bordered', settingsLayout: 'sidebar', navStyle: 'floating-pill', hideFloatingAi: false
    }
  };
  const cfg = map[preset];
  if (!cfg) return;
  saveUiPreferences(cfg);
  if (typeof showToast === 'function') {
    showToast(preset === 'custom' ? 'Đã bật Chế độ Tự Thiết Kế — kéo thả sắp xếp các khối bên dưới!' : 'Đã áp dụng mẫu bố cục mới!', 'success');
  }
  refreshSettingsViews();
  if (preset === 'custom' && typeof setTimeout === 'function' && typeof document !== 'undefined') {
    setTimeout(() => document.getElementById('rm-custom-layout-builder')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  }
}

function resetAllUiPrefs() {
  saveUiPreferences({
    ...DEFAULT_RM_UI_PREFS,
    customHomeBlocks: DEFAULT_CUSTOM_HOME_BLOCKS.map(b => ({ ...b }))
  });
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
      <div class="modal-title">${typeof rmIcon === 'function' ? rmIcon('sliders', 20) : ''} Cài Đặt Người Dùng &amp; Tối Ưu RAM (V.1.6.2)</div>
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
