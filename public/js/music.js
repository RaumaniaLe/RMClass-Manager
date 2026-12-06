// music.js — Tính năng Nghe Nhạc Học Đường & Trình phát Mini bền vững khi chuyển trang (Release 1.4.2)

let serverMusicTracks = [];
let localDeviceTracks = []; // { id, title, artist, category, kind:'local', url: blobUrl, fileName }
let activeTrackId = null;
let isMusicPlaying = false;
let musicVolume = Number(localStorage.getItem('rm_music_volume') || 0.55);
let musicLoopMode = 'all'; // 'all' | 'one'
let musicSourceFilter = ''; // '' | 'synth' | 'shared' | 'local'
let musicSleepTimer = null;
let musicSleepEndsAt = null;
let floatingMusicDismissed = false;

let htmlAudioEl = null;
let synthCtx = null;
let synthMasterGain = null;
let synthInterval = null;
let synthRainNode = null;
let synthStepIdx = 0;

function getAllMusicTracks() {
  return [...localDeviceTracks, ...serverMusicTracks];
}

function getActiveMusicTrack() {
  const all = getAllMusicTracks();
  return all.find(t => t.id === activeTrackId) || all[0] || null;
}

async function fetchMusicTracks(force = false) {
  if (!force && serverMusicTracks.length > 0) return getAllMusicTracks();
  try {
    const res = await apiCall('/api/entertainment/music');
    if (res.success && Array.isArray(res.tracks)) {
      serverMusicTracks = res.tracks;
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

// ===== WEB AUDIO SYNTH ENGINE (NHẠC NỀN HỌC BÀI TỰ ĐỘNG KHÔNG BAO GIỜ LỖI LINK) =====
const SYNTH_CHORDS = {
  lofi_rain: [
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [220.00, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [196.00, 246.94, 293.66, 349.23]  // G7sus
  ],
  piano_study: [
    [261.63, 329.63, 392.00, 523.25],
    [196.00, 246.94, 293.66, 392.00],
    [220.00, 261.63, 329.63, 440.00],
    [174.61, 220.00, 261.63, 349.23]
  ],
  cafe_rhodes: [
    [293.66, 349.23, 440.00, 523.25], // Dm7
    [196.00, 246.94, 329.63, 392.00], // G13
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [220.00, 277.18, 329.63, 392.00]  // A7
  ],
  acoustic_pluck: [
    [196.00, 246.94, 293.66, 392.00],
    [220.00, 261.63, 329.63, 440.00],
    [261.63, 329.63, 392.00, 523.25],
    [293.66, 369.99, 440.00, 587.33]
  ],
  dream_pad: [
    [174.61, 220.00, 261.63, 329.63],
    [196.00, 246.94, 293.66, 392.00],
    [220.00, 261.63, 329.63, 493.88],
    [261.63, 329.63, 392.00, 493.88]
  ],
  deep_focus: [
    [220.00, 261.63, 329.63, 392.00],
    [246.94, 293.66, 349.23, 440.00],
    [196.00, 246.94, 293.66, 392.00],
    [220.00, 261.63, 329.63, 440.00]
  ]
};

function stopAllPlaybackEngines() {
  if (htmlAudioEl) {
    htmlAudioEl.pause();
  }
  if (synthInterval) {
    clearInterval(synthInterval);
    synthInterval = null;
  }
  if (synthRainNode) {
    try { synthRainNode.stop(); } catch {}
    synthRainNode = null;
  }
  if (synthMasterGain && synthCtx) {
    try {
      synthMasterGain.gain.cancelScheduledValues(synthCtx.currentTime);
      synthMasterGain.gain.setTargetAtTime(0.0001, synthCtx.currentTime, 0.08);
    } catch {}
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
    const seek = document.getElementById('music-seek-bar');
    const timeEl = document.getElementById('music-time-label');
    if (seek && htmlAudioEl.duration && isFinite(htmlAudioEl.duration)) {
      seek.value = Math.round((htmlAudioEl.currentTime / htmlAudioEl.duration) * 100);
    }
    if (timeEl) {
      timeEl.textContent = `${fmtAudioSec(htmlAudioEl.currentTime)} / ${fmtAudioSec(htmlAudioEl.duration)}`;
    }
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

function fmtAudioSec(sec) {
  if (!sec || !isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function playSynthNote(ctx, outNode, freq, startOffset, duration, waveType = 'triangle', peakGain = 0.07) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = waveType;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.linearRampToValueAtTime(peakGain, ctx.currentTime + startOffset + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);

  osc.connect(gain);
  gain.connect(outNode);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.05);
}

function startSynthRainNoise(ctx, dest) {
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = (lastOut + 0.03 * white) / 1.03;
    lastOut = data[i];
    data[i] *= 0.28;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1100;
  filter.Q.value = 0.6;

  const gain = ctx.createGain();
  gain.gain.value = 0.055;

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start();
  return src;
}

function startSynthEngine(preset) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    showToast('Trình duyệt không hỗ trợ Web Audio API!', 'warning');
    return;
  }
  if (!synthCtx) synthCtx = new AudioCtx();
  if (synthCtx.state === 'suspended') {
    synthCtx.resume().catch(() => {});
  }

  const filter = synthCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = preset === 'dream_pad' ? 750 : 1200;

  synthMasterGain = synthCtx.createGain();
  synthMasterGain.gain.setValueAtTime(Math.max(0.05, musicVolume * 0.7), synthCtx.currentTime);
  filter.connect(synthMasterGain);
  synthMasterGain.connect(synthCtx.destination);

  if (preset === 'lofi_rain') {
    synthRainNode = startSynthRainNoise(synthCtx, synthMasterGain);
  }

  const chords = SYNTH_CHORDS[preset] || SYNTH_CHORDS.lofi_rain;
  const tempoMs = preset === 'piano_study' ? 2400 : preset === 'acoustic_pluck' ? 2000 : 2800;

  const triggerStep = () => {
    if (!synthCtx || !isMusicPlaying) return;
    const chord = chords[synthStepIdx % chords.length];
    synthStepIdx++;
    if (preset === 'piano_study' || preset === 'acoustic_pluck') {
      chord.forEach((f, idx) => {
        playSynthNote(synthCtx, filter, f, idx * 0.36, 1.9, preset === 'acoustic_pluck' ? 'triangle' : 'sine', 0.09);
      });
    } else if (preset === 'deep_focus') {
      playSynthNote(synthCtx, filter, chord[0] / 2, 0, 2.5, 'sine', 0.11);
      playSynthNote(synthCtx, filter, chord[2], 0.5, 1.8, 'sine', 0.05);
    } else {
      chord.forEach((f, idx) => {
        playSynthNote(synthCtx, filter, f, idx * 0.08, 2.6, 'sine', 0.065);
      });
    }
  };

  triggerStep();
  synthInterval = setInterval(triggerStep, tempoMs);
}

async function playMusicTrack(trackId) {
  await fetchMusicTracks(false);
  const track = getAllMusicTracks().find(t => t.id === trackId);
  if (!track) return;

  floatingMusicDismissed = false;
  stopAllPlaybackEngines();
  activeTrackId = track.id;

  if (track.kind === 'youtube') {
    isMusicPlaying = true;
    syncMusicUI();
    showToast(`Đang mở trình phát YouTube: ${track.title}`, 'info');
    return;
  }

  if (track.kind === 'audio' || track.kind === 'local') {
    const audio = ensureHtmlAudio();
    audio.src = track.url;
    audio.volume = musicVolume;
    isMusicPlaying = true;
    audio.play().catch(() => {
      isMusicPlaying = false;
      syncMusicUI();
    });
    syncMusicUI();
    return;
  }

  // Default: Web Audio Synth Preset
  isMusicPlaying = true;
  startSynthEngine(track.synthPreset || 'lofi_rain');
  syncMusicUI();
}

function togglePlayPauseMusic() {
  const track = getActiveMusicTrack();
  if (!track) {
    fetchMusicTracks().then(() => {
      const first = getActiveMusicTrack();
      if (first) playMusicTrack(first.id);
    });
    return;
  }

  if (track.kind === 'youtube') {
    openEntertainmentMusicTab();
    return;
  }

  if (isMusicPlaying) {
    isMusicPlaying = false;
    stopAllPlaybackEngines();
    syncMusicUI();
  } else {
    playMusicTrack(track.id);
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
  if (synthMasterGain && synthCtx) {
    synthMasterGain.gain.setTargetAtTime(Math.max(0.02, musicVolume * 0.7), synthCtx.currentTime, 0.05);
  }
}

function seekMusicTrack(pct) {
  if (!htmlAudioEl || !htmlAudioEl.duration || !isFinite(htmlAudioEl.duration)) return;
  htmlAudioEl.currentTime = (Number(pct) / 100) * htmlAudioEl.duration;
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
  if (document.getElementById('page-entertainment')?.classList.contains('active') && activeEntertainmentTab === 'music') {
    renderEntertainmentPage();
  }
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

function renderEntertainmentMusicSection() {
  const allTracks = getAllMusicTracks();
  const q = (document.getElementById('music-search-input')?.value || '').trim().toLowerCase();
  const filtered = allTracks.filter(t => {
    if (musicSourceFilter === 'synth' && t.kind !== 'synth') return false;
    if (musicSourceFilter === 'local' && t.kind !== 'local') return false;
    if (musicSourceFilter === 'shared' && (t.kind === 'synth' || t.kind === 'local')) return false;
    if (q && !`${t.title || ''} ${t.artist || ''} ${t.category || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const active = getActiveMusicTrack();
  const staff = isStaff();
  const myUid = currentUser?.uid;
  const volPct = Math.round(musicVolume * 100);
  const sleepMinLeft = musicSleepEndsAt ? Math.max(1, Math.ceil((musicSleepEndsAt - Date.now()) / 60000)) : 0;

  return `
    <div class="music-studio-card">
      <div class="music-now-playing">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1">
          <div class="music-disc ${isMusicPlaying ? 'spinning' : ''}">${rmIcon('music', 22)}</div>
          <div style="min-width:0;flex:1">
            <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;opacity:0.86">
              ${isMusicPlaying ? `${rmIcon('volume', 13)} Đang phát nhạc học đường` : `${rmIcon('music', 13)} Sẵn sàng phát nhạc`}
            </div>
            <div style="font-size:18px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
              ${escapeHtml(active?.title || 'Chọn một giai điệu bên dưới')}
            </div>
            <div style="font-size:12.5px;opacity:0.9">${escapeHtml(active?.artist || 'RMClass Audio Studio')}</div>
          </div>
        </div>

        <div class="music-main-controls">
          <button type="button" class="btn-sm music-ctrl-btn" onclick="prevMusicTrack()" title="Bài trước"><i class="fas fa-step-backward"></i></button>
          <button type="button" class="btn-sm music-play-main" onclick="togglePlayPauseMusic()">
            <i class="fas ${isMusicPlaying ? 'fa-pause' : 'fa-play'}"></i> ${isMusicPlaying ? 'Tạm dừng' : 'Phát ngay'}
          </button>
          <button type="button" class="btn-sm music-ctrl-btn" onclick="nextMusicTrack()" title="Bài kế tiếp"><i class="fas fa-step-forward"></i></button>
          <button type="button" class="btn-sm music-ctrl-btn" onclick="toggleMusicLoopMode()" title="Chế độ lặp">${rmIcon('repeat', 14)} ${musicLoopMode === 'one' ? '1 bài' : 'Danh sách'}</button>
        </div>
      </div>

      ${(active && (active.kind === 'audio' || active.kind === 'local')) ? `
        <div style="display:flex;align-items:center;gap:10px;margin-top:12px">
          <input type="range" id="music-seek-bar" min="0" max="100" value="0" style="flex:1;accent-color:#FFD54F" oninput="seekMusicTrack(this.value)"/>
          <span id="music-time-label" style="font-size:11.5px;font-variant-numeric:tabular-nums">0:00 / 0:00</span>
        </div>
      ` : ''}

      ${(active && active.kind === 'youtube' && active.youtubeId && isMusicPlaying) ? `
        <div style="margin-top:12px;border-radius:12px;overflow:hidden;border:2px solid rgba(255,255,255,0.3);background:black">
          <iframe width="100%" height="215" src="https://www.youtube.com/embed/${escapeHtml(active.youtubeId)}?autoplay=1"
            title="${escapeHtml(active.title)}" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen></iframe>
        </div>
      ` : ''}

      <div class="music-toolbar">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:12.5px;font-weight:700">${rmIcon('volume', 14)} Âm lượng:</span>
          <input type="range" min="0" max="1" step="0.05" value="${musicVolume}" style="width:110px;accent-color:#FFD54F" oninput="setMusicVolume(this.value); document.getElementById('music-vol-txt').textContent=Math.round(this.value*100)+'%'"/>
          <span id="music-vol-txt" style="font-size:12px;font-weight:700">${volPct}%</span>
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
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
        </div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:16px 0 12px">
      <div class="subject-pill-bar" style="margin-bottom:0">
        <button type="button" class="subject-pill ${musicSourceFilter === '' ? 'active' : ''}" onclick="musicSourceFilter=''; renderEntertainmentPage()">${rmIcon('music', 13)} Tất cả (${allTracks.length})</button>
        <button type="button" class="subject-pill ${musicSourceFilter === 'synth' ? 'active' : ''}" onclick="musicSourceFilter='synth'; renderEntertainmentPage()">${rmIcon('sparkles', 13)} Nhạc Nền Học Bài</button>
        <button type="button" class="subject-pill ${musicSourceFilter === 'local' ? 'active' : ''}" onclick="musicSourceFilter='local'; renderEntertainmentPage()">${rmIcon('folder', 13)} Từ Máy Bạn (${localDeviceTracks.length})</button>
        <button type="button" class="subject-pill ${musicSourceFilter === 'shared' ? 'active' : ''}" onclick="musicSourceFilter='shared'; renderEntertainmentPage()">${rmIcon('globe', 13)} Lớp Chia Sẻ</button>
      </div>
      <input type="text" id="music-search-input" class="form-input" style="max-width:230px;padding:7px 12px" placeholder="Tìm tên bài, nghệ sĩ..." value="${escapeHtml(q)}" oninput="renderEntertainmentPage()"/>
    </div>

    ${filtered.length === 0 ? `<div class="empty-state">${rmIconBadge('music', 'teal', 26)}<p>Chưa có bài hát nào trong mục này. Bấm "Mở nhạc từ máy" hoặc "Chia sẻ link nhạc" nhé!</p></div>` : `
      <div class="music-track-list">
        ${filtered.map(t => {
          const isCurrent = active && active.id === t.id;
          const canDelete = !t.builtin && t.kind !== 'local' && currentUser && (staff || t.addedByUid === myUid);
          const kindBadge = t.kind === 'synth'
            ? `<span class="badge badge-primary">${rmIcon('music', 12)} Auto Focus</span>`
            : t.kind === 'local'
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
    `}
  `;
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
