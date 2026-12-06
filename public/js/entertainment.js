// entertainment.js — Khung Giải Trí & Trang Truyện Cười Long MX (1.3.0)

let cachedLongMxJokes = [];
let activeJokeCategory = '';
let activeMiniJokeIndex = 0;

async function fetchLongMxJokes(force = false) {
  if (!force && cachedLongMxJokes.length > 0) return cachedLongMxJokes;
  try {
    const res = await apiCall('/api/entertainment');
    if (res.success && Array.isArray(res.jokes)) {
      cachedLongMxJokes = res.jokes;
    }
  } catch (err) {
    console.error('fetchLongMxJokes error:', err);
  }
  return cachedLongMxJokes;
}

async function renderEntertainmentMiniWidget() {
  const container = document.getElementById('entertainment-mini-widget');
  if (!container) return;

  const jokes = await fetchLongMxJokes();
  if (!jokes || jokes.length === 0) {
    container.innerHTML = '';
    return;
  }

  const joke = jokes[activeMiniJokeIndex % jokes.length];
  container.innerHTML = `
    <div class="entertainment-mini-card">
      <div class="honor-header" style="margin-bottom:8px">
        <h3 style="color:#BF360C;font-size:17px">🎭 Giải Trí — Truyện Cười Long MX</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn-secondary btn-sm" style="border-color:#FF8F00;color:#E65100" onclick="nextMiniLongMxJoke()">
            <i class="fas fa-dice"></i> Truyện khác
          </button>
          <button type="button" class="btn-primary btn-sm" style="background:linear-gradient(135deg,#FF6F00,#D81B60);border:none" onclick="navigateTo('entertainment')">
            <i class="fas fa-laugh-squint"></i> Vào trang Long MX
          </button>
        </div>
      </div>
      <div class="entertainment-mini-preview">
        <div style="font-weight:800;color:#E65100;margin-bottom:4px">😂 ${escapeHtml(joke.title)}</div>
        <div>${escapeHtml(joke.content)}</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--text-secondary);flex-wrap:wrap;gap:8px">
        <span>Chủ đề: <strong>${escapeHtml(joke.category)}</strong> • Tác giả: ${escapeHtml(joke.authorName || 'Long MX')}</span>
        <span>😂 ${joke.hahaCount || 0} lượt Haha</span>
      </div>
    </div>
  `;
}

function nextMiniLongMxJoke() {
  if (cachedLongMxJokes.length <= 1) return;
  activeMiniJokeIndex = (activeMiniJokeIndex + 1) % cachedLongMxJokes.length;
  renderEntertainmentMiniWidget();
}

async function initEntertainmentPage() {
  const container = document.getElementById('entertainment-content');
  if (!container) return;
  container.innerHTML = `<div class="empty-state"><span>⏳</span><p>Đang mở kho Truyện Cười Long MX...</p></div>`;
  await fetchLongMxJokes(true);
  renderEntertainmentPage();
}

function setJokeCategoryFilter(cat) {
  activeJokeCategory = cat;
  renderEntertainmentPage();
}

