// robertAi.js — Trợ lý AI học tập & Hỗ trợ Web "Robert Raumania" (V.1.6.1)

let robertAiOpen = false;
let robertAiWide = false;
let robertAiMode = 'auto'; // 'auto' | 'solve' | 'check' | 'web'
let robertAiSubject = '';
let robertAiPendingImage = '';
let robertAiSending = false;
let robertAiInteractionId = null;
let robertAiStatusCache = null;

const ROBERT_SUBJECT_OPTIONS = [
  '', 'Toán', 'Vật lí', 'Hóa học', 'Sinh học', 'Ngữ văn', 'Tiếng Anh', 'Lịch sử', 'Địa lý', 'Tin học', 'GDCD', 'Công nghệ'
];

let robertAiMessages = [
  {
    role: 'assistant',
    mode: 'auto',
    text:
      'Xin chào! Mình là **Robert Raumania** 🤖 — trợ lý học tập và hướng dẫn sử dụng **RMClass Manager V.1.6.1**.\n\n' +
      'Mình có thể giúp bạn:\n' +
      '• **Giải bài tập từng bước** nhiều môn (nhập đề bài hoặc đính kèm ảnh chụp / dán ảnh `Ctrl+V`).\n' +
      '• **Kiểm tra & soi lỗi sai** trong bài làm của bạn (chỉ rõ sai ở bước nào, vì sao sai và sửa lại cho đúng).\n' +
      '• **Hướng dẫn sử dụng Web/App**: Bảng điểm, Sơ đồ lớp, Điểm trật tự, Chat/Forum, Nhạc, Minigame, Banner, Wallpaper, Nhạc chủ đề...\n\n' +
      '🔒 *Cam kết bảo mật: Mình không truy cập và không trả lời bất kỳ thông tin cá nhân nào của tài khoản trên Web.*'
  }
];

function formatRobertMarkdownHtml(rawText) {
  let safe = escapeHtml(String(rawText || ''));
  const codeBlocks = [];

  safe = safe.replace(/```([A-Za-z0-9_-]*)\n?([\s\S]*?)```/g, (_, lang, body) => {
    const idx = codeBlocks.length;
    const langTag = lang ? `<div class="robert-code-lang">${lang}</div>` : '';
    codeBlocks.push(`<pre class="robert-code-block">${langTag}<code>${body.replace(/^\n+|\n+$/g, '')}</code></pre>`);
    return `%%RM_CODE_BLOCK_${idx}%%`;
  });

  safe = safe.replace(/`([^`\n]+)`/g, '<code class="robert-inline-code">$1</code>');
  safe = safe.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

  const lines = safe.split('\n');
  const htmlLines = [];
  let inList = false;

  for (const line of lines) {
    const t = line.trim();
    if (/^#{1,4}\s+/.test(t)) {
      if (inList) { htmlLines.push('</ul>'); inList = false; }
      htmlLines.push(`<div class="robert-md-h">${t.replace(/^#{1,4}\s+/, '')}</div>`);
    } else if (/^([•\-*]|\d+\.)\s+/.test(t)) {
      if (!inList) { htmlLines.push('<ul class="robert-md-list">'); inList = true; }
      htmlLines.push(`<li>${t.replace(/^([•\-*]|\d+\.)\s+/, '')}</li>`);
    } else {
      if (inList) { htmlLines.push('</ul>'); inList = false; }
      htmlLines.push(t === '' ? '<div class="robert-md-gap"></div>' : `<div>${line}</div>`);
    }
  }
  if (inList) htmlLines.push('</ul>');

  let out = htmlLines.join('');
  out = out.replace(/%%RM_CODE_BLOCK_(\d+)%%/g, (_, idx) => codeBlocks[Number(idx)] || '');
  return out;
}

