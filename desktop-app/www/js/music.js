// music.js — Nghe Nhạc Học Đường bền vững (không reset khi chuyển trang/tab, sắp xếp A → Z) — V.1.5.1

let serverMusicTracks = [];
let localDeviceTracks = []; // { id, title, artist, category, kind:'local', url: blobUrl }
let activeTrackId = null;
let isMusicPlaying = false;
let musicVolume = Number(localStorage.getItem('rm_music_volume') || 0.55);
let musicLoopMode = 'all'; // 'all' | 'one'
let musicSourceFilter = ''; // '' | 'shared' | 'local'
let musicSleepTimer = null;
let musicSleepEndsAt = null;
let floatingMusicDismissed = false;

let htmlAudioEl = null;
let ytLastTimeSec = 0;
let ytDurationSec = 0;
let ytCurrentTrackId = '';
let floatingYtCollapsed = false;
const profileThemeTracks = new Map();

// Lắng nghe tiến độ phát từ YouTube IFrame API (enablejsapi=1) để giữ đúng giây khi tạm dừng / bật lại
if (typeof window !== 'undefined' && !window.__rmYtMsgListenerBound) {
  window.__rmYtMsgListenerBound = true;
  window.addEventListener('message', (e) => {
    try {
      if (!e || typeof e.data !== 'string' || !e.data.startsWith('{')) return;
      const msg = JSON.parse(e.data);
      if (msg.event === 'infoDelivery' && msg.info) {
        if (typeof msg.info.currentTime === 'number' && isFinite(msg.info.currentTime)) {
          ytLastTimeSec = msg.info.currentTime;
          updateYtTimeLabel();
        }
        if (typeof msg.info.duration === 'number' && isFinite(msg.info.duration) && msg.info.duration > 0) {
          ytDurationSec = msg.info.duration;
        }
      }
    } catch {}
  });
}

function sendYtPlayerCommand(func, args = '') {
  const ids = ['rm-yt-embed-iframe', 'rm-yt-floating-iframe'];
  let sent = false;
  for (const id of ids) {
    const iframe = document.getElementById(id);
    if (!iframe || !iframe.contentWindow) continue;
    try {
      iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
      sent = true;
    } catch {}
  }
  return sent;
}

function updateYtTimeLabel() {
  const active = getActiveMusicTrack();
  if (!active || active.kind !== 'youtube') return;
  const labelEl = document.getElementById('music-yt-status-time');
  if (labelEl) {
    const durPart = ytDurationSec > 0 ? ` / ${fmtAudioSec(ytDurationSec)}` : '';
    labelEl.textContent = `${isMusicPlaying ? 'Đang phát' : 'Đã tạm dừng tại'}: ${fmtAudioSec(ytLastTimeSec)}${durPart}`;
  }
}

function compareMusicTracksAZ(a, b) {
  if (typeof compareTextAZ === 'function') {
    return compareTextAZ(a?.title || '', b?.title || '');
  }
  return String(a?.title || '').localeCompare(String(b?.title || ''), 'vi', { numeric: true, sensitivity: 'base' });
}

function getAllMusicTracks() {
  return [...localDeviceTracks, ...serverMusicTracks.filter(t => t && t.kind !== 'synth')]
    .sort(compareMusicTracksAZ);
}

function getActiveMusicTrack() {
  const all = getAllMusicTracks();
  return all.find(t => t.id === activeTrackId) || profileThemeTracks.get(activeTrackId) || all[0] || null;
}

function parseClientMusicUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return null;
    let youtubeId = '';
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      youtubeId = u.pathname.replace('/', '').split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') youtubeId = u.searchParams.get('v') || '';
      else if (u.pathname.startsWith('/embed/') || u.pathname.startsWith('/shorts/')) {
        youtubeId = u.pathname.split('/')[2] || '';
      }
    }
    if (youtubeId && /^[a-zA-Z0-9_-]{6,20}$/.test(youtubeId)) {
      return { url: u.toString(), kind: 'youtube', youtubeId };
    }
    return { url: u.toString(), kind: 'audio', youtubeId: '' };
  } catch {
    return null;
  }
}

function registerProfileThemeTrack(uid, songObj, ownerName = '') {
  if (!songObj || !songObj.url) return null;
  const parsed = parseClientMusicUrl(songObj.url);
  if (!parsed) return null;
  const id = `theme_${uid}`;
  const track = {
    id,
    title: songObj.title || 'Nhạc chủ đề cá nhân',
    artist: songObj.artist || (ownerName ? `Nhạc chủ đề • ${ownerName}` : 'Nhạc chủ đề cá nhân'),
    category: 'Nhạc chủ đề',
    kind: parsed.kind,
    youtubeId: parsed.youtubeId || songObj.youtubeId || '',
    url: parsed.url,
    isThemeSong: true,
    ownerUid: uid,
    ownerName: ownerName || ''
  };
  profileThemeTracks.set(id, track);
  return track;
}