function renderEntertainmentPage() {
  const container = document.getElementById('entertainment-content');
  if (!container) return;

  const categories = ['', 'Long MX Đặc Biệt', 'Học đường', 'Hỏi xoáy đáp xoay', 'Đời thường'];
  const list = cachedLongMxJokes.filter(j => !activeJokeCategory || j.category === activeJokeCategory);
  const staff = isStaff();
  const myUid = currentUser?.uid;

  container.innerHTML = `
    <div class="longmx-hero">
      <div>
        <div class="release-banner-badge" style="margin-bottom:8px">🎭 GÓC GIẢI TRÍ HỌC ĐƯỜNG • LONG MX</div>
        <h2 style="font-size:26px;font-weight:800;margin-bottom:4px">😂 Truyện Cười Long MX</h2>
        <p style="font-size:13.5px;opacity:0.93">Xả stress sau giờ kiểm tra căng thẳng với tuyển tập truyện cười Long MX &amp; đóng góp từ cả lớp!</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-sm" style="background:#FFF8E1;color:#BF360C;font-weight:800;border:none;padding:9px 14px;border-radius:10px;cursor:pointer" onclick="openRandomJokeSpotlight()">
          <i class="fas fa-dice"></i> Kể ngẫu nhiên
        </button>
        ${currentUser ? `
          <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.45);padding:9px 14px;border-radius:10px;cursor:pointer" onclick="openCreateLongMxJokeModal()">
            <i class="fas fa-plus"></i> Đóng góp truyện
          </button>
        ` : `
          <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;font-weight:700;border:1px solid rgba(255,255,255,0.45);padding:9px 14px;border-radius:10px;cursor:pointer" onclick="openQuickAuthTab('login')">
            <i class="fas fa-sign-in-alt"></i> Đăng nhập để góp truyện
          </button>
        `}
      </div>
    </div>

    <div class="subject-pill-bar">
      ${categories.map(cat => `
        <button type="button" class="subject-pill ${activeJokeCategory === cat ? 'active' : ''}" onclick="setJokeCategoryFilter('${escapeHtml(cat)}')">
          ${cat ? escapeHtml(cat) : '📚 Tất cả (' + cachedLongMxJokes.length + ')'}
        </button>
      `).join('')}
    </div>

    ${list.length === 0 ? `<div class="empty-state"><span>😄</span><p>Chưa có truyện nào trong mục này.</p></div>` : `
      <div class="jokes-grid">
        ${list.map(j => {
          const canDelete = !j.builtin && currentUser && (staff || j.authorUid === myUid);
          return `
            <div class="joke-card">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px">
                  <span class="badge badge-warning">${escapeHtml(j.category || 'Long MX Đặc Biệt')}</span>
                  ${canDelete ? `<button class="btn-icon" title="Xóa truyện" onclick="deleteLongMxJoke('${j.id}')"><i class="fas fa-trash" style="color:var(--danger);font-size:12px"></i></button>` : ''}
                </div>
                <div class="joke-title">😂 ${escapeHtml(j.title)}</div>
                <div class="joke-body">${escapeHtml(j.content)}</div>
              </div>
              <div class="joke-footer">
                <span class="text-muted">✍️ ${escapeHtml(j.authorName || 'Long MX')}</span>
                <button type="button" class="joke-react-btn ${j.hasReacted ? 'reacted' : ''}" onclick="toggleJokeHaha('${j.id}')">
                  😂 Haha (${j.hahaCount || 0})
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;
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
      <div style="margin-bottom:8px"><span class="badge badge-warning">${escapeHtml(j.category)}</span></div>
      <div style="font-size:17px;font-weight:800;color:#BF360C;margin-bottom:10px">😂 ${escapeHtml(j.title)}</div>
      <div style="font-size:14.5px;line-height:1.65;color:var(--text);white-space:pre-line">${escapeHtml(j.content)}</div>
    </div>
    <div class="form-actions" style="justify-content:space-between">
      <button type="button" class="joke-react-btn ${j.hasReacted ? 'reacted' : ''}" onclick="toggleJokeHaha('${j.id}', true)">
        😂 Haha (${j.hahaCount || 0})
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
    <p class="text-muted" style="margin-bottom:12px">Chia sẻ câu chuyện hài hước văn minh cùng thầy cô &amp; bạn bè trong lớp!</p>
    <div class="form-group">
      <label>Tiêu đề truyện cười *</label>
      <input type="text" id="lmx-title" class="form-input" maxlength="120" placeholder="VD: Long MX đi thi Tiếng Anh..."/>
    </div>
    <div class="form-group">
      <label>Chuyên mục</label>
      <select id="lmx-cat" class="form-select" style="width:100%">
        <option value="Long MX Đặc Biệt">🌟 Long MX Đặc Biệt</option>
        <option value="Học đường">🏫 Học đường</option>
        <option value="Hỏi xoáy đáp xoay">⚡ Hỏi xoáy đáp xoay</option>
        <option value="Đời thường">😊 Đời thường</option>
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
      showToast('Đã đăng truyện lên góc Long MX! 😂', 'success');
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
