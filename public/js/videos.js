// videos.js — Video Bài Giảng Hay từ YouTube (Admin & Người dùng đóng góp) — Release 1.4.4

let cachedLectureVideos = [];
let activeLectureVideoId = '';
let activeVideoSubjectFilter = '';
let activeVideoSourceFilter = ''; // '' | 'recommended' | 'community'

const LECTURE_SUBJECTS = [
  'Công nghệ',
  'GDCD',
  'Khác',
  'Khoa học tự nhiên',
  'Kỹ năng học tập',
  'Lịch sử & Địa lý',
  'Ngữ văn',
  'Tiếng Anh',
  'Tin học',
  'Toán học'
];

const LECTURE_GRADES = ['Chung / THCS', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'];

async function fetchLectureVideos(force = false) {
  if (!force && cachedLectureVideos.length > 0) return cachedLectureVideos;
  try {
    const res = await apiCall('/api/lectures');
    if (res.success && Array.isArray(res.videos)) {
      cachedLectureVideos = res.videos;
    }
  } catch (err) {
    console.error('fetchLectureVideos error:', err);
  }
  return cachedLectureVideos;
}

async function initVideosPage() {
  const wrap = document.getElementById('videos-content');
  if (!wrap) return;
  wrap.innerHTML = `<div class="empty-state">${rmIconBadge('videos', 'coral', 26)}<p>Đang tải kho Video Bài Giảng Hay...</p></div>`;
  await fetchLectureVideos(true);
  if (!activeLectureVideoId && cachedLectureVideos.length > 0) {
    activeLectureVideoId = cachedLectureVideos[0].id;
  }
  renderVideosShell();
}

function getFilteredLectureVideos() {
  const q = (document.getElementById('vid-search-input')?.value || '').trim().toLowerCase();
  const list = cachedLectureVideos.filter(v => {
    if (activeVideoSubjectFilter && v.subject !== activeVideoSubjectFilter) return false;
    if (activeVideoSourceFilter === 'recommended' && !v.isRecommended) return false;
    if (activeVideoSourceFilter === 'community' && v.isRecommended) return false;
    if (q) {
      const hay = `${v.title || ''} ${v.subject || ''} ${v.gradeLevel || ''} ${v.teacherOrChannel || ''} ${v.addedByName || ''} ${v.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return list.sort((a, b) => compareTextAZ(a?.title || '', b?.title || ''));
}

function renderVideosShell() {
  const wrap = document.getElementById('videos-content');
  if (!wrap) return;

  const activeVid = cachedLectureVideos.find(v => v.id === activeLectureVideoId) || null;
  const recCount = cachedLectureVideos.filter(v => v.isRecommended).length;
  const comCount = cachedLectureVideos.length - recCount;
  const existingQ = document.getElementById('vid-search-input')?.value || '';

  wrap.innerHTML = `
    <div id="video-stage-wrap">${renderActiveVideoStageHtml(activeVid)}</div>

    <div class="admin-section" style="margin-bottom:16px">
      <div class="admin-section-header" style="margin-bottom:10px">
        <div class="subject-pill-bar" style="margin-bottom:0">
          <button type="button" class="subject-pill ${activeVideoSourceFilter === '' ? 'active' : ''}" onclick="setVideoSourceFilter('')">
            ${rmIcon('videos', 13)} Tất cả (${cachedLectureVideos.length})
          </button>
          <button type="button" class="subject-pill ${activeVideoSourceFilter === 'recommended' ? 'active' : ''}" onclick="setVideoSourceFilter('recommended')">
            ${rmIcon('crown', 13)} Admin &amp; GV đề xuất (${recCount})
          </button>
          <button type="button" class="subject-pill ${activeVideoSourceFilter === 'community' ? 'active' : ''}" onclick="setVideoSourceFilter('community')">
            ${rmIcon('users', 13)} Thành viên chia sẻ (${comCount})
          </button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="vid-subject-filter" class="form-select" onchange="setVideoSubjectFilter(this.value)">
            <option value="">Tất cả môn học</option>
            ${LECTURE_SUBJECTS.map(s => `<option value="${escapeHtml(s)}" ${activeVideoSubjectFilter === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
          </select>
          <input type="text" id="vid-search-input" class="form-input" style="max-width:230px;padding:7px 12px"
            placeholder="Tìm bài giảng, môn, giáo viên..." value="${escapeHtml(existingQ)}" oninput="filterLectureVideosGrid()"/>
        </div>
      </div>
    </div>

    <div id="videos-grid-wrap"></div>
  `;

  filterLectureVideosGrid();
}

function renderActiveVideoStageHtml(v) {
  if (!v) return '';
  return `
    <div class="video-player-stage">
      <div class="video-iframe-wrap">
        <iframe src="https://www.youtube.com/embed/${escapeHtml(v.youtubeId)}?rel=0"
          title="${escapeHtml(v.title)}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen></iframe>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-top:14px">
        <div style="flex:1;min-width:220px">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <span class="badge" style="background:rgba(255,255,255,0.18);color:#fff">${escapeHtml(v.subject)}</span>
            <span class="badge" style="background:rgba(59,130,246,0.35);color:#DBEAFE">${escapeHtml(v.gradeLevel || 'Chung')}</span>
            ${v.isRecommended ? `<span class="badge" style="background:#F59E0B;color:#111827">${rmIcon('star', 12)} Đề xuất GV/Admin</span>` : ''}
          </div>
          <h3 style="font-size:18px;font-weight:800;color:#fff;margin-bottom:4px">${escapeHtml(v.title)}</h3>
          <div style="font-size:12.5px;color:#CBD5E1">
            ${escapeHtml(v.teacherOrChannel || 'YouTube')} • Đăng bởi <strong>${escapeHtml(v.addedByName || 'Thành viên')}</strong>
          </div>
          ${v.description ? `<p style="font-size:13px;color:#E2E8F0;margin-top:8px;line-height:1.5">${escapeHtml(v.description)}</p>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn-sm" style="background:${v.hasLiked ? '#E11D48' : 'rgba(255,255,255,0.15)'};color:#fff;border:none;padding:8px 12px;border-radius:10px;cursor:pointer;font-weight:700" onclick="toggleLectureVideoLike('${v.id}')">
            ${rmIcon('heart', 14)} Hữu ích (${v.likeCount || 0})
          </button>
          <a href="${escapeHtml(v.youtubeUrl)}" target="_blank" rel="noopener noreferrer" class="btn-sm" style="background:#EF4444;color:#fff;text-decoration:none;padding:8px 12px;border-radius:10px;font-weight:700;display:inline-flex;align-items:center;gap:6px">
            <i class="fab fa-youtube"></i> Mở YouTube
          </a>
        </div>
      </div>
    </div>
  `;
}

function filterLectureVideosGrid() {
  const gridWrap = document.getElementById('videos-grid-wrap');
  if (!gridWrap) return;

  const list = getFilteredLectureVideos();
  if (list.length === 0) {
    gridWrap.innerHTML = `
      <div class="empty-state">
        ${rmIconBadge('videos', 'coral', 28)}
        <p>Chưa có video bài giảng nào phù hợp. Hãy bấm "Thêm video YouTube" để chia sẻ bài giảng hay!</p>
        <button type="button" class="btn-primary mt-16" onclick="openAddLectureVideoModal()"><i class="fas fa-plus"></i> Thêm Video Bài Giảng</button>
      </div>
    `;
    return;
  }

  const staff = isStaff();
  const myUid = currentUser?.uid;

  gridWrap.innerHTML = `<div class="videos-grid">` + list.map(v => {
    const isPlaying = activeLectureVideoId === v.id;
    const canDelete = currentUser && (staff || v.addedByUid === myUid);
    return `
      <div class="video-card ${isPlaying ? 'playing' : ''}">
        <div>
          <div class="video-thumb-wrap" onclick="playLectureVideo('${v.id}')">
            <img src="${escapeHtml(v.thumbnailUrl || `https://img.youtube.com/vi/${escapeHtml(v.youtubeId)}/hqdefault.jpg`)}" alt="${escapeHtml(v.title)}" loading="lazy"/>
            <div class="video-play-overlay">
              <div class="video-play-circle">${rmIcon('play', 20)}</div>
            </div>
          </div>
          <div class="video-card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
              <div style="display:flex;gap:5px;flex-wrap:wrap">
                <span class="badge badge-primary">${escapeHtml(v.subject)}</span>
                <span class="badge">${escapeHtml(v.gradeLevel || 'Chung')}</span>
                ${v.isRecommended ? `<span class="badge badge-warning">${rmIcon('star', 11)} GV/Admin</span>` : ''}
              </div>
              ${canDelete ? `<button type="button" class="btn-icon" title="Xóa video" onclick="deleteLectureVideo('${v.id}')"><i class="fas fa-trash" style="color:var(--danger);font-size:12px"></i></button>` : ''}
            </div>
            <div style="font-weight:800;font-size:14.5px;color:var(--primary-dark);cursor:pointer;line-height:1.35" onclick="playLectureVideo('${v.id}')">
              ${escapeHtml(v.title)}
            </div>
            <div class="text-muted" style="font-size:12px">
              ${escapeHtml(v.teacherOrChannel || 'YouTube')} • Chia sẻ bởi ${escapeHtml(v.addedByName || 'Thành viên')}
            </div>
          </div>
        </div>
        <div style="padding:0 14px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px">
          <button type="button" class="btn-primary btn-sm" onclick="playLectureVideo('${v.id}')">
            ${rmIcon('play', 13)} ${isPlaying ? 'Đang phát' : 'Xem ngay'}
          </button>
          <button type="button" class="joke-react-btn ${v.hasLiked ? 'reacted' : ''}" onclick="toggleLectureVideoLike('${v.id}')">
            ${rmIcon('heart', 13)} ${v.likeCount || 0}
          </button>
        </div>
      </div>
    `;
  }).join('') + `</div>`;
}

function setVideoSourceFilter(val) {
  activeVideoSourceFilter = val;
  renderVideosShell();
}

function setVideoSubjectFilter(val) {
  activeVideoSubjectFilter = val;
  filterLectureVideosGrid();
}

function playLectureVideo(id) {
  activeLectureVideoId = id;
  const v = cachedLectureVideos.find(x => x.id === id);
  const stage = document.getElementById('video-stage-wrap');
  if (stage) {
    stage.innerHTML = renderActiveVideoStageHtml(v);
    stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  filterLectureVideosGrid();
}

function openAddLectureVideoModal() {
  if (!currentUser) {
    openQuickAuthTab('login');
    return;
  }
  openModal(`
    <div class="modal-title" style="color:#DC2626">${rmIcon('videos', 18)} Thêm Video Bài Giảng Hay (YouTube)</div>
    <p class="text-muted" style="margin-bottom:12px">
      Admin, Giáo viên và mọi thành viên có thể chia sẻ link video bài giảng YouTube hữu ích để cả lớp cùng học tập.
    </p>
    <div class="form-group">
      <label>Tiêu đề bài giảng *</label>
      <input type="text" id="vid-in-title" class="form-input" maxlength="140" placeholder="VD: Phương trình bậc hai & Hệ thức Vi-ét cực dễ hiểu"/>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Môn học</label>
        <select id="vid-in-subject" class="form-select" style="width:100%">
          ${LECTURE_SUBJECTS.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Khối / Cấp độ</label>
        <select id="vid-in-grade" class="form-select" style="width:100%">
          ${LECTURE_GRADES.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Link YouTube bài giảng *</label>
      <input type="url" id="vid-in-url" class="form-input" placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."/>
    </div>
    <div class="form-group">
      <label>Giáo viên / Kênh YouTube (tùy chọn)</label>
      <input type="text" id="vid-in-channel" class="form-input" maxlength="80" placeholder="VD: Thầy Quang / Tuyensinh247 / IELTS Face-Off..."/>
    </div>
    <div class="form-group">
      <label>Ghi chú / Tóm tắt nội dung (tùy chọn)</label>
      <textarea id="vid-in-desc" class="form-input" rows="2" maxlength="600" placeholder="Nội dung trọng tâm của video..."></textarea>
    </div>
    <div class="form-actions">
      <button type="button" class="btn-primary" onclick="submitLectureVideo()"><i class="fas fa-plus"></i> Đăng bài giảng</button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitLectureVideo() {
  const title = document.getElementById('vid-in-title')?.value.trim() || '';
  const subject = document.getElementById('vid-in-subject')?.value || 'Khác';
  const gradeLevel = document.getElementById('vid-in-grade')?.value || 'Chung / THCS';
  const youtubeUrl = document.getElementById('vid-in-url')?.value.trim() || '';
  const teacherOrChannel = document.getElementById('vid-in-channel')?.value.trim() || '';
  const description = document.getElementById('vid-in-desc')?.value.trim() || '';

  if (!title || !youtubeUrl) {
    showToast('Vui lòng nhập Tiêu đề bài giảng và Link YouTube!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/lectures', 'POST', {
      title,
      subject,
      gradeLevel,
      youtubeUrl,
      teacherOrChannel,
      description
    });
    if (res.success && res.video) {
      closeModal();
      showToast('Đã thêm video bài giảng lên kho học tập!', 'success');
      await fetchLectureVideos(true);
      activeLectureVideoId = res.video.id;
      renderVideosShell();
    } else {
      showToast('Lỗi: ' + (res.message || ''), 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function toggleLectureVideoLike(id) {
  if (!currentUser) return;
  try {
    const res = await apiCall(`/api/lectures/${id}/like`, 'POST');
    if (res.success) {
      await fetchLectureVideos(true);
      const stage = document.getElementById('video-stage-wrap');
      const activeVid = cachedLectureVideos.find(v => v.id === activeLectureVideoId);
      if (stage && activeVid) stage.innerHTML = renderActiveVideoStageHtml(activeVid);
      filterLectureVideosGrid();
    }
  } catch {}
}

async function deleteLectureVideo(id) {
  const ok = await confirmDialog({
    title: 'Xóa video bài giảng',
    icon: 'fa-trash',
    tone: 'danger',
    targetLabel: 'Video bài giảng đã chọn',
    message: 'Video này sẽ bị gỡ khỏi kho bài giảng của lớp.',
    confirmText: 'Xóa ngay'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/lectures/${id}`, 'DELETE');
    if (res.success) {
      showToast('Đã xóa video bài giảng!', 'success');
      if (activeLectureVideoId === id) activeLectureVideoId = '';
      await fetchLectureVideos(true);
      if (!activeLectureVideoId && cachedLectureVideos.length > 0) {
        activeLectureVideoId = cachedLectureVideos[0].id;
      }
      renderVideosShell();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function cleanupVideosModule(clearDom = true) {
  if (clearDom) {
    const wrap = document.getElementById('videos-content');
    if (wrap) {
      wrap.innerHTML = `<div class="empty-state">${typeof rmIconBadge === 'function' ? rmIconBadge('videos', 'coral', 26) : ''}<p>Đang chờ tải kho video bài giảng...</p></div>`;
    }
  }
}