function playRegisteredThemeTrack(track) {
  if (!track) return;
  if (activeTrackId === track.id) {
    togglePlayPauseMusic();
    return;
  }
  floatingMusicDismissed = false;
  floatingYtCollapsed = false;
  stopAllPlaybackEngines();
  activeTrackId = track.id;

  if (track.kind === 'youtube') {
    if (ytCurrentTrackId !== track.id) {
      ytCurrentTrackId = track.id;
      ytLastTimeSec = 0;
      ytDurationSec = 0;
    }
    isMusicPlaying = true;
    syncMusicUI();
    showToast(`Đang phát nhạc chủ đề: ${track.title}`, 'info');
    return;
  }

  const audio = ensureHtmlAudio();
  if (audio.src !== track.url) {
    audio.src = track.url;
  }
  audio.volume = musicVolume;
  isMusicPlaying = true;
  audio.play().catch(() => {
    isMusicPlaying = false;
    syncMusicUI();
    showToast('Không thể phát link âm thanh này (trình duyệt hoặc nguồn không hỗ trợ).', 'warning');
  });
  syncMusicUI();
}

function playUserThemeSong(uid) {
  const u = (typeof allUsers !== 'undefined' && allUsers[uid]) || (typeof currentUser !== 'undefined' && currentUser?.uid === uid ? currentUser : null);
  const song = u?.themeSong;
  if (!song || !song.url) {
    showToast('Tài khoản này chưa cài nhạc chủ đề cá nhân.', 'info');
    return;
  }
  const track = registerProfileThemeTrack(uid, song, u.fullName || u.nickname || '');
  if (!track) {
    showToast('Link nhạc chủ đề không hợp lệ!', 'warning');
    return;
  }
  playRegisteredThemeTrack(track);
}

function playPreviewThemeSong({ title = '', artist = '', url = '' } = {}) {
  const parsed = parseClientMusicUrl(url);
  if (!parsed) {
    showToast('Vui lòng nhập link nhạc HTTPS hợp lệ (YouTube hoặc .mp3/.m4a)!', 'warning');
    return;
  }
  const track = registerProfileThemeTrack('preview', {
    title: String(title || '').trim() || 'Nghe thử nhạc chủ đề',
    artist: String(artist || '').trim() || 'Bản xem trước',
    url: parsed.url
  }, 'Xem trước');
  if (track) playRegisteredThemeTrack(track);
}

function toggleFloatingYtDockCollapse() {
  floatingYtCollapsed = !floatingYtCollapsed;
  const dock = document.getElementById('floating-yt-dock');
  if (dock) dock.classList.toggle('collapsed', floatingYtCollapsed);
  const btn = document.getElementById('floating-yt-collapse-btn');
  if (btn) btn.innerHTML = floatingYtCollapsed ? '<i class="fas fa-expand-alt"></i>' : '<i class="fas fa-compress-alt"></i>';
}

async function fetchMusicTracks(force = false) {
  if (!force && serverMusicTracks.length > 0) return getAllMusicTracks();
  try {
    const res = await apiCall('/api/entertainment/music');
    if (res.success && Array.isArray(res.tracks)) {
      serverMusicTracks = res.tracks.filter(t => t && t.kind !== 'synth');
    }
  } catch (err) {
    console.error('fetchMusicTracks error:', err);
  }
  return getAllMusicTracks();
}

function openEntertainmentMusicTab() {
  activeEntertainmentTab = 'music';
  navigateTo('entertainment');
}

function stopAllPlaybackEngines() {
  if (htmlAudioEl) {
    htmlAudioEl.pause();
  }
}

function ensureHtmlAudio() {
  if (htmlAudioEl) return htmlAudioEl;
  htmlAudioEl = new Audio();
  htmlAudioEl.volume = musicVolume;
  htmlAudioEl.addEventListener('ended', () => {
    if (musicLoopMode === 'one') {
      htmlAudioEl.currentTime = 0;
      htmlAudioEl.play().catch(() => {});
    } else {
      nextMusicTrack();
    }
  });
  htmlAudioEl.addEventListener('timeupdate', () => {
    updateAudioSeekDOM();
  });
  htmlAudioEl.addEventListener('error', () => {
    if (isMusicPlaying) {
      showToast('Không thể phát trực tiếp file/link âm thanh này!', 'warning');
      isMusicPlaying = false;
      syncMusicUI();
    }
  });
  return htmlAudioEl;
}

function updateAudioSeekDOM() {
  const seek = document.getElementById('music-seek-bar');
  const timeEl = document.getElementById('music-time-label');
  if (!htmlAudioEl) return;
  if (seek && htmlAudioEl.duration && isFinite(htmlAudioEl.duration)) {
    seek.value = Math.round((htmlAudioEl.currentTime / htmlAudioEl.duration) * 100);
  }
  if (timeEl) {
    timeEl.textContent = `${fmtAudioSec(htmlAudioEl.currentTime)} / ${fmtAudioSec(htmlAudioEl.duration)}`;
  }
}

