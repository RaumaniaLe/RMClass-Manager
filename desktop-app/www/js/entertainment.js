// entertainment.js — Khung Giải Trí: Long MX (Auto Weekly + 30d TTL) & 13 Minigame Trong Tuần Random Mỗi Ngày — V.1.5.1

let cachedLongMxJokes = [];
let cachedEntSchedule = null;
let cachedMinigameData = null; // { status, games }
let activeJokeCategory = '';
let activeMinigameGroup = 'all'; // 'all' | 'today' | 'tn' | 'xh' | 'tech' | 'art'
let activeMiniJokeIndex = 0;
let activeEntertainmentTab = 'jokes'; // 'jokes' | 'music' | 'youtube' | 'games'

let cachedEntYoutubeVideos = [];
let activeEntYoutubeId = '';
let activeEntYoutubeCategory = '';
let quickEntYoutubeWatch = null;

let entCountdownInterval = null;
let activeGameSession = null; // { game, roundToken, questions, currentIdx, answers, secondsLeft, timerId, submitted, result }

function sortEntertainmentItemsAZ(items, getter) {
  return [...(items || [])].sort((a, b) => {
    const ka = getter(a);
    const kb = getter(b);
    if (typeof compareTextAZ === 'function') return compareTextAZ(ka, kb);
    return String(ka || '').localeCompare(String(kb || ''), 'vi', { numeric: true, sensitivity: 'base' });
  });
}

async function fetchLongMxJokes(force = false) {
  if (!force && cachedLongMxJokes.length > 0) return cachedLongMxJokes;
  try {
    const res = await apiCall('/api/entertainment');
    if (res.success && Array.isArray(res.jokes)) {
      cachedLongMxJokes = sortEntertainmentItemsAZ(res.jokes, j => j?.title || '');
      cachedEntSchedule = res.schedule || null;
      if (res.weekendStatus) {
        cachedMinigameData = cachedMinigameData
          ? { ...cachedMinigameData, status: res.weekendStatus }
          : { status: res.weekendStatus, games: [] };
      }
    }
  } catch (err) {
    console.error('fetchLongMxJokes error:', err);
  }
  return cachedLongMxJokes;
}

async function fetchMinigameStatus(force = true) {
  if (!force && cachedMinigameData?.games?.length) return cachedMinigameData;
  try {
    const res = await apiCall('/api/entertainment/minigames/status');
    if (res.success) {
      cachedMinigameData = {
        status: res.status,
        games: sortEntertainmentItemsAZ(res.games || [], g => g?.subject || g?.name || '')
      };
    }
  } catch (err) {
    console.error('fetchMinigameStatus error:', err);
  }
  return cachedMinigameData;
}

async function fetchEntYoutubeVideos(force = false) {
  if (!force && cachedEntYoutubeVideos.length > 0) return cachedEntYoutubeVideos;
  try {
    const res = await apiCall('/api/entertainment/youtube');
    if (res.success && Array.isArray(res.videos)) {
      cachedEntYoutubeVideos = sortEntertainmentItemsAZ(res.videos, v => v?.title || '');
    }
  } catch (err) {
    console.error('fetchEntYoutubeVideos error:', err);
  }
  return cachedEntYoutubeVideos;
}

