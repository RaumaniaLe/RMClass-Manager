// entertainment.js — Khung Giải Trí: Long MX (Auto Weekly + 30d TTL) & 13 Minigame Trong Tuần Random Mỗi Ngày — V.1.5.1

let cachedLongMxJokes = [];
let cachedEntSchedule = null;
let cachedMinigameData = null; // { status, games }
let activeJokeCategory = '';
let activeMinigameGroup = 'all'; // 'all' | 'today' | 'tn' | 'xh' | 'tech' | 'art'
let activeMiniJokeIndex = 0;
let activeEntertainmentTab = 'jokes'; // 'jokes' | 'music' | 'games'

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
          <h3 style="color:#BF360C;font-size:17px">${rmIcon('jokes', 18)} Giải Trí — Truyện Cười Long MX</h3>
          ${wkBadge}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn-secondary btn-sm" style="border-color:#FF8F00;color:#E65100" onclick="nextMiniLongMxJoke()">
            <i class="fas fa-dice"></i> Số khác
          </button>
          <button type="button" class="btn-secondary btn-sm" style="border-color:#00897B;color:#00695C" onclick="openEntertainmentMusicTab()">
            <i class="fas fa-music"></i> Nghe nhạc
          </button>
          <button type="button" class="btn-secondary btn-sm" style="border-color:#1565C0;color:#0D47A1" onclick="openEntertainmentGamesTab()">
            <i class="fas fa-gamepad"></i> 13 Minigame
          </button>
          <button type="button" class="btn-primary btn-sm" style="background:linear-gradient(135deg,#FF6F00,#D81B60);border:none" onclick="navigateTo('entertainment')">
            <i class="fas fa-laugh-squint"></i> Vào Giải trí
          </button>
        </div>
      </div>
      <div class="entertainment-mini-preview">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
          <div style="font-weight:800;color:#E65100">${rmIcon('jokes', 16)} ${escapeHtml(joke.title)}</div>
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
      <div id="ent-pane-games" class="hidden"></div>
    </div>
  `;
  return document.getElementById('ent-shell-root');
}

function syncEntertainmentTabVisibility() {
  const jokesPane = document.getElementById('ent-pane-jokes');
  const musicPane = document.getElementById('ent-pane-music');
  const gamesPane = document.getElementById('ent-pane-games');
  if (jokesPane) jokesPane.classList.toggle('hidden', activeEntertainmentTab !== 'jokes');
  if (musicPane) musicPane.classList.toggle('hidden', activeEntertainmentTab !== 'music');
  if (gamesPane) gamesPane.classList.toggle('hidden', activeEntertainmentTab !== 'games');
}

function updateEntertainmentHero() {
  const heroWrap = document.getElementById('ent-hero-wrap');
  if (!heroWrap) return;

  const musicCount = typeof getAllMusicTracks === 'function' ? getAllMusicTracks().length : 0;
  const st = cachedMinigameData?.status || {};
  const openCount = st.openCount || (Array.isArray(st.todayGameIds) ? st.todayGameIds.length : 6);

  heroWrap.innerHTML = `
    <div class="longmx-hero">
      <div>
        <div class="release-banner-badge" style="margin-bottom:8px">GIẢI TRÍ • NHẠC HỌC ĐƯỜNG • 13 MINIGAME • V.1.6.1</div>
        <h2 style="font-size:26px;font-weight:800;margin-bottom:4px">${rmIcon('jokes', 24)} Long MX, ${rmIcon('music', 24)} Nhạc Học Đường &amp; ${rmIcon('games', 24)} 13 Minigame</h2>
        <p style="font-size:13.5px;opacity:0.93">Truyện cười Long MX tự động hàng tuần (xóa sau 30 ngày) • Nghe nhạc không reset khi đổi trang • 13 Minigame mở cả tuần (Random ${openCount} môn mỗi ngày)!</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-sm"
          style="background:${activeEntertainmentTab === 'jokes' ? '#FFF8E1' : 'rgba(255,255,255,0.18)'};color:${activeEntertainmentTab === 'jokes' ? '#BF360C' : 'white'};font-weight:800;border:1px solid rgba(255,255,255,0.45);padding:9px 14px;border-radius:10px;cursor:pointer"
          onclick="switchEntertainmentTab('jokes')">
          ${rmIcon('jokes', 14)} Long MX (${cachedLongMxJokes.length})
        </button>
        <button type="button" class="btn-sm"
          style="background:${activeEntertainmentTab === 'music' ? '#FFF8E1' : 'rgba(255,255,255,0.18)'};color:${activeEntertainmentTab === 'music' ? '#00695C' : 'white'};font-weight:800;border:1px solid rgba(255,255,255,0.45);padding:9px 14px;border-radius:10px;cursor:pointer"
          onclick="switchEntertainmentTab('music')">
          ${rmIcon('music', 14)} Nghe nhạc (${musicCount})
        </button>
        <button type="button" class="btn-sm"
          style="background:${activeEntertainmentTab === 'games' ? '#FFF8E1' : 'rgba(255,255,255,0.18)'};color:${activeEntertainmentTab === 'games' ? '#0D47A1' : 'white'};font-weight:800;border:1px solid rgba(255,255,255,0.45);padding:9px 14px;border-radius:10px;cursor:pointer"
          onclick="switchEntertainmentTab('games')">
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
    container.innerHTML = `<div class="empty-state">${rmIconBadge('jokes', 'coral', 26)}<p>Đang mở góc Giải trí, Nhạc học đường &amp; 13 Minigame...</p></div>`;
  } else {
    // Hiển thị tức thì vỏ sẵn có, KHÔNG xóa iframe nhạc đang chạy!
    ensureEntertainmentShell();
    syncEntertainmentTabVisibility();
    updateEntertainmentHero();
  }

  await Promise.all([
    fetchLongMxJokes(true),
    fetchMinigameStatus(true),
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
  const gamesPane = document.getElementById('ent-pane-games');

  if (activeEntertainmentTab === 'games' && gamesPane) {
    gamesPane.innerHTML = renderWeekendMinigamesSection();
  } else if (activeEntertainmentTab === 'music' && typeof refreshMusicPaneView === 'function') {
    refreshMusicPaneView();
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
                  <span class="badge" style="background:white;color:${theme.color};border:1px solid ${theme.border}">${escapeHtml(g.subject || theme.badge)}</span>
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

      <div style="height:8px;background:#E2E8F0;border-radius:999px;overflow:hidden;margin:12px 0 16px">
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
    <div style="background:linear-gradient(155deg,#FFFDF2,#FFF4D4);border:1.5px solid #FFD54F;border-radius:12px;padding:16px">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        ${j.issueNumber ? `<span class="badge badge-primary">${rmIcon('semester', 12)} Số #${j.issueNumber}</span>` : ''}
        <span class="badge badge-warning">${escapeHtml(j.category)}</span>
        <span class="badge">${rmIcon('clock', 12)} Tự xóa sau ${j.daysLeft ?? 30} ngày</span>
      </div>
      <div style="font-size:17px;font-weight:800;color:#BF360C;margin-bottom:10px">${rmIcon('jokes', 18)} ${escapeHtml(j.title)}</div>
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
  const gamesPane = document.getElementById('ent-pane-games');
  if (gamesPane && !activeGameSession) gamesPane.innerHTML = '';
  // Tuyệt đối giữ nguyên #ent-pane-music nếu có bài hát đang bật để nhạc không bị reset!
  const hasMusic = typeof activeTrackId !== 'undefined' && Boolean(activeTrackId);
  if (!hasMusic) {
    const musicPane = document.getElementById('ent-pane-music');
    if (musicPane) musicPane.innerHTML = '';
  }
}
