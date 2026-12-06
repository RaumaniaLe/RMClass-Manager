// chat.js — Khung chat chung cho lớp học (tối ưu DOM incremental, mượt mà không khựng)

let currentChatClassId = null;
let chatListener = null;
let renderedChatIds = new Set();

function initChatPage() {
  const sel = document.getElementById('chat-class-select');
  sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
    Object.values(allClasses).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

  const defaultClass = currentUser?.classId || Object.keys(allClasses)[0] || '';
  if (defaultClass && allClasses[defaultClass]) {
    sel.value = defaultClass;
    loadClassChat();
  }
}

async function loadClassChat() {
  const classId = document.getElementById('chat-class-select').value;
  if (!classId) return;
  currentChatClassId = classId;

  if (chatListener) { chatListener(); chatListener = null; }
  renderedChatIds.clear();

  const cls = allClasses[classId] || {};
  const chatContent = document.getElementById('chat-content');
  chatContent.innerHTML = `<div class="empty-state">${rmIconBadge('refresh', 'blue', 26)}<p>Đang kết nối phòng chat lớp ${escapeHtml(cls.name || '')}...</p></div>`;

  const res = await apiCall(`/api/chat/${classId}`);
  if (!res.success) {
    chatContent.innerHTML = `<div class="empty-state">${rmIconBadge('lock', 'amber', 26)}<p>${escapeHtml(res.message || 'Bạn không thể truy cập chat lớp này!')}</p></div>`;
    return;
  }

  renderChatShell(cls, res.messages || []);

  // Lắng nghe từng tin nhắn mới/xóa (không re-render cả danh sách)
  if (firebaseDb) {
    const ref = firebaseDb.ref(`chat/${classId}`).limitToLast(60);
    const onAdded = (snap) => {
      const m = snap.val();
      if (!m || !m.id || renderedChatIds.has(m.id)) return;
      appendChatMessageEl(m, true);
    };
    const onRemoved = (snap) => {
      const id = snap.key;
      if (!id) return;
      renderedChatIds.delete(id);
      const el = document.getElementById(`chat-msg-${id}`);
      if (el) el.remove();
    };
    ref.on('child_added', onAdded);
    ref.on('child_removed', onRemoved);
    chatListener = () => {
      ref.off('child_added', onAdded);
      ref.off('child_removed', onRemoved);
    };
  }
}