async function fetchRobertAiStatus(force = false) {
  if (!currentUser) return null;
  if (!force && robertAiStatusCache) return robertAiStatusCache;
  try {
    const res = await apiCall('/api/ai/status');
    if (res && res.success) {
      robertAiStatusCache = res;
      renderRobertAiDrawerBody();
      return res;
    }
  } catch {}
  return null;
}

function openRobertAiDrawer(presetMode = null) {
  if (presetMode && ['auto', 'solve', 'check', 'web'].includes(presetMode)) {
    robertAiMode = presetMode;
  }
  robertAiOpen = true;
  renderRobertAiDrawerShell();
  const drawer = document.getElementById('robert-ai-drawer');
  if (drawer) {
    drawer.classList.remove('hidden');
    drawer.classList.toggle('wide', robertAiWide);
  }
  if (currentUser && typeof navigator !== 'undefined' && navigator.onLine !== false) {
    fetchRobertAiStatus(false);
  }
  setTimeout(() => {
    document.getElementById('robert-ai-input')?.focus();
  }, 80);
}

function closeRobertAiDrawer() {
  robertAiOpen = false;
  const drawer = document.getElementById('robert-ai-drawer');
  if (drawer) drawer.classList.add('hidden');
}

function toggleRobertAiWide() {
  robertAiWide = !robertAiWide;
  const drawer = document.getElementById('robert-ai-drawer');
  if (drawer) drawer.classList.toggle('wide', robertAiWide);
  const btn = document.getElementById('robert-wide-btn');
  if (btn) btn.innerHTML = `<i class="fas ${robertAiWide ? 'fa-compress-alt' : 'fa-expand-alt'}"></i>`;
}

function setRobertAiMode(mode) {
  robertAiMode = ['auto', 'solve', 'check', 'web'].includes(mode) ? mode : 'auto';
  renderRobertAiDrawerBody();
}

function setRobertAiSubject(subj) {
  robertAiSubject = String(subj || '');
}

function resetRobertAiConversation() {
  robertAiInteractionId = null;
  robertAiPendingImage = '';
  robertAiMessages = [robertAiMessages[0]];
  renderRobertAiDrawerBody();
  showToast('Đã bắt đầu cuộc trò chuyện mới với Robert Raumania.', 'info');
}

function applyRobertQuickPrompt(text, mode = 'auto') {
  if (!currentUser) {
    openRobertAiGuideModal();
    return;
  }
  robertAiMode = mode;
  renderRobertAiDrawerBody();
  const inputEl = document.getElementById('robert-ai-input');
  if (inputEl) {
    inputEl.value = text;
    inputEl.focus();
  }
}

function clearRobertPendingImage() {
  robertAiPendingImage = '';
  const wrap = document.getElementById('robert-ai-image-preview-wrap');
  if (wrap) {
    wrap.innerHTML = '';
    wrap.style.display = 'none';
  }
  const fileEl = document.getElementById('robert-ai-image-file');
  if (fileEl) fileEl.value = '';
}

function processRobertImageBlob(fileOrBlob) {
  if (!fileOrBlob) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / img.width, maxDim / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      robertAiPendingImage = canvas.toDataURL('image/jpeg', 0.82);
      renderRobertPendingImagePreview();
      showToast('Đã đính kèm ảnh bài tập / bài làm!', 'success');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(fileOrBlob);
}

function handleRobertImageUpload(input) {
  const file = input?.files?.[0];
  if (file) processRobertImageBlob(file);
}

function handleRobertInputPaste(e) {
  const items = e?.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type && item.type.startsWith('image/')) {
      const blob = item.getAsFile();
      if (blob) {
        e.preventDefault();
        processRobertImageBlob(blob);
        return;
      }
    }
  }
}

