// chat.js — Khung chat chung cho lớp học (tối ưu DOM incremental, mượt mà không khựng)

let currentChatClassId = null;
let chatListener = null;
let renderedChatIds = new Set();

function initChatPage() {
  const sel = document.getElementById('chat-class-select');
  const lockedBadge = document.getElementById('chat-locked-class-badge');
  const chatContent = document.getElementById('chat-content');
  const staff = isStaff();

  if (chatListener) { chatListener(); chatListener = null; }
  renderedChatIds.clear();

  // Học sinh chỉ thấy & truy cập đúng lớp mình tham gia
  const accessibleClasses = sortClassesAZ(staff
    ? Object.values(allClasses)
    : Object.values(allClasses).filter(c => c.id === currentUser?.classId || Boolean(c.students?.[currentUser?.uid])));

  if (!staff) {
    if (accessibleClasses.length === 0) {
      if (sel) { sel.innerHTML = ''; sel.style.display = 'none'; }
      if (lockedBadge) lockedBadge.style.display = 'none';
      if (chatContent) {
        chatContent.innerHTML = `
          <div class="module-locked-screen" style="background:linear-gradient(160deg,#EFF6FF,#DBEAFE);border-color:#93C5FD">
            ${rmIconBadge('school', 'blue', 30)}
            <h3 style="color:#1E3A8A">Bạn Chưa Tham Gia Lớp Học Nào</h3>
            <p style="color:#1E40AF">Khung Chat hoạt động theo từng lớp: bạn cần tham gia lớp học trước để xem và trò chuyện cùng bạn bè trong lớp đó.</p>
            <button type="button" class="btn-primary" onclick="openJoinClassByCodeModal()"><i class="fas fa-key"></i> Nhập mã vào lớp ngay</button>
          </div>
        `;
      }
      return;
    }

    if (accessibleClasses.length === 1) {
      const onlyCls = accessibleClasses[0];
      if (sel) {
        sel.innerHTML = `<option value="${onlyCls.id}">${escapeHtml(onlyCls.name)}</option>`;
        sel.value = onlyCls.id;
        sel.style.display = 'none';
      }
      if (lockedBadge) {
        lockedBadge.innerHTML = `${rmIcon('school', 13)} Lớp ${escapeHtml(onlyCls.name)}`;
        lockedBadge.style.display = 'inline-flex';
      }
      loadClassChat();
      return;
    }
  }

  if (sel) {
    sel.style.display = '';
    sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
      accessibleClasses.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  }
  if (lockedBadge) lockedBadge.style.display = 'none';

  const defaultClass = (currentUser?.classId && accessibleClasses.some(c => c.id === currentUser.classId))
    ? currentUser.classId
    : (accessibleClasses[0]?.id || '');
  if (defaultClass && sel) {
    sel.value = defaultClass;
    loadClassChat();
  }
}