function renderChatShell(cls, initialMessages) {
  const stuCount = Object.keys(cls.students || {}).length;
  document.getElementById('chat-content').innerHTML = `
    <div class="chat-container">
      <div class="chat-header-bar">
        <div>
          <strong style="color:var(--primary-dark);font-size:15px">${rmIcon('chat', 17)} Phòng Chat Lớp ${escapeHtml(cls.name || '')}</strong>
          <div style="font-size:12px;color:var(--text-secondary)">${stuCount} thành viên • Cập nhật tức thì</div>
        </div>
        <span class="badge badge-success">${rmIcon('wifi', 13)} Trực tuyến</span>
      </div>
      <div class="chat-messages" id="chat-messages-box"></div>
      <div class="chat-input-bar">
        <input type="text" id="chat-input-text" class="form-input" style="flex:1" placeholder="Nhập tin nhắn trao đổi cùng lớp (Enter để gửi)..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); sendChatMessage(); }"/>
        <button class="btn-primary" onclick="sendChatMessage()"><i class="fas fa-paper-plane"></i> <span>Gửi</span></button>
      </div>
    </div>
  `;

  const box = document.getElementById('chat-messages-box');
  if (!initialMessages || initialMessages.length === 0) {
    box.innerHTML = `<div id="chat-empty-hint" class="empty-state" style="padding:40px 12px">${rmIconBadge('chat', 'indigo', 26)}<p>Chưa có tin nhắn nào. Hãy gửi lời chào tới lớp!</p></div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  initialMessages.forEach(m => {
    if (!m || !m.id || renderedChatIds.has(m.id)) return;
    renderedChatIds.add(m.id);
    frag.appendChild(createChatMessageNode(m));
  });
  box.appendChild(frag);
  scrollChatBottom();
}

function createChatMessageNode(m) {
  const staff = isStaff();
  const myUid = currentUser?.uid;
  const isMine = m.senderUid === myUid;
  const uObj = allUsers[m.senderUid] || { avatar: m.senderAvatar, role: m.senderRole };
  const roleTag = m.senderRole === 'admin'
    ? `<span class="role-badge role-admin" style="padding:1px 6px;font-size:10px">${rmRoleIcon('admin', 11)} Admin</span>`
    : m.senderRole === 'modder'
      ? `<span class="role-badge role-modder" style="padding:1px 6px;font-size:10px">${rmRoleIcon('modder', 11)} Modder</span>`
      : m.senderRole === 'teacher'
        ? `<span class="role-badge role-teacher" style="padding:1px 6px;font-size:10px">${rmRoleIcon('teacher', 11)} GV</span>`
        : m.senderClassRole
          ? `<span class="class-role-badge" style="padding:1px 6px;font-size:10px">${escapeHtml(getClassRoleLabel(m.senderClassRole))}</span>`
          : '';

  const canDelete = (staff || isMine) && !String(m.id).startsWith('temp_');
  const senderNick = uObj?.nickname || '';
  const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';

  const row = document.createElement('div');
  row.id = `chat-msg-${m.id}`;
  row.className = `chat-row ${isMine ? 'mine' : ''}`;
  row.innerHTML = `
    <div class="chat-avatar">${renderAvatarHtml(uObj, 'student')}</div>
    <div class="chat-bubble">
      <div class="chat-sender">
        <span>${escapeHtml(m.senderName || 'Thành viên')}</span>
        ${senderNick ? `<span class="nickname-badge" style="padding:1px 6px;font-size:10px">${rmIcon('tag', 10)} ${escapeHtml(senderNick)}</span>` : ''}
        ${roleTag}
      </div>
      <div class="chat-text">${escapeHtml(m.text)}</div>
      <div class="chat-time">
        <span>${timeStr}</span>
        ${canDelete ? `<i class="fas fa-trash" style="cursor:pointer;opacity:0.7" title="Xóa tin nhắn" onclick="deleteChatMessage('${m.id}')"></i>` : ''}
      </div>
    </div>
  `;
  return row;
}

function appendChatMessageEl(m, shouldScroll = true) {
  const box = document.getElementById('chat-messages-box');
  if (!box) return;
  const emptyHint = document.getElementById('chat-empty-hint');
  if (emptyHint) emptyHint.remove();

  renderedChatIds.add(m.id);
  box.appendChild(createChatMessageNode(m));

  // Giữ DOM tối đa 100 tin để luôn nhẹ và không lag
  while (box.children.length > 100) {
    const first = box.firstElementChild;
    if (first) {
      renderedChatIds.delete(first.id.replace('chat-msg-', ''));
      first.remove();
    }
  }

  if (shouldScroll) scrollChatBottom();
}

function scrollChatBottom() {
  const box = document.getElementById('chat-messages-box');
  if (!box) return;
  requestAnimationFrame(() => {
    box.scrollTop = box.scrollHeight;
  });
}

async function sendChatMessage() {
  const inp = document.getElementById('chat-input-text');
  if (!inp || !currentChatClassId) return;
  const text = inp.value.trim();
  if (!text) return;

  inp.value = '';
  inp.focus();

  // Optimistic UI: hiển thị tin nhắn ngay lập tức
  const tempId = 'temp_' + Date.now();
  const tempMsg = {
    id: tempId,
    text,
    senderUid: currentUser.uid,
    senderName: currentUser.fullName || currentUser.email,
    senderRole: currentUser.role,
    senderClassRole: allUsers[currentUser.uid]?.classRole || currentUser.classRole || '',
    senderAvatar: allUsers[currentUser.uid]?.avatar || currentUser.avatar || '',
    timestamp: Date.now()
  };
  appendChatMessageEl(tempMsg, true);

  try {
    const res = await apiCall(`/api/chat/${currentChatClassId}`, 'POST', { text });
    const tempEl = document.getElementById(`chat-msg-${tempId}`);
    renderedChatIds.delete(tempId);

    if (res.success && res.message) {
      if (tempEl) tempEl.remove();
      if (!renderedChatIds.has(res.message.id)) {
        appendChatMessageEl(res.message, true);
      }
    } else {
      if (tempEl) tempEl.remove();
      showToast('Lỗi gửi tin nhắn: ' + res.message, 'error');
      inp.value = text;
    }
  } catch {
    const tempEl = document.getElementById(`chat-msg-${tempId}`);
    if (tempEl) tempEl.remove();
    renderedChatIds.delete(tempId);
    showToast('Lỗi kết nối!', 'error');
    inp.value = text;
  }
}

async function deleteChatMessage(msgId) {
  const ok = await confirmDialog({
    title: 'Xóa tin nhắn',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Tin nhắn này sẽ bị gỡ khỏi phòng chat chung của lớp.'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/chat/${currentChatClassId}/${msgId}`, 'DELETE');
    if (res.success) {
      const el = document.getElementById(`chat-msg-${msgId}`);
      if (el) el.remove();
      renderedChatIds.delete(msgId);
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}