function renderRobertPendingImagePreview() {
  const wrap = document.getElementById('robert-ai-image-preview-wrap');
  if (!wrap) return;
  if (!robertAiPendingImage) {
    wrap.innerHTML = '';
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'flex';
  wrap.innerHTML = `
    <img src="${robertAiPendingImage}" alt="Ảnh đính kèm" class="robert-pending-thumb"/>
    <div style="flex:1;min-width:0">
      <div style="font-size:12px;font-weight:700;color:var(--primary-dark)">Đã đính kèm ảnh bài tập / bài làm</div>
      <small class="text-muted">Robert sẽ đọc nội dung từ ảnh này cùng câu hỏi của bạn.</small>
    </div>
    <button type="button" class="btn-icon" title="Gỡ ảnh" onclick="clearRobertPendingImage()"><i class="fas fa-times" style="color:var(--danger)"></i></button>
  `;
}

function copyRobertMessage(idx) {
  const msg = robertAiMessages[idx];
  if (!msg || !msg.text) return;
  navigator.clipboard?.writeText(msg.text).then(() => {
    showToast('Đã sao chép nội dung trả lời!', 'success');
  }).catch(() => {
    showToast('Không thể truy cập clipboard trên trình duyệt này.', 'warning');
  });
}

function renderRobertAiDrawerShell() {
  const drawer = document.getElementById('robert-ai-drawer');
  if (!drawer) return;
  if (!drawer.dataset.mounted) {
    drawer.dataset.mounted = '1';
    drawer.innerHTML = `
      <div class="robert-drawer-header">
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <div class="robert-avatar-badge">${rmIcon('robot', 22)}</div>
          <div style="min-width:0">
            <div style="font-weight:800;font-size:15px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span>Robert Raumania</span>
              <span class="version-pill" style="font-size:10px;padding:1px 7px">AI 1.6.0</span>
            </div>
            <div style="font-size:11.5px;opacity:0.9" id="robert-ai-status-line">Trợ lý học tập • Hỗ trợ Web • Bảo mật riêng tư</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:4px;flex-shrink:0">
          <button type="button" class="fmusic-btn" title="Hướng dẫn sử dụng &amp; cài đặt AI" onclick="openRobertAiGuideModal()"><i class="fas fa-book"></i></button>
          <button type="button" class="fmusic-btn" title="Cuộc trò chuyện mới" onclick="resetRobertAiConversation()"><i class="fas fa-plus"></i></button>
          <button type="button" id="robert-wide-btn" class="fmusic-btn desktop-utility-btn" title="Mở rộng khung chat" onclick="toggleRobertAiWide()"><i class="fas ${robertAiWide ? 'fa-compress-alt' : 'fa-expand-alt'}"></i></button>
          <button type="button" class="fmusic-btn" title="Đóng" onclick="closeRobertAiDrawer()"><i class="fas fa-times"></i></button>
        </div>
      </div>
      <div id="robert-drawer-body" class="robert-drawer-body"></div>
    `;
  }
  renderRobertAiDrawerBody();
}

function renderRobertAiDrawerBody() {
  const body = document.getElementById('robert-drawer-body');
  if (!body) return;

  const statusLine = document.getElementById('robert-ai-status-line');
  if (statusLine) {
    if (!currentUser) {
      statusLine.textContent = 'Đăng nhập để hỏi bài & kiểm tra lỗi sai';
    } else if (robertAiStatusCache && !robertAiStatusCache.configured) {
      statusLine.textContent = 'Chưa cấu hình GEMINI_API_KEY trên Server';
    } else if (robertAiStatusCache && !robertAiStatusCache.enabled) {
      statusLine.textContent = 'Admin đang tạm tắt trợ lý AI';
    } else {
      statusLine.textContent = 'Sẵn sàng giải bài, check lỗi & hướng dẫn Web';
    }
  }

  const aiEnabledOnUi = systemSettings?.enableAiAssistant !== false || isAdmin();
  const modePlaceholder =
    robertAiMode === 'solve'
      ? 'Nhập đề bài tập (hoặc dán/tải ảnh đề bài)...'
      : robertAiMode === 'check'
        ? 'Dán đề bài + bài làm của bạn (hoặc gửi ảnh vở) để Robert soi lỗi sai...'
        : robertAiMode === 'web'
          ? 'Hỏi cách dùng RMClass Web (VD: xuất bảng điểm, cài banner, wallpaper, nhạc chủ đề...)'
          : 'Hỏi bài tập, nhờ check lỗi sai, hoặc hỏi cách dùng Web... (Ctrl+V để dán ảnh)';

  body.innerHTML = `
    <div class="robert-privacy-pill">
      ${rmIcon('lock', 13)} <span>Không truy cập &amp; không trả lời thông tin cá nhân trên Web</span>
    </div>

    ${!currentUser ? `
      <div class="robert-guest-box">
        <div style="margin-bottom:8px">${rmIconBadge('robot', 'blue', 26)}</div>
        <h4 style="margin:0 0 6px;color:var(--primary-dark)">Trợ lý AI Robert Raumania (V.1.6.1)</h4>
        <p class="text-muted" style="font-size:12.5px;line-height:1.5;margin-bottom:12px">
          Hỗ trợ giải bài tập nhiều môn, kiểm tra lỗi sai từng bước từ chữ hoặc ảnh chụp, và hướng dẫn sử dụng toàn bộ tính năng Web RMClass Manager.
        </p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn-primary btn-sm" onclick="closeRobertAiDrawer(); openQuickAuthTab('login')"><i class="fas fa-sign-in-alt"></i> Đăng nhập để dùng AI</button>
          <button type="button" class="btn-secondary btn-sm" onclick="openRobertAiGuideModal()"><i class="fas fa-book"></i> Xem hướng dẫn</button>
        </div>
      </div>
    ` : !aiEnabledOnUi ? `
      <div class="robert-guest-box">
        ${rmIconBadge('lock', 'amber', 26)}
        <h4 style="margin:8px 0 6px;color:#92400E">Trợ lý AI đang tạm tắt bởi Quản trị viên</h4>
        <p class="text-muted" style="font-size:12.5px">Admin hiện tạm tắt tính năng AI trong Tools Quản trị. Bạn vẫn có thể xem hướng dẫn sử dụng ở nút Quyển sách phía trên.</p>
      </div>
    ` : `
      <div class="robert-mode-bar">
        <button type="button" class="robert-mode-pill ${robertAiMode === 'auto' ? 'active' : ''}" onclick="setRobertAiMode('auto')">${rmIcon('sparkles', 12)} Tự động</button>
        <button type="button" class="robert-mode-pill ${robertAiMode === 'solve' ? 'active' : ''}" onclick="setRobertAiMode('solve')">${rmIcon('math', 12)} Giải bài</button>
        <button type="button" class="robert-mode-pill ${robertAiMode === 'check' ? 'active' : ''}" onclick="setRobertAiMode('check')">${rmIcon('check', 12)} Check lỗi sai</button>
        <button type="button" class="robert-mode-pill ${robertAiMode === 'web' ? 'active' : ''}" onclick="setRobertAiMode('web')">${rmIcon('globe', 12)} Hỏi về Web</button>
        <select id="robert-ai-subject" class="robert-subject-select" onchange="setRobertAiSubject(this.value)" title="Chọn môn học (tùy chọn)">
          ${ROBERT_SUBJECT_OPTIONS.map(s => `<option value="${escapeHtml(s)}" ${robertAiSubject === s ? 'selected' : ''}>${s ? escapeHtml(s) : 'Môn: Chung'}</option>`).join('')}
        </select>
      </div>

      ${robertAiStatusCache && !robertAiStatusCache.configured ? `
        <div class="robert-config-warn">
          <span>${rmIcon('warning', 14)} Máy chủ chưa có <code>GEMINI_API_KEY</code>.</span>
          <button type="button" class="btn-secondary btn-sm" style="padding:2px 8px;font-size:11px" onclick="openRobertAiGuideModal()">Xem cách cài</button>
        </div>
      ` : ''}

      <div class="robert-messages-wrap" id="robert-messages-wrap">
        ${robertAiMessages.map((m, idx) => `
          <div class="robert-msg-row ${m.role === 'user' ? 'user' : 'assistant'}">
            ${m.role === 'assistant' ? `<div class="robert-msg-ico">${rmIcon('robot', 16)}</div>` : ''}
            <div class="robert-msg-bubble ${m.blockedPrivacy ? 'privacy-refusal' : ''}">
              ${m.image ? `<img src="${m.image}" alt="Ảnh gửi kèm" class="robert-msg-img"/>` : ''}
              <div class="robert-msg-text">${formatRobertMarkdownHtml(m.text)}</div>
              ${m.role === 'assistant' && idx > 0 ? `
                <div class="robert-msg-foot">
                  <button type="button" class="robert-copy-btn" onclick="copyRobertMessage(${idx})"><i class="fas fa-copy"></i> Sao chép</button>
                </div>
              ` : ''}
            </div>
          </div>
        `).join('')}
        ${robertAiSending ? `
          <div class="robert-msg-row assistant">
            <div class="robert-msg-ico">${rmIcon('robot', 16)}</div>
            <div class="robert-msg-bubble"><em>Robert Raumania đang suy nghĩ &amp; kiểm tra...</em></div>
          </div>
        ` : ''}
      </div>

      <div class="robert-quick-strip">
        <button type="button" class="robert-quick-chip" onclick="applyRobertQuickPrompt('Giải từng bước bài tập sau giúp mình: ', 'solve')">📐 Giải bài tập</button>
        <button type="button" class="robert-quick-chip" onclick="applyRobertQuickPrompt('Kiểm tra bài làm của mình dưới đây xem sai bước nào và sửa lại cho đúng:\\nĐề bài: ...\\nBài làm của mình: ...', 'check')">🔍 Check lỗi sai</button>
        <button type="button" class="robert-quick-chip" onclick="applyRobertQuickPrompt('Hướng dẫn mình cách cài Ảnh Banner, Wallpaper cá nhân và Nhạc chủ đề tài khoản trên RMClass.', 'web')">🎨 Đổi Banner/Nhạc</button>
        <button type="button" class="robert-quick-chip" onclick="applyRobertQuickPrompt('Cách xem điểm, tự nhập điểm bằng phím Enter và xuất file Excel/Word bảng điểm ở đâu?', 'web')">📊 Bảng điểm &amp; Xuất</button>
      </div>

      <div id="robert-ai-image-preview-wrap" class="robert-pending-wrap" style="display:none"></div>

      <div class="robert-composer">
        <input type="file" id="robert-ai-image-file" accept="image/*" style="display:none" onchange="handleRobertImageUpload(this)"/>
        <button type="button" class="robert-attach-btn" title="Tải ảnh chụp đề bài hoặc bài làm (hoặc Ctrl+V dán ảnh)" onclick="document.getElementById('robert-ai-image-file')?.click()">
          <i class="fas fa-camera"></i>
        </button>
        <textarea id="robert-ai-input" class="robert-textarea" rows="2" placeholder="${escapeHtml(modePlaceholder)}" onpaste="handleRobertInputPaste(event)" onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); sendRobertAiMessage(); }"></textarea>
        <button type="button" class="robert-send-btn" ${robertAiSending ? 'disabled' : ''} onclick="sendRobertAiMessage()" title="Gửi câu hỏi">
          <i class="fas ${robertAiSending ? 'fa-spinner fa-spin' : 'fa-paper-plane'}"></i>
        </button>
      </div>
    `}
  `;

  renderRobertPendingImagePreview();
  const listEl = document.getElementById('robert-messages-wrap');
  if (listEl) listEl.scrollTop = listEl.scrollHeight;
}