async function loadClassChat() {
  const classId = document.getElementById('chat-class-select')?.value;
  if (!classId) return;
  currentChatClassId = classId;

  if (chatListener) { chatListener(); chatListener = null; }
  renderedChatIds.clear();

  const cls = allClasses[classId] || {};
  const chatContent = document.getElementById('chat-content');
  const staff = isStaff();

  if (!staff && typeof systemSettings !== 'undefined' && systemSettings.lockChat) {
    chatContent.innerHTML = renderLockedModuleHtml(
      'lock',
      'Khung Chat Lớp Đang Tạm Khóa',
      'Quản trị viên hiện đang tạm tắt tính năng nhắn tin toàn hệ thống để bảo trì hoặc ổn định lớp học. Vui lòng quay lại sau khi công tắc được mở lại!',
      'Quay về Trang chủ',
      "navigateTo('home')"
    );
    return;
  }

  chatContent.innerHTML = `<div class="empty-state">${rmIconBadge('refresh', 'blue', 26)}<p>Đang kết nối phòng chat lớp ${escapeHtml(cls.name || '')}...</p></div>`;

  const res = await apiCall(`/api/chat/${classId}`);
  if (!res.success) {
    chatContent.innerHTML = `<div class="empty-state">${rmIconBadge('lock', 'amber', 26)}<p>${escapeHtml(res.message || 'Bạn không thể truy cập chat lớp này!')}</p></div>`;
    return;
  }
  if (!staff && res.lockChat) {
    chatContent.innerHTML = renderLockedModuleHtml(
      'lock',
      'Khung Chat Lớp Đang Tạm Khóa',
      'Quản trị viên hiện đang tạm khóa nhắn tin toàn hệ thống. Vui lòng quay lại sau!',
      'Quay về Trang chủ',
      "navigateTo('home')"
    );
    return;
  }

  renderChatShell(cls, res.messages || []);

  // Lắng nghe từng tin nhắn mới/xóa (không re-render cả danh sách)
  const maxChatMsgs = typeof getMaxChatDomMessages === 'function' ? getMaxChatDomMessages() : 60;
  if (firebaseDb) {
    const ref = firebaseDb.ref(`chat/${classId}`).limitToLast(maxChatMsgs);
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
  const chatLockedWarn = (typeof systemSettings !== 'undefined' && systemSettings.lockChat)
    ? `<span class="badge badge-warning">${rmIcon('lock', 12)} Đang khóa với HS</span>`
    : `<span class="badge badge-success">${rmIcon('wifi', 13)} Trực tuyến</span>`;
  document.getElementById('chat-content').innerHTML = `
    <div class="chat-container">
      <div class="chat-header-bar">
        <div>
          <strong style="color:var(--primary-dark);font-size:15px">${rmIcon('chat', 17)} Phòng Chat Lớp ${escapeHtml(cls.name || '')}</strong>
          <div style="font-size:12px;color:var(--text-secondary)">${stuCount} thành viên • Cập nhật tức thì</div>
        </div>
        ${chatLockedWarn}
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

  const maxMsgs = typeof getMaxChatDomMessages === 'function' ? getMaxChatDomMessages() : 60;
  const trimmedInitial = initialMessages.slice(-maxMsgs);
  const frag = document.createDocumentFragment();
  trimmedInitial.forEach(m => {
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

  const profileClick = m.senderUid ? `onclick="openUserProfileModal('${escapeHtml(m.senderUid)}')"` : '';
  const row = document.createElement('div');
  row.id = `chat-msg-${m.id}`;
  row.className = `chat-row ${isMine ? 'mine' : ''}`;
  row.innerHTML = `
    <div class="chat-avatar ${m.senderUid ? 'clickable-user-trigger' : ''}" ${profileClick} title="Xem hồ sơ &amp; nhạc chủ đề">${renderAvatarHtml(uObj, 'student')}</div>
    <div class="chat-bubble">
      <div class="chat-sender">
        <span class="${m.senderUid ? 'clickable-user-trigger' : ''}" ${profileClick}>${escapeHtml(m.senderName || 'Thành viên')}</span>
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

  // Giới hạn DOM tin nhắn theo Potato Machine / Tiêu chuẩn để tiết kiệm RAM
  const maxMsgs = typeof getMaxChatDomMessages === 'function' ? getMaxChatDomMessages() : 60;
  while (box.children.length > maxMsgs) {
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

function cleanupChatModule(clearDom = true) {
  if (chatListener) {
    try { chatListener(); } catch {}
    chatListener = null;
  }
  renderedChatIds.clear();
  if (clearDom) {
    const el = document.getElementById('chat-content');
    if (el) {
      el.innerHTML = `<div class="empty-state">${typeof rmIconBadge === 'function' ? rmIconBadge('chat', 'indigo', 26) : ''}<p>Chọn lớp để vào phòng Chat</p></div>`;
    }
  }
}