function formatCountdownDHMS(targetMs) {
  if (!targetMs) return '—';
  const diff = Math.max(0, targetMs - Date.now());
  if (diff <= 0) return 'Sắp đổi lượt mới...';
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return d > 0 ? `${d} ngày ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

async function renderEntertainmentMiniWidget() {
  const container = document.getElementById('entertainment-mini-widget');
  if (!container) return;

  const jokes = await fetchLongMxJokes();
  const st = cachedMinigameData?.status || {};
  const openCount = st.openCount || (Array.isArray(st.todayGameIds) ? st.todayGameIds.length : 6);
  const wkBadge = `<span class="badge badge-success">${rmIcon('games', 13)} Hôm nay mở ${openCount}/13 Minigame</span>`;

  if (!jokes || jokes.length === 0) {
    container.innerHTML = '';
    return;
  }

  const joke = jokes[activeMiniJokeIndex % jokes.length];
  container.innerHTML = `
    <div class="entertainment-mini-card">
      <div class="honor-header" style="margin-bottom:8px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <h3 class="ent-mini-heading">${rmIcon('jokes', 18)} Giải Trí — Truyện Cười Long MX</h3>
          ${wkBadge}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn-secondary btn-sm ent-btn-amber" onclick="nextMiniLongMxJoke()">
            <i class="fas fa-dice"></i> Số khác
          </button>
          <button type="button" class="btn-secondary btn-sm ent-btn-teal" onclick="openEntertainmentMusicTab()">
            <i class="fas fa-music"></i> Nghe nhạc
          </button>
          <button type="button" class="btn-secondary btn-sm ent-btn-red" onclick="openEntertainmentYoutubeTab()">
            <i class="fab fa-youtube"></i> YouTube
          </button>
          <button type="button" class="btn-secondary btn-sm ent-btn-blue" onclick="openEntertainmentGamesTab()">
            <i class="fas fa-gamepad"></i> 13 Minigame
          </button>
          <button type="button" class="btn-primary btn-sm" style="background:linear-gradient(135deg,#FF6F00,#D81B60);border:none" onclick="navigateTo('entertainment')">
            <i class="fas fa-laugh-squint"></i> Vào Giải trí
          </button>
        </div>
      </div>
      <div class="entertainment-mini-preview">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
          <div class="joke-title" style="font-weight:800">${rmIcon('jokes', 16)} ${escapeHtml(joke.title)}</div>
          ${joke.issueNumber ? `<span class="badge badge-warning">${rmIcon('semester', 13)} Số tuần #${joke.issueNumber}</span>` : ''}
        </div>
        <div>${escapeHtml(joke.content)}</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--text-secondary);flex-wrap:wrap;gap:8px">
        <span>Chủ đề: <strong>${escapeHtml(joke.category)}</strong> • Tác giả: ${escapeHtml(joke.authorName || 'Long MX')} • ${rmIcon('clock', 12)} Tự xóa sau 30 ngày (${joke.daysLeft ?? 30} ngày nữa)</span>
        <span>${rmIcon('jokes', 13)} ${joke.hahaCount || 0} lượt Haha</span>
      </div>
    </div>
  `;
}

function openEntertainmentYoutubeTab() {
  activeEntertainmentTab = 'youtube';
  navigateTo('entertainment');
}

function openEntertainmentGamesTab() {
  activeEntertainmentTab = 'games';
  navigateTo('entertainment');
}

function nextMiniLongMxJoke() {
  if (cachedLongMxJokes.length <= 1) return;
  activeMiniJokeIndex = (activeMiniJokeIndex + 1) % cachedLongMxJokes.length;
  renderEntertainmentMiniWidget();
}

function ensureEntertainmentShell() {
  const container = document.getElementById('entertainment-content');
  if (!container) return null;
  let root = document.getElementById('ent-shell-root');
  if (root && root.parentElement === container) return root;

  container.innerHTML = `
    <div id="ent-shell-root">
      <div id="ent-hero-wrap"></div>
      <div id="ent-pane-jokes"></div>
      <div id="ent-pane-music" class="hidden"></div>
      <div id="ent-pane-youtube" class="hidden"></div>
      <div id="ent-pane-games" class="hidden"></div>
    </div>
  `;
  return document.getElementById('ent-shell-root');
}

function syncEntertainmentTabVisibility() {
  const jokesPane = document.getElementById('ent-pane-jokes');
  const musicPane = document.getElementById('ent-pane-music');
  const youtubePane = document.getElementById('ent-pane-youtube');
  const gamesPane = document.getElementById('ent-pane-games');
  if (jokesPane) jokesPane.classList.toggle('hidden', activeEntertainmentTab !== 'jokes');
  if (musicPane) musicPane.classList.toggle('hidden', activeEntertainmentTab !== 'music');
  if (youtubePane) youtubePane.classList.toggle('hidden', activeEntertainmentTab !== 'youtube');
  if (gamesPane) gamesPane.classList.toggle('hidden', activeEntertainmentTab !== 'games');
}

function updateEntertainmentHero() {
  const heroWrap = document.getElementById('ent-hero-wrap');
  if (!heroWrap) return;

  const musicCount = typeof getAllMusicTracks === 'function' ? getAllMusicTracks().length : 0;
  const ytCount = Array.isArray(cachedEntYoutubeVideos) ? cachedEntYoutubeVideos.length : 0;
  const st = cachedMinigameData?.status || {};
  const openCount = st.openCount || (Array.isArray(st.todayGameIds) ? st.todayGameIds.length : 6);

  heroWrap.innerHTML = `
    <div class="longmx-hero">
      <div>
        <div class="release-banner-badge" style="margin-bottom:8px">GIẢI TRÍ • NHẠC • YOUTUBE • 13 MINIGAME • V.1.6.1</div>
        <h2 style="font-size:26px;font-weight:800;margin-bottom:4px">${rmIcon('jokes', 24)} Long MX, ${rmIcon('music', 24)} Nhạc, ${rmIcon('videos', 24)} YouTube &amp; ${rmIcon('games', 24)} Minigame</h2>
        <p style="font-size:13.5px;opacity:0.93">Truyện cười hàng tuần • Nghe nhạc không reset • Xem YouTube giải trí trực tiếp • 13 Minigame random ${openCount} môn mỗi ngày!</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-sm ent-hero-tab ${activeEntertainmentTab === 'jokes' ? 'active' : ''}" onclick="switchEntertainmentTab('jokes')">
          ${rmIcon('jokes', 14)} Long MX (${cachedLongMxJokes.length})
        </button>
        <button type="button" class="btn-sm ent-hero-tab ${activeEntertainmentTab === 'music' ? 'active' : ''}" onclick="switchEntertainmentTab('music')">
          ${rmIcon('music', 14)} Nghe nhạc (${musicCount})
        </button>
        <button type="button" class="btn-sm ent-hero-tab ${activeEntertainmentTab === 'youtube' ? 'active' : ''}" onclick="switchEntertainmentTab('youtube')">
          <i class="fab fa-youtube"></i> YouTube (${ytCount})
        </button>
        <button type="button" class="btn-sm ent-hero-tab ${activeEntertainmentTab === 'games' ? 'active' : ''}" onclick="switchEntertainmentTab('games')">
          ${rmIcon('games', 14)} Minigame (${openCount}/13)
        </button>
      </div>
    </div>
  `;
}

async function initEntertainmentPage() {
  const container = document.getElementById('entertainment-content');
  if (!container) return;

  const alreadyMounted = Boolean(document.getElementById('ent-shell-root'));
  if (!alreadyMounted) {
    container.innerHTML = `<div class="empty-state">${rmIconBadge('jokes', 'coral', 26)}<p>Đang mở góc Giải trí, Nhạc, YouTube &amp; 13 Minigame...</p></div>`;
  } else {
    // Hiển thị tức thì vỏ sẵn có, KHÔNG xóa iframe nhạc đang chạy!
    ensureEntertainmentShell();
    syncEntertainmentTabVisibility();
    updateEntertainmentHero();
  }

  await Promise.all([
    fetchLongMxJokes(true),
    fetchMinigameStatus(true),
    fetchEntYoutubeVideos(true),
    typeof fetchMusicTracks === 'function' ? fetchMusicTracks(true) : Promise.resolve()
  ]);

  renderEntertainmentPage();
}

function switchEntertainmentTab(tab) {
  if (activeGameSession && !activeGameSession.submitted && tab !== 'games') {
    showToast('Vui lòng nộp bài hoặc thoát lượt Minigame hiện tại trước khi chuyển tab!', 'warning');
    return;
  }
  activeEntertainmentTab = tab;
  renderEntertainmentPage();
}

function setJokeCategoryFilter(cat) {
  activeJokeCategory = cat;
  renderEntertainmentPage();
}

function stopEntertainmentCountdown() {
  if (entCountdownInterval) {
    clearInterval(entCountdownInterval);
    entCountdownInterval = null;
  }
}

function startEntertainmentCountdowns() {
  stopEntertainmentCountdown();
  entCountdownInterval = setInterval(() => {
    const elNextWeek = document.getElementById('ent-next-weekly-cd');
    if (elNextWeek && cachedEntSchedule?.nextWeeklyPostAt) {
      elNextWeek.textContent = formatCountdownDHMS(cachedEntSchedule.nextWeeklyPostAt);
    }
    const elRot = document.getElementById('ent-weekend-cd');
    const st = cachedMinigameData?.status;
    if (elRot && st) {
      const target = st.nextRotationAt || st.closesAt;
      if (target) elRot.textContent = formatCountdownDHMS(target);
    }
  }, 1000);
}

function renderEntertainmentPage() {
  if (!ensureEntertainmentShell()) return;

  updateEntertainmentHero();
  syncEntertainmentTabVisibility();

  const jokesPane = document.getElementById('ent-pane-jokes');
  const youtubePane = document.getElementById('ent-pane-youtube');
  const gamesPane = document.getElementById('ent-pane-games');

  if (activeEntertainmentTab === 'games' && gamesPane) {
    gamesPane.innerHTML = renderWeekendMinigamesSection();
  } else if (activeEntertainmentTab === 'music' && typeof refreshMusicPaneView === 'function') {
    refreshMusicPaneView();
  } else if (activeEntertainmentTab === 'youtube' && youtubePane) {
    youtubePane.innerHTML = renderEntYoutubeSection();
  } else if (jokesPane) {
    jokesPane.innerHTML = renderLongMxJokesSection();
  }

  startEntertainmentCountdowns();
}

function renderLongMxJokesSection() {
  const categories = ['', 'Học đường', 'Hỏi xoáy đáp xoay', 'Long MX Đặc Biệt', 'Đời thường'];
  const qSearch = (document.getElementById('ent-search-input')?.value || '').trim().toLowerCase();
  const list = cachedLongMxJokes.filter(j => {
    if (activeJokeCategory && j.category !== activeJokeCategory) return false;
    if (qSearch && !`${j.title || ''} ${j.content || ''} ${j.authorName || ''}`.toLowerCase().includes(qSearch)) return false;
    return true;
  });

  const staff = isStaff();
  const adminUser = typeof isAdmin === 'function' && isAdmin();
  const myUid = currentUser?.uid;
  const sch = cachedEntSchedule || {};

  return `
    <div class="ent-schedule-bar">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="badge badge-primary">${rmIcon('semester', 13)} Phát hành tuần tự động (mỗi Thứ 2)</span>
        <span class="badge badge-warning">${rmIcon('clock', 13)} Tự xóa các số cũ sau 30 ngày</span>
        ${sch.nextWeeklyPostAt ? `<span style="font-size:12.5px;color:var(--text-secondary)">Số tuần tới sau: <strong id="ent-next-weekly-cd">${formatCountdownDHMS(sch.nextWeeklyPostAt)}</strong></span>` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-secondary btn-sm" onclick="openRandomJokeSpotlight()"><i class="fas fa-dice"></i> Kể ngẫu nhiên</button>
        ${adminUser ? `<button type="button" class="btn-success btn-sm" onclick="triggerWeeklyLongMxNow()"><i class="fas fa-bolt"></i> Đăng số mới ngay</button>` : ''}
        ${currentUser ? `<button type="button" class="btn-primary btn-sm" onclick="openCreateLongMxJokeModal()"><i class="fas fa-plus"></i> Góp truyện</button>` : `<button type="button" class="btn-primary btn-sm" onclick="openQuickAuthTab('login')"><i class="fas fa-sign-in-alt"></i> Đăng nhập góp truyện</button>`}
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
      <div class="subject-pill-bar" style="margin-bottom:0">
        ${categories.map(cat => `
          <button type="button" class="subject-pill ${activeJokeCategory === cat ? 'active' : ''}" onclick="setJokeCategoryFilter('${escapeHtml(cat)}')">
            ${cat ? escapeHtml(cat) : `${rmIcon('subjects', 13)} Tất cả (${cachedLongMxJokes.length})`}
          </button>
        `).join('')}
      </div>
      <input type="text" id="ent-search-input" class="form-input" style="max-width:240px;padding:7px 12px" placeholder="Tìm tiêu đề, nội dung..." oninput="filterLongMxJokesGrid()" value="${escapeHtml(qSearch)}"/>
    </div>

    <div id="longmx-jokes-grid-wrap">${buildLongMxJokesGridHtml(list)}</div>
  `;
}

function buildLongMxJokesGridHtml(list) {
  const staff = isStaff();
  const myUid = currentUser?.uid;
  if (!list || list.length === 0) {
    return `<div class="empty-state">${rmIconBadge('jokes', 'coral', 26)}<p>Không tìm thấy truyện cười phù hợp.</p></div>`;
  }
  return `
    <div class="jokes-grid">
      ${list.map(j => {
        const canDelete = currentUser && (staff || j.authorUid === myUid);
        const isWeekly = j.source === 'weekly_auto';
        const daysLeft = j.daysLeft ?? 30;
        return `
          <div class="joke-card">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;margin-bottom:8px;flex-wrap:wrap">
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
                  ${isWeekly ? `<span class="badge badge-primary">${rmIcon('semester', 12)} Số #${j.issueNumber || '?'}</span>` : `<span class="badge badge-success">${rmIcon('edit', 12)} Thành viên góp</span>`}
                  <span class="badge badge-warning">${escapeHtml(j.category || 'Long MX Đặc Biệt')}</span>
                </div>
                ${canDelete ? `<button class="btn-icon" title="Xóa truyện" onclick="deleteLongMxJoke('${j.id}')"><i class="fas fa-trash" style="color:var(--danger);font-size:12px"></i></button>` : ''}
              </div>
              <div class="joke-title">${rmIcon('jokes', 17)} ${escapeHtml(j.title)}</div>
              <div class="joke-body">${escapeHtml(j.content)}</div>
            </div>
            <div>
              <div style="font-size:11px;color:var(--text-secondary);margin-bottom:8px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
                <span>${rmIcon('semester', 12)} ${j.createdAt ? new Date(j.createdAt).toLocaleDateString('vi-VN') : '—'}</span>
                <span style="color:${daysLeft <= 5 ? 'var(--danger)' : '#E65100'};font-weight:700">${rmIcon('clock', 12)} Tự xóa sau ${daysLeft} ngày</span>
              </div>
              <div class="joke-footer">
                <span class="text-muted">${rmIcon('edit', 12)} ${escapeHtml(j.authorName || 'Long MX')}</span>
                <button type="button" class="joke-react-btn ${j.hasReacted ? 'reacted' : ''}" onclick="toggleJokeHaha('${j.id}')">
                  ${rmIcon('jokes', 13)} Haha (${j.hahaCount || 0})
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function filterLongMxJokesGrid() {
  const wrap = document.getElementById('longmx-jokes-grid-wrap');
  if (!wrap) return;
  const qSearch = (document.getElementById('ent-search-input')?.value || '').trim().toLowerCase();
  const list = cachedLongMxJokes.filter(j => {
    if (activeJokeCategory && j.category !== activeJokeCategory) return false;
    if (qSearch && !`${j.title || ''} ${j.content || ''} ${j.authorName || ''}`.toLowerCase().includes(qSearch)) return false;
    return true;
  });
  wrap.innerHTML = buildLongMxJokesGridHtml(list);
}

// ===== 13 MINIGAME TRONG TUẦN — RANDOM MỖI NGÀY (TÁCH LÝ - HÓA - SINH) =====
const MINIGAME_UI_META = {
  math: { icon: 'math', tone: 'blue', color: '#1565C0', bg: 'linear-gradient(155deg,#EEF5FF,#DCEBFF)', border: '#90CAF9', badge: 'Đại số • Hình học' },
  physics: { icon: 'physics', tone: 'cyan', color: '#0284C7', bg: 'linear-gradient(155deg,#F0F9FF,#E0F2FE)', border: '#7DD3FC', badge: 'Cơ • Điện • Quang • Nhiệt' },
  chemistry: { icon: 'chemistry', tone: 'teal', color: '#0F766E', bg: 'linear-gradient(155deg,#F0FDFA,#CCFBF1)', border: '#5EEAD4', badge: 'Nguyên tố • Mol • Phản ứng' },
  biology: { icon: 'biology', tone: 'green', color: '#15803D', bg: 'linear-gradient(155deg,#F0FDF4,#DCFCE7)', border: '#86EFAC', badge: 'Tế bào • Di truyền • Cơ thể' },
  english: { icon: 'english', tone: 'coral', color: '#C2185B', bg: 'linear-gradient(155deg,#FFF1F5,#FFE0EB)', border: '#F48FB1', badge: 'Grammar • Vocab' },
  literature: { icon: 'literature', tone: 'coral', color: '#9D174D', bg: 'linear-gradient(155deg,#FDF2F8,#FCE7F3)', border: '#F9A8D4', badge: 'Tác phẩm • Tiếng Việt' },
  history: { icon: 'history', tone: 'amber', color: '#92400E', bg: 'linear-gradient(155deg,#FFFBEB,#FEF3C7)', border: '#FCD34D', badge: 'VN & Thế giới' },
  geography: { icon: 'geography', tone: 'green', color: '#047857', bg: 'linear-gradient(155deg,#ECFDF5,#D1FAE5)', border: '#6EE7B7', badge: 'Tự nhiên • Biển đảo' },
  civics: { icon: 'civics', tone: 'indigo', color: '#4338CA', bg: 'linear-gradient(155deg,#EEF2FF,#E0E7FF)', border: '#A5B4FC', badge: 'Đạo đức • Pháp luật' },
  informatics: { icon: 'informatics', tone: 'blue', color: '#0369A1', bg: 'linear-gradient(155deg,#F0F9FF,#E0F2FE)', border: '#7DD3FC', badge: 'Thuật toán • Code' },
  technology: { icon: 'technology', tone: 'amber', color: '#C2410C', bg: 'linear-gradient(155deg,#FFF7ED,#FFEDD5)', border: '#FDBA74', badge: 'Điện • Cơ khí • Trồng trọt' },
  art: { icon: 'art', tone: 'coral', color: '#BE185D', bg: 'linear-gradient(155deg,#FFF1F2,#FFE4E6)', border: '#FDA4AF', badge: 'Màu sắc • Hội họa' },
  music: { icon: 'music', tone: 'purple', color: '#7E22CE', bg: 'linear-gradient(155deg,#FAF5FF,#F3E8FF)', border: '#D8B4FE', badge: 'Nhạc lý • Ca khúc' }
};

function getMinigameUiMeta(gameId) {
  return MINIGAME_UI_META[gameId] || MINIGAME_UI_META.math;
}

function setMinigameGroupFilter(group) {
  activeMinigameGroup = group || 'all';
  renderEntertainmentPage();
}

function renderWeekendMinigamesSection() {
  if (activeGameSession) {
    return renderMinigameArena();
  }

  const data = cachedMinigameData || { status: {}, games: [] };
  const st = data.status || {};
  const allGames = sortEntertainmentItemsAZ(data.games || [], g => g?.subject || g?.name || '');
  const openSet = new Set(st.todayGameIds || allGames.filter(g => g.isOpenToday).map(g => g.id));
  const todayGames = allGames.filter(g => openSet.has(g.id));

  let filteredGames = allGames;
  if (activeMinigameGroup === 'today') {
    filteredGames = todayGames;
  } else if (activeMinigameGroup !== 'all') {
    filteredGames = allGames.filter(g => g.group === activeMinigameGroup);
  }

  const countByGroup = (grp) => {
    if (grp === 'all') return allGames.length;
    if (grp === 'today') return todayGames.length;
    return allGames.filter(g => g.group === grp).length;
  };
  const groups = [
    { id: 'all', icon: 'games', label: `Tất cả A→Z (${countByGroup('all')})` },
    { id: 'today', icon: 'sparkles', label: `Mở hôm nay (${countByGroup('today')})` },
    { id: 'tn', icon: 'physics', label: `Toán • Lý • Hóa • Sinh • Anh (${countByGroup('tn')})` },
    { id: 'xh', icon: 'literature', label: `Văn • Sử • Địa • GDCD (${countByGroup('xh')})` },
    { id: 'tech', icon: 'informatics', label: `Tin • Công nghệ (${countByGroup('tech')})` },
    { id: 'art', icon: 'art', label: `Mĩ thuật • Âm nhạc (${countByGroup('art')})` }
  ];

  const todayNames = todayGames.map(g => g.subject).join(', ');

  return `
    <div class="weekend-status-banner open">
      <div>
        <div style="font-weight:800;font-size:16px;margin-bottom:3px">
          ${rmIcon('games', 17)} 13 MINIGAME MỞ CẢ TUẦN — RANDOM ${todayGames.length} MÔN MỖI NGÀY (${escapeHtml(st.vietnamDayName || 'Hôm nay')})
        </div>
        <div style="font-size:13px;opacity:0.95">
          <strong>Mở hôm nay:</strong> ${escapeHtml(todayNames || 'Đang tải...')} &nbsp;•&nbsp; Đổi môn ngẫu nhiên sau: <strong id="ent-weekend-cd">${formatCountdownDHMS(st.nextRotationAt || st.closesAt)}</strong>
        </div>
      </div>
      <span class="badge" style="background:rgba(255,255,255,0.22);color:white;border:1px solid rgba(255,255,255,0.4)">
        ${rmIcon('trophy', 13)} Bảng Vàng tuần ${escapeHtml(st.weekKey || st.weekendKey || '')}
      </span>
    </div>

    <div class="minigames-filter-bar">
      <span style="font-size:12.5px;font-weight:800;color:var(--text-secondary);margin-right:4px">Lọc môn:</span>
      ${groups.map(grp => `
        <button type="button" class="minigame-filter-pill ${activeMinigameGroup === grp.id ? 'active' : ''}" onclick="setMinigameGroupFilter('${grp.id}')">
          ${rmIcon(grp.icon, 14)} ${escapeHtml(grp.label)}
        </button>
      `).join('')}
    </div>

    <div class="minigames-grid">
      ${filteredGames.map(g => {
        const theme = getMinigameUiMeta(g.id);
        const board = (g.leaderboard || []).slice(0, 3);
        const isOpenToday = Boolean(g.isOpenToday ?? openSet.has(g.id));
        return `
          <div class="minigame-card" style="background:${theme.bg};border:1.5px solid ${theme.border};border-top:5px solid ${theme.color};${isOpenToday ? '' : 'opacity:0.78'}">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px">
                ${rmIconBadge(theme.icon, theme.tone, 24)}
                <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
                  <span class="badge minigame-theme-chip" style="--mg-color:${theme.color};--mg-border:${theme.border}">${escapeHtml(g.subject || theme.badge)}</span>
                  <span class="badge ${isOpenToday ? 'badge-success' : 'badge-warning'}">${isOpenToday ? `${rmIcon('check', 11)} Mở hôm nay` : `${rmIcon('clock', 11)} Nghỉ hôm nay`}</span>
                </div>
              </div>
              <h3 style="font-size:17.5px;font-weight:800;color:${theme.color};margin-bottom:3px">${escapeHtml(g.name)}</h3>
              <p class="text-muted" style="font-size:12px;margin-bottom:10px">
                ${escapeHtml(theme.badge)} • ${g.questionCount} câu • ${rmIcon('clock', 12)} ${g.timeLimitSec}s
              </p>

              <div class="minigame-my-stats">
                <span>${rmIcon('trophy', 13)} Kỷ lục: <strong>${g.myBestScore !== null ? g.myBestScore + ' điểm' : 'Chưa chơi'}</strong></span>
                <span>${rmIcon('games', 13)} ${g.myPlays || 0} lượt</span>
              </div>

              <div class="minigame-board">
                <div style="font-size:12px;font-weight:800;color:${theme.color};margin-bottom:6px">${rmIcon('trophy', 13)} Top Bảng Vàng tuần (${g.totalPlayers || 0} người chơi)</div>
                ${board.length === 0 ? `<div class="text-muted" style="font-size:12px">Chưa có ai ghi điểm tuần này. Hãy mở bát!</div>` : `
                  ${board.map((row, i) => `
                    <div class="minigame-board-row">
                      <span>${i < 3 ? `<span class="badge ${i === 0 ? 'badge-warning' : 'badge-primary'}" style="padding:1px 6px;font-size:10px">#${i + 1}</span>` : `#${i + 1}`} ${escapeHtml(row.name)}</span>
                      <strong>${row.bestScore}đ <small class="text-muted">(${row.bestTimeSec}s)</small></strong>
                    </div>
                  `).join('')}
                `}
              </div>
            </div>

            <div style="margin-top:14px">
              ${!isOpenToday ? `
                <button type="button" class="btn-secondary" style="width:100%;opacity:0.8;cursor:not-allowed" disabled>
                  ${rmIcon('clock', 13)} Nghỉ hôm nay (Random ngày khác)
                </button>
              ` : !currentUser ? `
                <button type="button" class="btn-primary" style="width:100%" onclick="openQuickAuthTab('login')">
                  ${rmIcon('user', 13)} Đăng nhập để chơi
                </button>
              ` : `
                <button type="button" class="btn-primary" style="width:100%;background:${theme.color};border:none" onclick="startWeekendMinigame('${g.id}')">
                  ${rmIcon(theme.icon, 14)} Chơi ${escapeHtml(g.subject)}
                </button>
              `}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

async function startWeekendMinigame(gameId) {
  if (!currentUser) {
    openQuickAuthTab('login');
    return;
  }
  try {
    const res = await apiCall(`/api/entertainment/minigames/${gameId}/play`);
    if (!res.success) {
      showToast(res.message || 'Không thể bắt đầu minigame!', 'warning');
      await fetchMinigameStatus(true);
      renderEntertainmentPage();
      return;
    }

    if (activeGameSession?.timerId) clearInterval(activeGameSession.timerId);
    activeGameSession = {
      game: res.game,
      roundToken: res.roundToken,
      questions: res.questions || [],
      currentIdx: 0,
      answers: new Array((res.questions || []).length).fill(-1),
      secondsLeft: res.timeLimitSec || 120,
      timerId: null,
      submitted: false,
      submitting: false,
      result: null
    };

    activeGameSession.timerId = setInterval(() => {
      if (!activeGameSession || activeGameSession.submitted) return;
      activeGameSession.secondsLeft = Math.max(0, activeGameSession.secondsLeft - 1);
      const tEl = document.getElementById('mg-timer-val');
      if (tEl) {
        const m = String(Math.floor(activeGameSession.secondsLeft / 60)).padStart(2, '0');
        const s = String(activeGameSession.secondsLeft % 60).padStart(2, '0');
        tEl.textContent = `${m}:${s}`;
        if (activeGameSession.secondsLeft <= 20) tEl.style.color = '#D32F2F';
      }
      if (activeGameSession.secondsLeft === 0) {
        submitWeekendMinigame(true);
      }
    }, 1000);

    renderEntertainmentPage();
  } catch {
    showToast('Lỗi kết nối máy chủ!', 'error');
  }
}

function selectMinigameOption(optIdx) {
  if (!activeGameSession || activeGameSession.submitted) return;
  activeGameSession.answers[activeGameSession.currentIdx] = optIdx;
  renderEntertainmentPage();
}

function gotoMinigameQuestion(idx) {
  if (!activeGameSession || activeGameSession.submitted) return;
  if (idx < 0 || idx >= activeGameSession.questions.length) return;
  activeGameSession.currentIdx = idx;
  renderEntertainmentPage();
}

async function exitMinigameSession() {
  if (activeGameSession && !activeGameSession.submitted) {
    const ok = await confirmDialog({
      title: 'Thoát lượt chơi hiện tại?',
      icon: 'fa-sign-out-alt',
      tone: 'warning',
      message: 'Tiến độ câu trả lời ở lượt chơi này sẽ không được chấm điểm.'
    });
    if (!ok) return;
  }
  if (activeGameSession?.timerId) clearInterval(activeGameSession.timerId);
  activeGameSession = null;
  await fetchMinigameStatus(true);
  renderEntertainmentPage();
}

async function submitWeekendMinigame(autoTimeout = false) {
  if (!activeGameSession || activeGameSession.submitted || activeGameSession.submitting) return;
  const unanswered = activeGameSession.answers.filter(a => a < 0).length;
  if (!autoTimeout && unanswered > 0) {
    const ok = await confirmDialog({
      title: 'Nộp bài sớm?',
      icon: 'fa-paper-plane',
      tone: 'primary',
      message: `Bạn vẫn còn ${unanswered} câu chưa chọn đáp án. Bạn có muốn nộp bài để chấm điểm ngay không?`,
      confirmText: 'Nộp bài ngay'
    });
    if (!ok) return;
  }

  activeGameSession.submitting = true;
  if (activeGameSession.timerId) {
    clearInterval(activeGameSession.timerId);
    activeGameSession.timerId = null;
  }

  try {
    const res = await apiCall(`/api/entertainment/minigames/${activeGameSession.game.id}/submit`, 'POST', {
      roundToken: activeGameSession.roundToken,
      answers: activeGameSession.answers
    });
    activeGameSession.submitting = false;
    if (res.success && res.result) {
      activeGameSession.submitted = true;
      activeGameSession.result = res.result;
      await fetchMinigameStatus(true);
      renderEntertainmentPage();
      showToast(`Hoàn thành! Bạn đạt ${res.result.totalScore} điểm!`, 'success');
    } else {
      showToast('Lỗi chấm điểm: ' + (res.message || ''), 'error');
    }
  } catch {
    activeGameSession.submitting = false;
    showToast('Lỗi kết nối khi nộp bài!', 'error');
  }
}

function renderMinigameArena() {
  const s = activeGameSession;
  if (!s) return '';

  if (s.submitted && s.result) {
    const r = s.result;
    const acc = Math.round((r.correctCount / r.totalQuestions) * 100);
    return `
      <div class="minigame-arena-card">
        <div style="text-align:center;margin-bottom:20px">
          <div style="margin:0 auto 8px">${rmIconBadge(acc >= 75 ? 'trophy' : acc >= 50 ? 'medal' : 'bolt', acc >= 75 ? 'amber' : acc >= 50 ? 'green' : 'blue', 28)}</div>
          <h3 style="font-size:22px;font-weight:800;color:var(--primary-dark)">Kết Quả ${escapeHtml(s.game.name)}</h3>
          <p class="text-muted">Đúng ${r.correctCount}/${r.totalQuestions} câu (${acc}%) • Thời gian: ${r.elapsedSec} giây</p>
          <div class="admin-kpi-bar" style="max-width:620px;margin:14px auto 0">
            <div class="admin-kpi-pill"><strong style="color:#1565C0">${r.totalScore}</strong><span>Tổng điểm lượt này</span></div>
            <div class="admin-kpi-pill"><strong style="color:#2E7D32">${r.baseScore}</strong><span>Điểm đúng (${r.correctCount}×10)</span></div>
            <div class="admin-kpi-pill"><strong style="color:#E65100">+${r.streakBonus}</strong><span>Combo chuỗi</span></div>
            <div class="admin-kpi-pill"><strong style="color:#6A1B9A">+${r.timeBonus}</strong><span>Thưởng tốc độ</span></div>
            <div class="admin-kpi-pill"><strong style="color:#D81B60">${r.bestScore}</strong><span>Kỷ lục tuần</span></div>
          </div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px">
            <button type="button" class="btn-primary" onclick="startWeekendMinigame('${s.game.id}')"><i class="fas fa-redo"></i> Chơi lượt mới</button>
            <button type="button" class="btn-secondary" onclick="exitMinigameSession()"><i class="fas fa-trophy"></i> Quay về Bảng Vàng</button>
          </div>
        </div>

        <div style="font-weight:800;font-size:15px;color:var(--primary-dark);margin-bottom:10px">${rmIcon('book', 16)} Đáp án &amp; Giải thích chi tiết</div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${r.details.map(d => `
            <div style="padding:12px 14px;border-radius:10px;background:${d.isCorrect ? '#F1F8E9' : '#FFF5F5'};border:1.5px solid ${d.isCorrect ? '#A5D6A7' : '#FFCDD2'}">
              <div style="font-weight:700;margin-bottom:4px">${d.isCorrect ? rmIcon('check', 14) : rmIcon('cross', 14)} Câu ${d.index + 1}: ${escapeHtml(d.prompt)}</div>
              <div style="font-size:12.5px;margin-bottom:4px">
                <span>Bạn chọn: <strong>${d.chosenIndex >= 0 ? escapeHtml(d.options[d.chosenIndex] || '—') : 'Chưa chọn'}</strong></span>
                &nbsp;|&nbsp;
                <span style="color:#2E7D32">Đáp án đúng: <strong>${escapeHtml(d.options[d.correctIndex] || '')}</strong></span>
              </div>
              <div style="font-size:12.5px;color:var(--text-secondary)">${rmIcon('lightbulb', 13)} <em>${escapeHtml(d.explanation || '')}</em></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  const q = s.questions[s.currentIdx];
  const answeredCount = s.answers.filter(a => a >= 0).length;
  const pct = Math.round((answeredCount / s.questions.length) * 100);
  const mins = String(Math.floor(s.secondsLeft / 60)).padStart(2, '0');
  const secs = String(s.secondsLeft % 60).padStart(2, '0');
  const labels = ['A', 'B', 'C', 'D'];
  const arenaIconName = getMinigameUiMeta(s.game.id).icon;

  return `
    <div class="minigame-arena-card">
      <div class="minigame-arena-header">
        <div>
          <span class="badge badge-primary">${rmIcon(arenaIconName, 13)} ${escapeHtml(s.game.name)}</span>
          <strong style="margin-left:8px;color:var(--primary-dark)">Câu ${s.currentIdx + 1} / ${s.questions.length}</strong>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="minigame-timer-pill" id="mg-timer-val" style="color:${s.secondsLeft <= 20 ? '#D32F2F' : '#1565C0'}">
            ${rmIcon('clock', 14)} ${mins}:${secs}
          </div>
          <button type="button" class="btn-secondary btn-sm" onclick="exitMinigameSession()"><i class="fas fa-times"></i> Thoát</button>
        </div>
      </div>

      <div class="mg-progress-track">
        <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#1565C0,#2E7D32);transition:width 0.25s"></div>
      </div>

      <div class="minigame-q-dots">
        ${s.questions.map((_, i) => `
          <button type="button" class="mg-dot ${i === s.currentIdx ? 'current' : ''} ${s.answers[i] >= 0 ? 'answered' : ''}" onclick="gotoMinigameQuestion(${i})">${i + 1}</button>
        `).join('')}
      </div>

      <div class="minigame-question-box">
        <span class="badge badge-warning" style="margin-bottom:8px">${escapeHtml(q.topic)}</span>
        <div style="font-size:17px;font-weight:800;color:var(--text);line-height:1.5">${escapeHtml(q.prompt)}</div>
      </div>

      <div class="minigame-options-grid">
        ${q.options.map((opt, idx) => `
          <button type="button" class="minigame-opt-btn ${s.answers[s.currentIdx] === idx ? 'selected' : ''}" onclick="selectMinigameOption(${idx})">
            <span class="mg-opt-letter">${labels[idx]}</span>
            <span>${escapeHtml(opt)}</span>
          </button>
        `).join('')}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;gap:10px;flex-wrap:wrap">
        <button type="button" class="btn-secondary" ${s.currentIdx === 0 ? 'disabled' : ''} onclick="gotoMinigameQuestion(${s.currentIdx - 1})">
          <i class="fas fa-arrow-left"></i> Câu trước
        </button>
        <div style="display:flex;gap:8px">
          ${s.currentIdx < s.questions.length - 1 ? `
            <button type="button" class="btn-primary" onclick="gotoMinigameQuestion(${s.currentIdx + 1})">
              Câu tiếp <i class="fas fa-arrow-right"></i>
            </button>
          ` : ''}
          <button type="button" class="btn-success" onclick="submitWeekendMinigame(false)">
            <i class="fas fa-check-circle"></i> Nộp bài (${answeredCount}/${s.questions.length})
          </button>
        </div>
      </div>
    </div>
  `;
}

async function triggerWeeklyLongMxNow() {
  try {
    const res = await apiCall('/api/entertainment/weekly-trigger', 'POST');
    if (res.success) {
      showToast('Đã phát hành thêm 1 số Truyện Cười Long MX mới!', 'success');
      await fetchLongMxJokes(true);
      renderEntertainmentPage();
      renderEntertainmentMiniWidget();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openRandomJokeSpotlight() {
  if (!cachedLongMxJokes.length) {
    showToast('Kho truyện đang trống!', 'info');
    return;
  }
  const idx = Math.floor(Math.random() * cachedLongMxJokes.length);
  const j = cachedLongMxJokes[idx];
  openModal(`
    <div class="modal-title" style="color:#E65100"><i class="fas fa-laugh-beam"></i> Truyện Cười Long MX Ngẫu Nhiên</div>
    <div class="joke-spotlight-box">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        ${j.issueNumber ? `<span class="badge badge-primary">${rmIcon('semester', 12)} Số #${j.issueNumber}</span>` : ''}
        <span class="badge badge-warning">${escapeHtml(j.category)}</span>
        <span class="badge">${rmIcon('clock', 12)} Tự xóa sau ${j.daysLeft ?? 30} ngày</span>
      </div>
      <div class="joke-spotlight-title">${rmIcon('jokes', 18)} ${escapeHtml(j.title)}</div>
      <div style="font-size:14.5px;line-height:1.65;color:var(--text);white-space:pre-line">${escapeHtml(j.content)}</div>
    </div>
    <div class="form-actions" style="justify-content:space-between">
      <button type="button" class="joke-react-btn ${j.hasReacted ? 'reacted' : ''}" onclick="toggleJokeHaha('${j.id}', true)">
        ${rmIcon('jokes', 14)} Haha (${j.hahaCount || 0})
      </button>
      <div style="display:flex;gap:8px">
        <button type="button" class="btn-primary btn-sm" onclick="openRandomJokeSpotlight()"><i class="fas fa-dice"></i> Kể chuyện khác</button>
        <button type="button" class="btn-secondary btn-sm" onclick="closeModal()">Đóng</button>
      </div>
    </div>
  `);
}

function openCreateLongMxJokeModal() {
  if (!currentUser) {
    openQuickAuthTab('login');
    return;
  }
  openModal(`
    <div class="modal-title" style="color:#E65100"><i class="fas fa-pen-fancy"></i> Đóng Góp Truyện Cười Long MX</div>
    <p class="text-muted" style="margin-bottom:12px">Truyện đóng góp sẽ tự động hết hạn &amp; xóa sau 30 ngày giống các số hàng tuần.</p>
    <div class="form-group">
      <label>Tiêu đề truyện cười *</label>
      <input type="text" id="lmx-title" class="form-input" maxlength="120" placeholder="VD: Long MX đi thi Tiếng Anh..."/>
    </div>
    <div class="form-group">
      <label>Chuyên mục</label>
      <select id="lmx-cat" class="form-select" style="width:100%">
        <option value="Long MX Đặc Biệt">Long MX Đặc Biệt</option>
        <option value="Học đường">Học đường</option>
        <option value="Hỏi xoáy đáp xoay">Hỏi xoáy đáp xoay</option>
        <option value="Đời thường">Đời thường</option>
      </select>
    </div>
    <div class="form-group">
      <label>Nội dung truyện *</label>
      <textarea id="lmx-content" class="form-input" rows="5" maxlength="1500" placeholder="Nhập lời thoại hài hước của Long MX hoặc câu chuyện của lớp..."></textarea>
    </div>
    <div class="form-actions">
      <button type="button" class="btn-primary" onclick="submitLongMxJoke()"><i class="fas fa-paper-plane"></i> Đăng truyện ngay</button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitLongMxJoke() {
  const title = document.getElementById('lmx-title')?.value.trim() || '';
  const category = document.getElementById('lmx-cat')?.value || 'Long MX Đặc Biệt';
  const content = document.getElementById('lmx-content')?.value.trim() || '';
  if (!title || !content) {
    showToast('Vui lòng nhập đầy đủ tiêu đề và nội dung truyện!', 'warning');
    return;
  }
  try {
    const res = await apiCall('/api/entertainment', 'POST', { title, category, content });
    if (res.success) {
      closeModal();
      showToast('Đã đăng truyện lên góc Long MX!', 'success');
      await fetchLongMxJokes(true);
      renderEntertainmentPage();
      renderEntertainmentMiniWidget();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function toggleJokeHaha(id, reopenSpotlight = false) {
  if (!currentUser) {
    showToast('Hãy đăng nhập để thả Haha cho truyện cười!', 'info');
    return;
  }
  try {
    const res = await apiCall(`/api/entertainment/${id}/react`, 'POST');
    if (res.success) {
      await fetchLongMxJokes(true);
      renderEntertainmentPage();
      renderEntertainmentMiniWidget();
      if (reopenSpotlight) {
        const updated = cachedLongMxJokes.find(j => j.id === id);
        if (updated) openRandomJokeSpotlight();
      }
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteLongMxJoke(id) {
  const ok = await confirmDialog({
    title: 'Xóa truyện cười',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Bạn có chắc muốn xóa truyện cười này khỏi mục Giải trí Long MX?'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/entertainment/${id}`, 'DELETE');
    if (res.success) {
      showToast('Đã xóa truyện!', 'success');
      await fetchLongMxJokes(true);
      renderEntertainmentPage();
      renderEntertainmentMiniWidget();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function cleanupEntertainmentModule(clearDom = true) {
  stopEntertainmentCountdown();
  if (!clearDom) return;
  const jokesPane = document.getElementById('ent-pane-jokes');
  if (jokesPane) jokesPane.innerHTML = '';
  const youtubePane = document.getElementById('ent-pane-youtube');
  if (youtubePane) youtubePane.innerHTML = '';
  const gamesPane = document.getElementById('ent-pane-games');
  if (gamesPane && !activeGameSession) gamesPane.innerHTML = '';
  // Tuyệt đối giữ nguyên #ent-pane-music nếu có bài hát đang bật để nhạc không bị reset!
  const hasMusic = typeof activeTrackId !== 'undefined' && Boolean(activeTrackId);
  if (!hasMusic) {
    const musicPane = document.getElementById('ent-pane-music');
    if (musicPane) musicPane.innerHTML = '';
  }
}

// ===== MỤC YOUTUBE GIẢI TRÍ TRONG #page-entertainment =====
const ENT_YOUTUBE_CATEGORIES = [
  'Hài hước / Vlog',
  'Âm nhạc / MV',
  'Khoa học / Khám phá',
  'Game / Esport',
  'Học tập & Kỹ năng',
  'Thể thao / Giải trí'
];

function parseClientYouTubeId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : 'https://' + s);
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
    let id = '';
    if (host === 'youtu.be') {
      id = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else if (u.pathname.startsWith('/embed/') || u.pathname.startsWith('/shorts/') || u.pathname.startsWith('/live/')) {
        id = u.pathname.split('/')[2] || '';
      }
    }
    return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : '';
  } catch {
    return '';
  }
}

function pauseMusicBeforeYoutubePlay() {
  if (typeof isMusicPlaying !== 'undefined' && isMusicPlaying && typeof togglePlayPauseMusic === 'function') {
    togglePlayPauseMusic();
  }
}

function renderEntYoutubeSection() {
  const activeVid = activeEntYoutubeId === '__quick__'
    ? quickEntYoutubeWatch
    : (cachedEntYoutubeVideos.find(v => v.id === activeEntYoutubeId) || null);
  const existingQ = document.getElementById('ent-yt-search-input')?.value || '';
  const quickRaw = document.getElementById('ent-yt-quick-input')?.value || '';

  const stageHtml = activeVid ? `
    <div class="ent-yt-stage">
      <div class="video-iframe-wrap">
        <iframe src="https://www.youtube.com/embed/${escapeHtml(activeVid.youtubeId)}?autoplay=1&rel=0"
          title="${escapeHtml(activeVid.title || 'YouTube Giải Trí')}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen></iframe>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-top:14px">
        <div style="flex:1;min-width:220px">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <span class="badge" style="background:rgba(239,68,68,0.28);color:#FECACA"><i class="fab fa-youtube"></i> ${escapeHtml(activeVid.category || 'YouTube Giải Trí')}</span>
            <span class="badge" style="background:rgba(255,255,255,0.16);color:#fff">${escapeHtml(activeVid.channelOrAuthor || 'YouTube')}</span>
          </div>
          <h3 style="font-size:18px;font-weight:800;color:#fff;margin-bottom:4px">${escapeHtml(activeVid.title || 'Đang phát video YouTube')}</h3>
          ${activeVid.addedByName ? `<div style="font-size:12.5px;color:#CBD5E1">Chia sẻ bởi <strong>${escapeHtml(activeVid.addedByName)}</strong></div>` : ''}
          ${activeVid.note ? `<p style="font-size:13px;color:#E2E8F0;margin-top:6px;line-height:1.5">${escapeHtml(activeVid.note)}</p>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${activeVid.id !== '__quick__' ? `
            <button type="button" class="btn-sm" style="background:${activeVid.hasLiked ? '#E11D48' : 'rgba(255,255,255,0.15)'};color:#fff;border:none;padding:8px 12px;border-radius:10px;cursor:pointer;font-weight:700" onclick="toggleEntYoutubeLike('${escapeHtml(activeVid.id)}')">
              ${rmIcon('heart', 14)} Thích (${activeVid.likeCount || 0})
            </button>
          ` : `
            <button type="button" class="btn-sm" style="background:#2563EB;color:#fff;border:none;padding:8px 12px;border-radius:10px;cursor:pointer;font-weight:700" onclick="openAddEntYoutubeModal('${escapeHtml(activeVid.youtubeUrl || '')}')">
              <i class="fas fa-bookmark"></i> Lưu lên Góc Chung
            </button>
          `}
          <a href="${escapeHtml(activeVid.youtubeUrl || `https://www.youtube.com/watch?v=${activeVid.youtubeId}`)}" target="_blank" rel="noopener noreferrer" class="btn-sm" style="background:#EF4444;color:#fff;text-decoration:none;padding:8px 12px;border-radius:10px;font-weight:700;display:inline-flex;align-items:center;gap:6px">
            <i class="fab fa-youtube"></i> Mở YouTube
          </a>
          <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.16);color:#fff;border:none;padding:8px 12px;border-radius:10px;cursor:pointer;font-weight:700" onclick="closeEntYoutubePlayer()">
            <i class="fas fa-times"></i> Đóng (Tiết kiệm RAM)
          </button>
        </div>
      </div>
    </div>
  ` : '';

  return `
    <div class="ent-yt-quick-bar">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div>
          <strong style="font-size:15px"><i class="fab fa-youtube" style="color:#EF4444"></i> Xem YouTube Trực Tiếp (Không Rời Web)</strong>
          <div class="text-muted" style="font-size:12px">Dán link YouTube (Watch, Shorts, youtu.be) hoặc mã Video ID để phát ngay, hoặc tìm &amp; lưu video hay cho cả lớp cùng xem!</div>
        </div>
        ${currentUser ? `
          <button type="button" class="btn-primary btn-sm" style="background:#EF4444;border-color:#DC2626" onclick="openAddEntYoutubeModal()">
            <i class="fas fa-plus"></i> Chia sẻ Video YouTube
          </button>
        ` : `
          <button type="button" class="btn-primary btn-sm" onclick="openQuickAuthTab('login')">
            <i class="fas fa-sign-in-alt"></i> Đăng nhập để lưu Video
          </button>
        `}
      </div>
      <div class="ent-yt-quick-row">
        <input type="text" id="ent-yt-quick-input" class="form-input" style="flex:1;min-width:220px"
          placeholder="Dán link YouTube (https://youtube.com/watch?v=... / shorts / youtu.be) hoặc từ khóa..."
          value="${escapeHtml(quickRaw)}" onkeydown="if(event.key==='Enter') playQuickEntYoutubeUrl()"/>
        <button type="button" class="btn-primary btn-sm" style="background:#DC2626;border:none" onclick="playQuickEntYoutubeUrl()">
          <i class="fas fa-play"></i> Phát ngay tại đây
        </button>
        <button type="button" class="btn-secondary btn-sm" onclick="searchEntYoutubeExternal()" title="Tìm từ khóa trên YouTube để lấy link">
          <i class="fas fa-search"></i> Tìm trên YouTube
        </button>
      </div>
    </div>

    ${stageHtml}

    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
      <div class="subject-pill-bar" style="margin-bottom:0">
        <button type="button" class="subject-pill ${activeEntYoutubeCategory === '' ? 'active' : ''}" onclick="setEntYoutubeCatFilter('')">
          ${rmIcon('videos', 13)} Tất cả (${cachedEntYoutubeVideos.length})
        </button>
        ${ENT_YOUTUBE_CATEGORIES.map(c => `
          <button type="button" class="subject-pill ${activeEntYoutubeCategory === c ? 'active' : ''}" onclick="setEntYoutubeCatFilter('${escapeHtml(c)}')">
            ${escapeHtml(c)}
          </button>
        `).join('')}
      </div>
      <input type="text" id="ent-yt-search-input" class="form-input" style="max-width:240px;padding:7px 12px"
        placeholder="Tìm video YouTube đã lưu..." value="${escapeHtml(existingQ)}" oninput="filterEntYoutubeGrid()"/>
    </div>

    <div id="ent-yt-grid-wrap">${buildEntYoutubeGridHtml()}</div>
  `;
}

function getFilteredEntYoutubeVideos() {
  const q = (document.getElementById('ent-yt-search-input')?.value || '').trim().toLowerCase();
  return cachedEntYoutubeVideos.filter(v => {
    if (activeEntYoutubeCategory && v.category !== activeEntYoutubeCategory) return false;
    if (q) {
      const hay = `${v.title || ''} ${v.category || ''} ${v.channelOrAuthor || ''} ${v.addedByName || ''} ${v.note || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function buildEntYoutubeGridHtml() {
  const list = getFilteredEntYoutubeVideos();
  if (!list.length) {
    return `
      <div class="empty-state">
        ${rmIconBadge('videos', 'coral', 28)}
        <p>Chưa có video YouTube nào được lưu trong danh mục này. Bạn có thể dán link vào ô phía trên để xem ngay hoặc bấm <strong>"Chia sẻ Video YouTube"</strong>!</p>
      </div>
    `;
  }

  const staff = isStaff();
  const myUid = currentUser?.uid;

  return `<div class="ent-yt-grid">` + list.map(v => {
    const isPlaying = activeEntYoutubeId === v.id;
    const canDelete = staff || (myUid && v.addedByUid === myUid);
    const thumb = `https://i.ytimg.com/vi/${escapeHtml(v.youtubeId)}/hqdefault.jpg`;
    return `
      <div class="ent-yt-card ${isPlaying ? 'active' : ''}">
        <div class="ent-yt-thumb-box" onclick="selectEntYoutubeVideo('${escapeHtml(v.id)}')">
          <img src="${thumb}" alt="${escapeHtml(v.title)}" loading="lazy" decoding="async"/>
          <div class="ent-yt-play-badge">
            <span class="ent-yt-play-circle"><i class="fas ${isPlaying ? 'fa-volume-up' : 'fa-play'}"></i></span>
          </div>
        </div>
        <div class="ent-yt-card-body">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <span class="badge badge-danger" style="font-size:10.5px"><i class="fab fa-youtube"></i> ${escapeHtml(v.category || 'Giải trí')}</span>
            <small class="text-muted" style="font-size:11px">${escapeHtml(v.channelOrAuthor || 'YouTube')}</small>
          </div>
          <div class="ent-yt-card-title">${escapeHtml(v.title)}</div>
          ${v.note ? `<div class="text-muted" style="font-size:12px;line-height:1.4">${escapeHtml(v.note)}</div>` : ''}
          <div class="ent-yt-card-foot">
            <div style="display:flex;gap:6px;align-items:center">
              <button type="button" class="btn-primary btn-sm" style="background:#EF4444;border:none;padding:4px 10px" onclick="selectEntYoutubeVideo('${escapeHtml(v.id)}')">
                <i class="fas fa-play"></i> ${isPlaying ? 'Đang xem' : 'Xem ngay'}
              </button>
              <button type="button" class="joke-react-btn ${v.hasLiked ? 'reacted' : ''}" onclick="toggleEntYoutubeLike('${escapeHtml(v.id)}')">
                ${rmIcon('heart', 12)} ${v.likeCount || 0}
              </button>
            </div>
            <div style="display:flex;gap:6px;align-items:center">
              <small class="text-muted" style="font-size:11px">${escapeHtml(v.addedByName || 'Thành viên')}</small>
              ${canDelete ? `<button type="button" class="btn-icon" title="Xóa video" onclick="deleteEntYoutubeVideo('${escapeHtml(v.id)}')"><i class="fas fa-trash" style="color:var(--danger)"></i></button>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('') + `</div>`;
}

function playQuickEntYoutubeUrl() {
  const inputEl = document.getElementById('ent-yt-quick-input');
  const raw = inputEl?.value.trim() || '';
  if (!raw) {
    showToast('Vui lòng dán link YouTube hoặc mã ID video cần xem!', 'warning');
    return;
  }
  const ytId = parseClientYouTubeId(raw);
  if (!ytId) {
    // Nếu người dùng gõ từ khóa tìm kiếm thay vì URL, gợi ý tìm trên YouTube
    showToast('Chưa nhận diện được link/ID YouTube! Bấm "Tìm trên YouTube" để tìm rồi dán link vào nhé.', 'info');
    return;
  }
  pauseMusicBeforeYoutubePlay();
  quickEntYoutubeWatch = {
    id: '__quick__',
    youtubeId: ytId,
    youtubeUrl: `https://www.youtube.com/watch?v=${ytId}`,
    title: 'Đang phát Video YouTube theo link nhanh',
    category: 'Phát nhanh',
    channelOrAuthor: 'YouTube Player'
  };
  activeEntYoutubeId = '__quick__';
  renderEntertainmentPage();
}

function searchEntYoutubeExternal() {
  const q = document.getElementById('ent-yt-quick-input')?.value.trim() || '';
  const url = q
    ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
    : 'https://www.youtube.com';
  window.open(url, '_blank', 'noopener,noreferrer');
}

function selectEntYoutubeVideo(vidId) {
  pauseMusicBeforeYoutubePlay();
  activeEntYoutubeId = vidId;
  renderEntertainmentPage();
  document.querySelector('.ent-yt-stage')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeEntYoutubePlayer() {
  activeEntYoutubeId = '';
  quickEntYoutubeWatch = null;
  renderEntertainmentPage();
}

function setEntYoutubeCatFilter(cat) {
  activeEntYoutubeCategory = cat;
  renderEntertainmentPage();
}

function filterEntYoutubeGrid() {
  const gridWrap = document.getElementById('ent-yt-grid-wrap');
  if (gridWrap) gridWrap.innerHTML = buildEntYoutubeGridHtml();
}

function openAddEntYoutubeModal(prefillUrl = '') {
  if (!currentUser) {
    showToast('Vui lòng đăng nhập để chia sẻ video YouTube!', 'info');
    return;
  }
  const urlVal = prefillUrl || document.getElementById('ent-yt-quick-input')?.value.trim() || '';
  openModal(`
    <div class="modal-title"><i class="fab fa-youtube" style="color:#EF4444"></i> Thêm Video YouTube Giải Trí</div>
    <div class="form-group">
      <label>Tiêu đề video *</label>
      <input type="text" id="ent-yt-title" class="form-input" maxlength="140" placeholder="VD: Video hài học đường / Nhạc chill cuối tuần / Khoa học vui..."/>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Chuyên mục</label>
        <select id="ent-yt-cat" class="form-select" style="width:100%">
          ${ENT_YOUTUBE_CATEGORIES.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Kênh YouTube / Tác giả</label>
        <input type="text" id="ent-yt-channel" class="form-input" maxlength="80" placeholder="VD: Kurzgesagt, VTV, Khoai Lang Thang..."/>
      </div>
    </div>
    <div class="form-group">
      <label>Link YouTube * (Watch, Shorts, youtu.be hoặc ID)</label>
      <input type="text" id="ent-yt-url" class="form-input" value="${escapeHtml(urlVal)}" placeholder="https://www.youtube.com/watch?v=..."/>
    </div>
    <div class="form-group">
      <label>Ghi chú ngắn (tuỳ chọn)</label>
      <textarea id="ent-yt-note" class="form-input" rows="2" maxlength="400" placeholder="Giới thiệu nhanh lý do video này thú vị..."></textarea>
    </div>
    <div class="form-actions">
      <button type="button" class="btn-primary" style="background:#EF4444;border:none" onclick="submitEntYoutubeVideo()"><i class="fas fa-paper-plane"></i> Đăng lên Giải trí</button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitEntYoutubeVideo() {
  const title = document.getElementById('ent-yt-title')?.value.trim() || '';
  const category = document.getElementById('ent-yt-cat')?.value || 'Hài hước / Vlog';
  const channelOrAuthor = document.getElementById('ent-yt-channel')?.value.trim() || '';
  const youtubeUrl = document.getElementById('ent-yt-url')?.value.trim() || '';
  const note = document.getElementById('ent-yt-note')?.value.trim() || '';

  if (!title || !youtubeUrl) {
    showToast('Vui lòng nhập đầy đủ Tiêu đề và Link YouTube!', 'warning');
    return;
  }
  try {
    const res = await apiCall('/api/entertainment/youtube', 'POST', { title, category, channelOrAuthor, youtubeUrl, note });
    if (res.success && res.video) {
      closeModal();
      showToast('Đã chia sẻ video YouTube lên mục Giải trí!', 'success');
      await fetchEntYoutubeVideos(true);
      activeEntYoutubeId = res.video.id;
      activeEntertainmentTab = 'youtube';
      renderEntertainmentPage();
    } else {
      showToast('Lỗi: ' + (res.message || 'Không thể lưu video!'), 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function toggleEntYoutubeLike(id) {
  if (!currentUser) {
    showToast('Hãy đăng nhập để thích video này!', 'info');
    return;
  }
  try {
    const res = await apiCall(`/api/entertainment/youtube/${id}/like`, 'POST');
    if (res.success) {
      await fetchEntYoutubeVideos(true);
      renderEntertainmentPage();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteEntYoutubeVideo(id) {
  const ok = await confirmDialog({
    title: 'Xóa video YouTube',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Bạn có chắc muốn xóa video này khỏi Góc YouTube Giải trí?'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/entertainment/youtube/${id}`, 'DELETE');
    if (res.success) {
      if (activeEntYoutubeId === id) activeEntYoutubeId = '';
      showToast('Đã xóa video khỏi góc Giải trí!', 'success');
      await fetchEntYoutubeVideos(true);
      renderEntertainmentPage();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}