async function sendRobertAiMessage() {
  if (robertAiSending || !currentUser) return;
  const inputEl = document.getElementById('robert-ai-input');
  const message = inputEl ? inputEl.value.trim() : '';
  const image = robertAiPendingImage || '';

  if (!message && !image) {
    showToast('Vui lòng nhập câu hỏi hoặc đính kèm ảnh bài tập!', 'warning');
    return;
  }

  robertAiMessages.push({
    role: 'user',
    mode: robertAiMode,
    text: message || (robertAiMode === 'check' ? '[Gửi ảnh nhờ kiểm tra lỗi sai]' : '[Gửi ảnh nhờ giải bài tập]'),
    image
  });
  if (inputEl) inputEl.value = '';
  const sentImage = image;
  clearRobertPendingImage();
  robertAiSending = true;
  renderRobertAiDrawerBody();

  try {
    const history = robertAiMessages
      .slice(-7, -1)
      .map(m => ({ role: m.role, text: m.text }));

    const res = await apiCall('/api/ai/chat', 'POST', {
      message,
      mode: robertAiMode,
      subject: robertAiSubject,
      image: sentImage,
      previousInteractionId: robertAiInteractionId,
      history
    });

    if (res && res.success) {
      if (res.interactionId) robertAiInteractionId = res.interactionId;
      robertAiMessages.push({
        role: 'assistant',
        mode: res.mode || robertAiMode,
        blockedPrivacy: Boolean(res.blockedPrivacy),
        text: res.reply || 'Mình đã xử lý xong yêu cầu của bạn.'
      });
    } else {
      robertAiMessages.push({
        role: 'assistant',
        text: `⚠️ ${res?.message || 'Không thể kết nối tới Robert Raumania lúc này.'}`
      });
    }
  } catch (err) {
    robertAiMessages.push({
      role: 'assistant',
      text: '⚠️ Lỗi kết nối tới máy chủ AI. Hãy kiểm tra mạng hoặc thử lại sau nhé!'
    });
  } finally {
    robertAiSending = false;
    trimRobertAiMemory(typeof isPotatoMode === 'function' && isPotatoMode());
    renderRobertAiDrawerBody();
  }
}