function fmtAudioSec(sec) {
  if (!sec || !isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

async function playMusicTrack(trackId) {
  await fetchMusicTracks(false);
  const track = getAllMusicTracks().find(t => t.id === trackId);
  if (!track) return;

  floatingMusicDismissed = false;
  stopAllPlaybackEngines();
  activeTrackId = track.id;

  if (track.kind === 'youtube') {
    if (ytCurrentTrackId !== track.id) {
      ytCurrentTrackId = track.id;
      ytLastTimeSec = 0;
      ytDurationSec = 0;
    }
    isMusicPlaying = true;
    syncMusicUI();
    showToast(`Đang mở trình phát YouTube: ${track.title}`, 'info');
    return;
  }

  if (track.kind === 'audio' || track.kind === 'local') {
    const audio = ensureHtmlAudio();
    if (audio.src !== track.url) {
      audio.src = track.url;
    }
    audio.volume = musicVolume;
    isMusicPlaying = true;
    audio.play().catch(() => {
      isMusicPlaying = false;
      syncMusicUI();
    });
    syncMusicUI();
  }
}

function togglePlayPauseMusic() {
  const track = getActiveMusicTrack();
  if (!track) {
    fetchMusicTracks(true).then(() => {
      const first = getActiveMusicTrack();
      if (first) playMusicTrack(first.id);
      else showToast('Hãy chọn nhạc từ máy hoặc chia sẻ link YouTube/MP3 trước!', 'info');
    });
    return;
  }

  if (track.kind === 'youtube') {
    isMusicPlaying = !isMusicPlaying;
    activeTrackId = track.id;
    floatingMusicDismissed = false;
    if (ytCurrentTrackId !== track.id) {
      ytCurrentTrackId = track.id;
      ytLastTimeSec = 0;
      ytDurationSec = 0;
    }
    const iframeExists = Boolean(document.getElementById('rm-yt-embed-iframe') || document.getElementById('rm-yt-floating-iframe'));
    if (iframeExists) {
      sendYtPlayerCommand(isMusicPlaying ? 'playVideo' : 'pauseVideo');
    }
    syncMusicUI();
    return;
  }

  if (isMusicPlaying) {
    isMusicPlaying = false;
    stopAllPlaybackEngines();
    syncMusicUI();
  } else {
    const audio = ensureHtmlAudio();
    if (audio.src && activeTrackId === track.id) {
      isMusicPlaying = true;
      audio.play().catch(() => {
        isMusicPlaying = false;
        syncMusicUI();
      });
      syncMusicUI();
    } else {
      playMusicTrack(track.id);
    }
  }
}

function nextMusicTrack() {
  const list = getAllMusicTracks();
  if (!list.length) return;
  const idx = list.findIndex(t => t.id === activeTrackId);
  const next = list[(idx + 1) % list.length];
  playMusicTrack(next.id);
}

function prevMusicTrack() {
  const list = getAllMusicTracks();
  if (!list.length) return;
  const idx = list.findIndex(t => t.id === activeTrackId);
  const prev = list[(idx - 1 + list.length) % list.length];
  playMusicTrack(prev.id);
}

function setMusicVolume(val) {
  musicVolume = Math.max(0, Math.min(1, Number(val)));
  localStorage.setItem('rm_music_volume', String(musicVolume));
  if (htmlAudioEl) htmlAudioEl.volume = musicVolume;
  const txt = document.getElementById('music-vol-txt');
  if (txt) txt.textContent = `${Math.round(musicVolume * 100)}%`;
}

function seekMusicTrack(pct) {
  if (!htmlAudioEl || !htmlAudioEl.duration || !isFinite(htmlAudioEl.duration)) return;
  htmlAudioEl.currentTime = (Number(pct) / 100) * htmlAudioEl.duration;
  updateAudioSeekDOM();
}

function toggleMusicLoopMode() {
  musicLoopMode = musicLoopMode === 'all' ? 'one' : 'all';
  showToast(musicLoopMode === 'one' ? 'Lặp lại 1 bài' : 'Phát nối tiếp danh sách', 'info', 2000);
  syncMusicUI();
}

function setMusicSleepTimer(minutes) {
  if (musicSleepTimer) { clearTimeout(musicSleepTimer); musicSleepTimer = null; }
  musicSleepEndsAt = null;
  const m = Number(minutes || 0);
  if (m > 0) {
    musicSleepEndsAt = Date.now() + m * 60000;
    musicSleepTimer = setTimeout(() => {
      isMusicPlaying = false;
      stopAllPlaybackEngines();
      musicSleepEndsAt = null;
      syncMusicUI();
      showToast(`Đã hết ${m} phút hẹn giờ — tự động tắt nhạc!`, 'info', 4000);
    }, m * 60000);
    showToast(`Đã hẹn tắt nhạc sau ${m} phút`, 'success');
  } else {
    showToast('Đã tắt hẹn giờ dừng nhạc', 'info');
  }
  syncMusicUI();
}

function closeFloatingMusicPlayer() {
  isMusicPlaying = false;
  floatingMusicDismissed = true;
  stopAllPlaybackEngines();
  sendYtPlayerCommand('pauseVideo');
  syncMusicUI();
}

function addLocalAudioFiles(fileList) {
  const files = Array.from(fileList || []).filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(f.name));
  if (!files.length) {
    showToast('Vui lòng chọn tệp âm thanh hợp lệ (.mp3, .m4a, .wav, .ogg)!', 'warning');
    return;
  }
  let firstNewId = '';
  files.forEach((file, i) => {
    const id = `local_${Date.now()}_${i}`;
    if (!firstNewId) firstNewId = id;
    const blobUrl = URL.createObjectURL(file);
    localDeviceTracks.unshift({
      id,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Từ thiết bị của bạn',
      category: 'Nhạc Của Bạn',
      kind: 'local',
      url: blobUrl,
      builtin: false
    });
  });
  showToast(`Đã thêm ${files.length} bài hát từ máy của bạn!`, 'success');
  if (firstNewId) playMusicTrack(firstNewId);
  else syncMusicUI();
}

function syncMusicUI() {
  renderFloatingMusicBar();
  refreshYtMusicPlayerHost();
  if (typeof updateEntertainmentHero === 'function') {
    updateEntertainmentHero();
  }
  refreshMusicPaneView();
  syncProfileThemeButtonsUI();
  if (typeof renderHomeMediaShowcase === 'function' && document.getElementById('page-home')?.classList.contains('active')) {
    renderHomeMediaShowcase(false);
  }
}

function syncProfileThemeButtonsUI() {
  document.querySelectorAll('[data-theme-song-uid]').forEach(btn => {
    const uid = btn.getAttribute('data-theme-song-uid');
    const customTitle = btn.getAttribute('data-theme-title') || '';
    const suffix = customTitle ? `: ${escapeHtml(customTitle)}` : '';
    const isThis = activeTrackId === `theme_${uid}`;
    if (isThis && isMusicPlaying) {
      btn.innerHTML = `<i class="fas fa-pause"></i> ${customTitle ? `Tạm dừng${suffix}` : 'Tạm dừng nhạc'}`;
      btn.classList.add('playing');
    } else if (isThis && !isMusicPlaying && (ytLastTimeSec > 0 || (htmlAudioEl && htmlAudioEl.currentTime > 0))) {
      btn.innerHTML = `<i class="fas fa-play"></i> ${customTitle ? `Tiếp tục${suffix}` : 'Tiếp tục phát'}`;
      btn.classList.remove('playing');
    } else {
      btn.innerHTML = `<i class="fas fa-play"></i> ${customTitle ? `Nhạc chủ đề${suffix}` : 'Phát nhạc chủ đề'}`;
      btn.classList.remove('playing');
    }
  });
}

function renderFloatingMusicBar() {
  const bar = document.getElementById('floating-music-bar');
  if (!bar) return;
  const track = getActiveMusicTrack();
  if (!track || (!isMusicPlaying && (floatingMusicDismissed || !activeTrackId))) {
    bar.innerHTML = '';
    bar.style.display = 'none';
    return;
  }

  bar.style.display = 'flex';
  bar.innerHTML = `
    <div class="fmusic-info" onclick="openEntertainmentMusicTab()" title="Mở Phòng Nhạc">
      <div class="fmusic-eq ${isMusicPlaying ? 'playing' : ''}">
        <span></span><span></span><span></span>
      </div>
      <div style="min-width:0">
        <div class="fmusic-title">${escapeHtml(track.title)}</div>
        <div class="fmusic-artist">${escapeHtml(track.artist || '')} ${track.kind === 'youtube' ? '• YouTube' : ''}</div>
      </div>
    </div>
    <div class="fmusic-controls">
      <button type="button" class="fmusic-btn" title="Bài trước" onclick="prevMusicTrack()"><i class="fas fa-step-backward"></i></button>
      <button type="button" class="fmusic-btn primary" title="${isMusicPlaying ? 'Tạm dừng' : 'Phát'}" onclick="togglePlayPauseMusic()">
        <i class="fas ${isMusicPlaying ? 'fa-pause' : 'fa-play'}"></i>
      </button>
      <button type="button" class="fmusic-btn" title="Bài tiếp" onclick="nextMusicTrack()"><i class="fas fa-step-forward"></i></button>
      <button type="button" class="fmusic-btn" title="Mở Phòng Nhạc" onclick="openEntertainmentMusicTab()"><i class="fas fa-expand-alt"></i></button>
      <button type="button" class="fmusic-btn" title="Tắt trình phát" onclick="closeFloatingMusicPlayer()"><i class="fas fa-times"></i></button>
    </div>
  `;
}

function getFilteredMusicTracks() {
  const allTracks = getAllMusicTracks();
  const q = (document.getElementById('music-search-input')?.value || '').trim().toLowerCase();
  return allTracks.filter(t => {
    if (musicSourceFilter === 'local' && t.kind !== 'local') return false;
    if (musicSourceFilter === 'shared' && t.kind === 'local') return false;
    if (q && !`${t.title || ''} ${t.artist || ''} ${t.category || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function buildMusicTrackListHtml(filtered) {
  const active = getActiveMusicTrack();
  const staff = isStaff();
  const myUid = currentUser?.uid;

  if (filtered.length === 0) {
    return `<div class="empty-state">${rmIconBadge('music', 'purple', 26)}<p>Chưa có bài hát nào. Hãy bấm <strong>"Mở nhạc từ máy"</strong> (MP3/M4A) hoặc <strong>"Chia sẻ link nhạc"</strong> (YouTube/MP3 HTTPS) để phát nhạc thật!</p></div>`;
  }

  return `
    <div class="music-track-list">
      ${filtered.map(t => {
        const isCurrent = active && active.id === t.id;
        const canDelete = t.kind !== 'local' && currentUser && (staff || t.addedByUid === myUid);
        const kindBadge = t.kind === 'local'
          ? `<span class="badge badge-success">${rmIcon('folder', 12)} Thiết bị</span>`
          : t.kind === 'youtube'
            ? `<span class="badge badge-danger">${rmIcon('play', 12)} YouTube</span>`
            : `<span class="badge badge-warning">${rmIcon('volume', 12)} Audio Link</span>`;
        return `
          <div class="music-track-row ${isCurrent ? 'active' : ''}">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1">
              <button type="button" class="music-row-play-btn" onclick="${isCurrent && isMusicPlaying ? 'togglePlayPauseMusic()' : `playMusicTrack('${t.id}')`}">
                <i class="fas ${isCurrent && isMusicPlaying ? 'fa-pause' : 'fa-play'}"></i>
              </button>
              <div style="min-width:0;flex:1">
                <div style="font-weight:800;font-size:14px;color:var(--primary-dark);display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <span>${escapeHtml(t.title)}</span>
                  ${kindBadge}
                </div>
                <div class="text-muted" style="font-size:12px">
                  ${escapeHtml(t.artist || '')} • ${escapeHtml(t.category || '')} ${t.addedByName ? `• Chia sẻ bởi ${escapeHtml(t.addedByName)}` : ''}
                </div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
              ${t.kind !== 'local' ? `
                <button type="button" class="joke-react-btn ${t.hasLiked ? 'reacted' : ''}" onclick="toggleMusicLike('${t.id}')">
                  ${rmIcon('heart', 13)} ${t.likeCount || 0}
                </button>
              ` : ''}
              ${canDelete ? `<button type="button" class="btn-icon" title="Xóa bài hát" onclick="deleteSharedMusicTrack('${t.id}')"><i class="fas fa-trash" style="color:var(--danger);font-size:12px"></i></button>` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function filterMusicTracksUI() {
  const wrap = document.getElementById('music-track-list-wrap');
  if (!wrap) return;
  wrap.innerHTML = buildMusicTrackListHtml(getFilteredMusicTracks());
}

function setMusicSourceFilter(src) {
  musicSourceFilter = src || '';
  refreshMusicPaneView();
}

function ensureMusicPaneMounted(hostEl) {
  if (!hostEl) return null;
  let root = document.getElementById('music-pane-root');
  if (root && root.parentElement === hostEl) return root;

  const volPct = Math.round(musicVolume * 100);
  hostEl.innerHTML = `
    <div id="music-pane-root">
      <div class="music-studio-card">
        <div class="music-now-playing">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1" id="music-now-playing-info"></div>
          <div class="music-main-controls" id="music-main-controls-wrap"></div>
        </div>

        <div id="music-seek-wrap" style="display:none;align-items:center;gap:10px;margin-top:12px">
          <input type="range" id="music-seek-bar" min="0" max="100" value="0" style="flex:1;accent-color:#FFD54F" oninput="seekMusicTrack(this.value)"/>
          <span id="music-time-label" style="font-size:11.5px;font-variant-numeric:tabular-nums">0:00 / 0:00</span>
        </div>

        <!-- Vùng giữ IFRAME YouTube cố định: KHÔNG BAO GIỜ bị xóa/render lại khi chuyển trang hoặc chuyển tab -->
        <div id="yt-music-player-host" data-yt-id="" style="display:none;margin-top:12px;border-radius:12px;overflow:hidden;border:2px solid rgba(255,255,255,0.3);background:black"></div>

        <div class="music-toolbar">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:12.5px;font-weight:700">${rmIcon('volume', 14)} Âm lượng:</span>
            <input type="range" id="music-vol-slider" min="0" max="1" step="0.05" value="${musicVolume}" style="width:110px;accent-color:#FFD54F" oninput="setMusicVolume(this.value)"/>
            <span id="music-vol-txt" style="font-size:12px;font-weight:700">${volPct}%</span>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap" id="music-toolbar-actions"></div>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:16px 0 12px">
        <div class="subject-pill-bar" style="margin-bottom:0" id="music-filter-pills"></div>
        <input type="text" id="music-search-input" class="form-input" style="max-width:230px;padding:7px 12px" placeholder="Tìm tên bài, nghệ sĩ..." oninput="filterMusicTracksUI()"/>
      </div>

      <div id="music-track-list-wrap"></div>
    </div>
  `;
  return document.getElementById('music-pane-root');
}

function refreshYtMusicPlayerHost() {
  const ytHost = document.getElementById('yt-music-player-host');
  const floatDock = document.getElementById('floating-yt-dock');
  const active = getActiveMusicTrack();
  const hasYtTrack = Boolean(active && active.kind === 'youtube' && active.youtubeId && (isMusicPlaying || (!floatingMusicDismissed && activeTrackId === active.id)));
  const nextId = hasYtTrack ? String(active.youtubeId) : '';
  const startSec = active && ytCurrentTrackId === active.id ? Math.floor(ytLastTimeSec) : 0;
  const autoParam = isMusicPlaying ? 1 : 0;

  if (ytHost) {
    // Đang có vùng Phòng Nhạc trong DOM: ưu tiên gắn iframe cố định trong #yt-music-player-host
    if (floatDock && floatDock.dataset.ytId) {
      floatDock.dataset.ytId = '';
      floatDock.innerHTML = '';
      floatDock.classList.add('hidden');
    }
    if (ytHost.dataset.ytId === nextId) {
      if (nextId) {
        ytHost.style.display = 'block';
        sendYtPlayerCommand(isMusicPlaying ? 'playVideo' : 'pauseVideo');
      }
      return;
    }
    ytHost.dataset.ytId = nextId;
    if (nextId) {
      ytHost.style.display = 'block';
      ytHost.innerHTML = `<iframe id="rm-yt-embed-iframe" width="100%" height="215" src="https://www.youtube.com/embed/${escapeHtml(nextId)}?autoplay=${autoParam}&enablejsapi=1${startSec > 0 ? `&start=${startSec}` : ''}" title="${escapeHtml(active.title)}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    } else {
      ytHost.style.display = 'none';
      ytHost.innerHTML = '';
    }
    return;
  }

  // Khi đang ở Trang chủ / Hồ sơ / Lớp học (chưa mở Phòng Nhạc): dùng trình dock nổi bền vững
  if (!floatDock) return;
  if (floatDock.dataset.ytId === nextId) {
    if (nextId) {
      floatDock.classList.remove('hidden');
      floatDock.classList.toggle('collapsed', floatingYtCollapsed);
      sendYtPlayerCommand(isMusicPlaying ? 'playVideo' : 'pauseVideo');
    }
    return;
  }
  floatDock.dataset.ytId = nextId;
  if (nextId) {
    floatDock.classList.remove('hidden');
    floatDock.classList.toggle('collapsed', floatingYtCollapsed);
    floatDock.innerHTML = `
      <div class="floating-yt-dock-bar">
        <span class="floating-yt-dock-label">${rmIcon('headphones', 13)} ${escapeHtml(active.title || 'YouTube')}</span>
        <div style="display:flex;gap:4px">
          <button type="button" id="floating-yt-collapse-btn" class="fmusic-btn" title="Thu gọn / Mở rộng video" onclick="toggleFloatingYtDockCollapse()"><i class="fas ${floatingYtCollapsed ? 'fa-expand-alt' : 'fa-compress-alt'}"></i></button>
          <button type="button" class="fmusic-btn" title="Đóng trình phát" onclick="closeFloatingMusicPlayer()"><i class="fas fa-times"></i></button>
        </div>
      </div>
      <div class="floating-yt-frame-wrap">
        <iframe id="rm-yt-floating-iframe" width="100%" height="145" src="https://www.youtube.com/embed/${escapeHtml(nextId)}?autoplay=${autoParam}&enablejsapi=1${startSec > 0 ? `&start=${startSec}` : ''}" title="${escapeHtml(active.title)}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>
      </div>
    `;
  } else {
    floatDock.classList.add('hidden');
    floatDock.innerHTML = '';
  }
}

function refreshMusicPaneView() {
  const hostEl = document.getElementById('ent-pane-music');
  if (!hostEl) return;
  ensureMusicPaneMounted(hostEl);

  const allTracks = getAllMusicTracks();
  const active = getActiveMusicTrack();
  const sleepMinLeft = musicSleepEndsAt ? Math.max(1, Math.ceil((musicSleepEndsAt - Date.now()) / 60000)) : 0;

  const infoEl = document.getElementById('music-now-playing-info');
  if (infoEl) {
    const isPausedMidway = !isMusicPlaying && active && activeTrackId === active.id && (
      (active.kind === 'youtube' && ytLastTimeSec > 0) ||
      ((active.kind === 'audio' || active.kind === 'local') && htmlAudioEl && htmlAudioEl.currentTime > 0)
    );
    const pausedSec = active?.kind === 'youtube' ? ytLastTimeSec : (htmlAudioEl?.currentTime || 0);
    infoEl.innerHTML = `
      <div class="music-disc ${isMusicPlaying ? 'spinning' : ''}">${rmIcon('music', 24)}</div>
      <div style="min-width:0;flex:1">
        <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;opacity:0.86">
          ${isMusicPlaying ? `${rmIcon('volume', 13)} Đang phát nhạc học đường` : isPausedMidway ? `${rmIcon('pause', 13)} Đã tạm dừng tại ${fmtAudioSec(pausedSec)}` : `${rmIcon('music', 13)} Sẵn sàng phát nhạc`}
        </div>
        <div style="font-size:18px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
          ${escapeHtml(active?.title || 'Chọn file từ máy hoặc chia sẻ link YouTube/MP3')}
        </div>
        <div style="font-size:12.5px;opacity:0.9">${escapeHtml(active?.artist || 'Playlist Học Đường Cộng Đồng')} ${active?.kind === 'youtube' ? `<span id="music-yt-status-time" style="opacity:0.85;margin-left:6px"></span>` : ''}</div>
      </div>
    `;
    updateYtTimeLabel();
  }

  const ctrlEl = document.getElementById('music-main-controls-wrap');
  if (ctrlEl) {
    const canResume = !isMusicPlaying && active && activeTrackId === active.id && (
      (active.kind === 'youtube' && ytLastTimeSec > 0) ||
      ((active.kind === 'audio' || active.kind === 'local') && htmlAudioEl && htmlAudioEl.currentTime > 0)
    );
    ctrlEl.innerHTML = `
      <button type="button" class="btn-sm music-ctrl-btn" onclick="prevMusicTrack()" title="Bài trước"><i class="fas fa-step-backward"></i></button>
      <button type="button" class="btn-sm music-play-main" onclick="togglePlayPauseMusic()">
        <i class="fas ${isMusicPlaying ? 'fa-pause' : 'fa-play'}"></i> ${isMusicPlaying ? 'Tạm dừng' : canResume ? 'Tiếp tục phát' : 'Phát ngay'}
      </button>
      <button type="button" class="btn-sm music-ctrl-btn" onclick="nextMusicTrack()" title="Bài kế tiếp"><i class="fas fa-step-forward"></i></button>
      <button type="button" class="btn-sm music-ctrl-btn" onclick="toggleMusicLoopMode()" title="Chế độ lặp">${rmIcon('repeat', 14)} ${musicLoopMode === 'one' ? '1 bài' : 'Danh sách'}</button>
    `;
  }

  const seekWrap = document.getElementById('music-seek-wrap');
  if (seekWrap) {
    const showSeek = Boolean(active && (active.kind === 'audio' || active.kind === 'local'));
    seekWrap.style.display = showSeek ? 'flex' : 'none';
    if (showSeek) updateAudioSeekDOM();
  }

  // Cập nhật YouTube iframe CHỈ KHI youtubeId hoặc play state thực sự thay đổi
  refreshYtMusicPlayerHost();

  const actionsEl = document.getElementById('music-toolbar-actions');
  if (actionsEl) {
    actionsEl.innerHTML = `
      <select class="form-select" style="padding:5px 10px;font-size:12px;min-width:130px" onchange="setMusicSleepTimer(this.value)">
        <option value="0" ${!sleepMinLeft ? 'selected' : ''}>Hẹn tắt: Tắt</option>
        <option value="15">Tắt sau 15 phút</option>
        <option value="30">Tắt sau 30 phút</option>
        <option value="60">Tắt sau 60 phút</option>
      </select>
      ${sleepMinLeft ? `<span class="badge badge-warning">Còn ~${sleepMinLeft}p</span>` : ''}
      <label class="btn-sm" style="background:#FFF8E1;color:#BF360C;font-weight:800;padding:7px 12px;border-radius:9px;cursor:pointer;display:inline-flex;align-items:center;gap:6px">
        <i class="fas fa-folder-open"></i> Mở nhạc từ máy
        <input type="file" accept="audio/*" multiple style="display:none" onchange="addLocalAudioFiles(this.files); this.value=''"/>
      </label>
      ${currentUser ? `
        <button type="button" class="btn-sm" style="background:rgba(255,255,255,0.22);color:white;border:1px solid rgba(255,255,255,0.4);padding:7px 12px;border-radius:9px;cursor:pointer;font-weight:700" onclick="openAddSharedMusicModal()">
          <i class="fas fa-plus"></i> Chia sẻ link nhạc
        </button>
      ` : ''}
    `;
  }

  const pillsEl = document.getElementById('music-filter-pills');
  if (pillsEl) {
    pillsEl.innerHTML = `
      <button type="button" class="subject-pill ${musicSourceFilter === '' ? 'active' : ''}" onclick="setMusicSourceFilter('')">${rmIcon('music', 13)} Tất cả (${allTracks.length})</button>
      <button type="button" class="subject-pill ${musicSourceFilter === 'local' ? 'active' : ''}" onclick="setMusicSourceFilter('local')">${rmIcon('folder', 13)} Từ Máy Bạn (${localDeviceTracks.length})</button>
      <button type="button" class="subject-pill ${musicSourceFilter === 'shared' ? 'active' : ''}" onclick="setMusicSourceFilter('shared')">${rmIcon('globe', 13)} Playlist Cộng Đồng (${serverMusicTracks.length})</button>
    `;
  }

  filterMusicTracksUI();
}

function renderEntertainmentMusicSection() {
  refreshMusicPaneView();
  return '';
}

function openAddSharedMusicModal() {
  if (!currentUser) {
    openQuickAuthTab('login');
    return;
  }
  openModal(`
    <div class="modal-title" style="color:#1565C0"><i class="fas fa-music"></i> Chia Sẻ Nhạc Lên Phòng Nhạc Lớp</div>
    <p class="text-muted" style="margin-bottom:12px">Hỗ trợ link YouTube (<code>https://youtu.be/...</code> / <code>youtube.com/watch?v=...</code>) hoặc link file âm thanh trực tiếp (<code>.mp3/.m4a/.ogg</code>).</p>
    <div class="form-group">
      <label>Tên bài hát / Bản nhạc *</label>
      <input type="text" id="mus-title" class="form-input" maxlength="120" placeholder="VD: Nhạc Lo-Fi ôn thi học kỳ..."/>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Nghệ sĩ / Nguồn</label>
        <input type="text" id="mus-artist" class="form-input" maxlength="80" placeholder="VD: Chill Beats..."/>
      </div>
      <div class="form-group">
        <label>Thể loại</label>
        <select id="mus-cat" class="form-select" style="width:100%">
          <option value="Lo-Fi / Học bài">Lo-Fi / Học bài</option>
          <option value="Nhạc trẻ / Chill">Nhạc trẻ / Chill</option>
          <option value="Nhạc không lời">Nhạc không lời</option>
          <option value="Khác">Khác</option>
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Link nhạc HTTPS *</label>
      <input type="url" id="mus-url" class="form-input" placeholder="https://www.youtube.com/watch?v=... hoặc https://.../song.mp3"/>
    </div>
    <div class="form-actions">
      <button type="button" class="btn-primary" onclick="submitSharedMusicTrack()"><i class="fas fa-plus"></i> Thêm vào Playlist lớp</button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitSharedMusicTrack() {
  const title = document.getElementById('mus-title')?.value.trim() || '';
  const artist = document.getElementById('mus-artist')?.value.trim() || '';
  const category = document.getElementById('mus-cat')?.value || 'Lo-Fi / Học bài';
  const url = document.getElementById('mus-url')?.value.trim() || '';
  if (!title || !url) {
    showToast('Vui lòng nhập đầy đủ tên bài hát và link HTTPS!', 'warning');
    return;
  }
  try {
    const res = await apiCall('/api/entertainment/music', 'POST', { title, artist, category, url });
    if (res.success) {
      closeModal();
      showToast('Đã chia sẻ bài hát vào Phòng Nhạc lớp!', 'success');
      await fetchMusicTracks(true);
      syncMusicUI();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function toggleMusicLike(id) {
  if (!currentUser) {
    showToast('Hãy đăng nhập để thả tim bài hát!', 'info');
    return;
  }
  try {
    const res = await apiCall(`/api/entertainment/music/${id}/like`, 'POST');
    if (res.success) {
      await fetchMusicTracks(true);
      syncMusicUI();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteSharedMusicTrack(id) {
  const ok = await confirmDialog({
    title: 'Xóa bài hát khỏi Playlist lớp',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Bạn có chắc muốn xóa bài hát này khỏi phòng nhạc?'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/entertainment/music/${id}`, 'DELETE');
    if (res.success) {
      if (activeTrackId === id) closeFloatingMusicPlayer();
      showToast('Đã xóa bài hát!', 'success');
      await fetchMusicTracks(true);
      syncMusicUI();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}