function trimRobertAiMemory(clearAllImages = false) {
  const maxMessages = typeof isPotatoMode === 'function' && isPotatoMode() ? 12 : 20;
  if (robertAiMessages.length > maxMessages) {
    robertAiMessages = [robertAiMessages[0], ...robertAiMessages.slice(-(maxMessages - 1))];
  }
  let keptNewestImage = clearAllImages;
  for (let i = robertAiMessages.length - 1; i >= 0; i--) {
    if (robertAiMessages[i]?.image) {
      if (keptNewestImage) {
        delete robertAiMessages[i].image;
      } else {
        keptNewestImage = true;
      }
    }
  }
}

function openRobertAiGuideModal() {
  const adminTipHtml = isAdmin() ? `
    <div style="background:linear-gradient(155deg,#FFF8E1,#FFFBEB);border:1.5px solid #FDE68A;border-radius:12px;padding:12px 14px;margin-bottom:12px">
      <div style="font-weight:800;color:#92400E;margin-bottom:6px"><i class="fas fa-key"></i> Dành riêng cho Quản trị viên (Cài API Key &amp; Deploy)</div>
      <ol style="padding-left:18px;font-size:12.5px;line-height:1.6;margin:0">
        <li>Lấy khóa API tại <strong>Google AI Studio</strong> (<code>https://aistudio.google.com/apikey</code>).</li>
        <li>Trên máy local: mở file <code>.env</code> và thêm <code>GEMINI_API_KEY=khóa_của_bạn</code> (tùy chọn <code>GEMINI_MODEL=gemini-4-hydrogen</code> hoặc <code>gemini-3.5-flash-lite</code>).</li>
        <li>Trên <strong>Railway</strong>: vào <em>Service → Variables</em> → thêm <code>GEMINI_API_KEY</code> rồi chờ server khởi động lại.</li>
        <li>Bạn có thể bật/tắt nhanh AI trong <strong>Quản lý → Tools Admin</strong> (mục <em>Trợ lý AI Robert Raumania</em>). Chi tiết đầy đủ xem file <code>HUONG-DAN-AI-ROBERT-RAUMANIA.md</code>.</li>
      </ol>
    </div>
  ` : '';

  openModal(`
    <div class="modal-title">${rmIcon('robot', 20)} Hướng Dẫn Sử Dụng AI Robert Raumania (V.1.6.1)</div>
    <div style="max-height:66vh;overflow-y:auto;padding-right:4px">
      <div style="background:linear-gradient(135deg,#EFF6FF,#EEF2FF);border:1.5px solid #BFDBFE;border-radius:12px;padding:12px 14px;margin-bottom:12px">
        <div style="font-weight:800;color:#1E3A8A;margin-bottom:6px">1. Ba chế độ hỗ trợ chính</div>
        <ul style="padding-left:18px;font-size:12.5px;line-height:1.6;margin:0">
          <li><strong>📐 Giải bài tập:</strong> Chọn môn học (Toán, Lý, Hóa, Sinh, Văn, Anh...) và gửi đề bài bằng chữ hoặc chụp/dán ảnh (<code>Ctrl+V</code>) để nhận lời giải từng bước.</li>
          <li><strong>🔍 Check lỗi sai:</strong> Gửi cả <em>Đề bài + Bài làm của bạn</em> (hoặc ảnh vở ghi). Robert sẽ chỉ rõ bạn sai ở bước nào, giải thích nguyên nhân và viết lại cách làm đúng.</li>
          <li><strong>🌐 Hỏi về Web:</strong> Hỏi mọi thao tác trên RMClass Manager như nhập điểm, xuất Excel/Word, Sơ đồ lớp, Trật tự, Minigame, cài Banner/Wallpaper/Nhạc chủ đề, Chạy Offline...</li>
        </ul>
      </div>

      <div style="background:linear-gradient(135deg,#FFF1F2,#FFF5F5);border:1.5px solid #FECDD3;border-radius:12px;padding:12px 14px;margin-bottom:12px">
        <div style="font-weight:800;color:#9F1239;margin-bottom:6px">🔒 2. Nguyên tắc bảo mật riêng tư tuyệt đối</div>
        <p style="font-size:12.5px;line-height:1.55;margin:0">
          Robert Raumania <strong>không kết nối vào dữ liệu tài khoản</strong> và <strong>từ chối trả lời mọi thông tin cá nhân trên Web</strong> (tên thật/biệt danh thành viên, email, mật khẩu, mã HS, mã lớp, bảng điểm hay thông tin riêng tư của bất kỳ ai). Để xem điểm của chính bạn, hãy vào mục <strong>Bảng điểm</strong>.
        </p>
      </div>

      ${adminTipHtml}

      <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:12px 14px">
        <div style="font-weight:700;color:var(--primary-dark);margin-bottom:4px">📘 Tài liệu hướng dẫn chi tiết</div>
        <p class="text-muted" style="font-size:12px;margin:0">
          Mã nguồn đã kèm sẵn tệp hướng dẫn đầy đủ tại thư mục gốc dự án: <code>HUONG-DAN-AI-ROBERT-RAUMANIA.md</code> (bao gồm ví dụ đặt câu hỏi chuẩn, cấu hình biến môi trường Railway và lưu ý tự push lên GitHub).
        </p>
      </div>
    </div>
    <div class="form-actions" style="margin-top:14px">
      ${currentUser ? `<button type="button" class="btn-primary" onclick="closeModal(); openRobertAiDrawer()">${rmIcon('robot', 14)} Mở Robert Raumania</button>` : ''}
      <button type="button" class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}
