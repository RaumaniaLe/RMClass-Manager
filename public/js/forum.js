// forum.js — Bảng Forum cho học sinh & thành viên đăng bài, thảo luận, thả tim, bình luận

let cachedForumPosts = [];
let forumListenerBound = false;
let forumRef = null;
let forumValueHandler = null;
let pendingForumImage = '';

async function initForumPage() {
  if (firebaseDb && !forumListenerBound) {
    forumListenerBound = true;
    forumRef = firebaseDb.ref('forum');
    forumValueHandler = () => {
      if (document.getElementById('page-forum')?.classList.contains('active')) {
        loadForumPosts();
      }
    };
    forumRef.on('value', forumValueHandler);
  }
  await loadForumPosts();
}

async function loadForumPosts() {
  try {
    const res = await apiCall('/api/forum');
    if (res.success) {
      cachedForumPosts = res.posts || [];
      renderForumPosts();
    } else {
      document.getElementById('forum-content').innerHTML = `<div class="empty-state">${rmIconBadge('warning', 'amber', 26)}<p>${escapeHtml(res.message)}</p></div>`;
    }
  } catch {
    document.getElementById('forum-content').innerHTML = `<div class="empty-state">${rmIconBadge('warning', 'amber', 26)}<p>Không tải được bài viết Forum!</p></div>`;
  }
}

function renderForumPosts() {
  const container = document.getElementById('forum-content');
  if (!container) return;

  const staff = isStaff();
  const isLocked = typeof systemSettings !== 'undefined' && systemSettings.lockForum;
  if (!staff && isLocked) {
    container.innerHTML = renderLockedModuleHtml(
      'lock',
      'Diễn Đàn (Forum) Đang Tạm Khóa',
      'Quản trị viên hiện đang tạm khóa hoạt động đăng bài & bình luận trên Diễn đàn. Vui lòng quay lại sau khi công tắc được mở lại!',
      'Quay về Trang chủ',
      "navigateTo('home')"
    );
    return;
  }

  const catFilter = document.getElementById('forum-filter-cat')?.value || '';
  const list = cachedForumPosts.filter(p => !catFilter || p.category === catFilter);

  const staffLockBanner = (staff && isLocked)
    ? `<div class="admin-notice" style="background:#FFFBEB;border-color:#FCD34D;color:#92400E;margin-bottom:14px">${rmIcon('lock', 15)} <span><strong>Diễn đàn đang KHÓA đối với học sinh.</strong> Chỉ Giáo viên &amp; Admin mới có thể xem/đăng lúc này.</span></div>`
    : '';

  if (list.length === 0) {
    container.innerHTML = staffLockBanner + `
      <div class="empty-state">
        ${rmIconBadge('forum', 'cyan', 26)}
        <p>Chưa có bài viết nào trong mục này. Hãy bấm "Đăng bài viết" để chia sẻ cùng lớp!</p>
      </div>
    `;
    return;
  }

  const myUid = currentUser?.uid;

  container.innerHTML = staffLockBanner + `<div class="forum-list">` + list.map(post => {
    const authorObj = allUsers[post.authorUid] || { avatar: post.authorAvatar, role: post.authorRole };
    const likesObj = post.likes || {};
    const likeCount = Object.keys(likesObj).length;
    const isLiked = Boolean(likesObj[myUid]);
    const commentsList = Object.values(post.comments || {}).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const canDelPost = staff || post.authorUid === myUid;

    const catColor = post.category === 'Hỏi bài'
      ? 'badge-primary'
      : post.category === 'Chia sẻ'
        ? 'badge-success'
        : post.category === 'Góp ý'
          ? 'badge-warning'
          : 'badge-danger';

    const roleTag = post.authorRole === 'admin'
      ? `<span class="role-badge role-admin">${rmRoleIcon('admin', 11)} Admin</span>`
      : post.authorRole === 'modder'
        ? `<span class="role-badge role-modder">${rmRoleIcon('modder', 11)} Modder</span>`
        : post.authorRole === 'teacher'
          ? `<span class="role-badge role-teacher">${rmRoleIcon('teacher', 11)} Giáo viên</span>`
          : post.authorClassRole
            ? getClassRoleBadge(post.authorClassRole)
            : `<span class="role-badge role-student">${rmRoleIcon('student', 11)} Học sinh</span>`;

    const deferImages = typeof shouldDeferForumImages === 'function' && shouldDeferForumImages();
    const imageHtml = post.image
      ? (deferImages
        ? `<div class="forum-deferred-img-box"><span class="text-muted" style="font-size:12px"><i class="fas fa-image"></i> Ảnh bài viết đang tạm ẩn để tiết kiệm RAM</span><button type="button" class="btn-secondary btn-sm" data-deferred-src="${escapeHtml(post.image)}" onclick="revealDeferredForumImage(this)">Xem ảnh</button></div>`
        : `<div class="forum-post-image-wrap"><img src="${escapeHtml(post.image)}" alt="Ảnh bài viết" class="forum-post-image" loading="lazy" decoding="async" onclick="openForumImageZoom(this.src)"/></div>`)
      : '';

    return `
      <div class="forum-post-card">
        <div class="forum-post-header">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="podium-avatar ${post.authorUid ? 'clickable-user-trigger' : ''}" style="width:40px;height:40px" ${post.authorUid ? `onclick="openUserProfileModal('${escapeHtml(post.authorUid)}')"` : ''} title="Xem hồ sơ &amp; nhạc chủ đề">${renderAvatarHtml(authorObj, 'student')}</div>
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <strong class="${post.authorUid ? 'clickable-user-trigger' : ''}" ${post.authorUid ? `onclick="openUserProfileModal('${escapeHtml(post.authorUid)}')"` : ''}>${escapeHtml(post.authorName || 'Thành viên')}</strong>
                ${authorObj?.nickname ? `<span class="nickname-badge" style="padding:1px 6px;font-size:10px">${rmIcon('tag', 10)} ${escapeHtml(authorObj.nickname)}</span>` : ''}
                ${roleTag}
              </div>
              <div class="text-muted" style="font-size:11.5px">
                ${rmIcon('clock', 11)} ${new Date(post.createdAt).toLocaleString('vi-VN')}
                ${post.classId && allClasses[post.classId] ? ` • ${rmIcon('school', 11)} Lớp ${escapeHtml(allClasses[post.classId].name)}` : ''}
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="badge ${catColor}">${escapeHtml(post.category || 'Thảo luận')}</span>
            ${canDelPost ? `<button class="btn-icon" title="Xóa bài" onclick="deleteForumPost('${post.id}')"><i class="fas fa-trash" style="color:var(--danger)"></i></button>` : ''}
          </div>
        </div>

        <div class="forum-post-title">${escapeHtml(post.title)}</div>
        <div class="forum-post-body">${escapeHtml(post.content)}</div>
        ${imageHtml}

        <div class="forum-post-actions">
          <button class="btn-sm ${isLiked ? 'btn-danger' : 'btn-secondary'}" onclick="toggleForumLike('${post.id}')">
            <i class="fas fa-heart"></i> ${isLiked ? 'Đã thích' : 'Thích'} (${likeCount})
          </button>
          <span class="text-muted" style="font-size:13px"><i class="fas fa-comment"></i> ${commentsList.length} bình luận</span>
        </div>

        <div class="forum-comments-box">
          ${commentsList.map(c => {
            const canDelCmt = staff || c.authorUid === myUid;
            return `
              <div class="forum-comment-item">
                <div>
                  <strong style="color:var(--primary-dark)">${escapeHtml(c.authorName || 'Thành viên')}:</strong>
                  <span>${escapeHtml(c.text)}</span>
                  <small class="text-muted" style="margin-left:6px">${new Date(c.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</small>
                </div>
                ${canDelCmt ? `<button class="btn-icon" style="padding:2px 4px" onclick="deleteForumComment('${post.id}','${c.id}')"><i class="fas fa-times" style="color:var(--danger);font-size:11px"></i></button>` : ''}
              </div>
            `;
          }).join('')}
          <div style="display:flex;gap:8px;margin-top:4px">
            <input type="text" id="cmt-input-${post.id}" class="form-input" style="padding:7px 10px;font-size:13px" placeholder="Viết bình luận (Enter để gửi)..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); submitForumComment('${post.id}'); }"/>
            <button class="btn-primary btn-sm" onclick="submitForumComment('${post.id}')"><i class="fas fa-paper-plane"></i></button>
          </div>
        </div>
      </div>
    `;
  }).join('') + `</div>`;
}

function openCreateForumPostModal(defaultCategory = 'Hỏi bài') {
  if (!isStaff() && typeof systemSettings !== 'undefined' && systemSettings.lockForum) {
    showToast('Diễn đàn hiện đang bị Quản trị viên tạm khóa!', 'warning');
    return;
  }
  pendingForumImage = '';
  const placeholderHint = defaultCategory === 'Báo lỗi'
    ? 'VD: Lỗi không hiển thị nút X trên màn hình điện thoại...'
    : 'VD: Hỏi cách giải bài tập Toán trang 45...';
  openModal(`
    <div class="modal-title"><i class="fas ${defaultCategory === 'Báo lỗi' ? 'fa-bug' : 'fa-pen'}"></i> ${defaultCategory === 'Báo lỗi' ? 'Báo Cáo Lỗi (Bug Report)' : 'Đăng bài viết lên Forum'}</div>
    <div class="form-group">
      <label>Tiêu đề bài viết *</label>
      <input type="text" id="forum-post-title" class="form-input" placeholder="${placeholderHint}"/>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Chủ đề</label>
        <select id="forum-post-cat" class="form-select" style="width:100%">
          <option value="Hỏi bài" ${defaultCategory === 'Hỏi bài' ? 'selected' : ''}>Hỏi bài</option>
          <option value="Thảo luận" ${defaultCategory === 'Thảo luận' ? 'selected' : ''}>Thảo luận</option>
          <option value="Chia sẻ" ${defaultCategory === 'Chia sẻ' ? 'selected' : ''}>Chia sẻ</option>
          <option value="Góp ý" ${defaultCategory === 'Góp ý' ? 'selected' : ''}>Góp ý</option>
          <option value="Báo lỗi" ${defaultCategory === 'Báo lỗi' ? 'selected' : ''}>Báo lỗi (Bug Report)</option>
        </select>
      </div>
      <div class="form-group">
        <label>Gắn lớp (tùy chọn)</label>
        <select id="forum-post-class" class="form-select" style="width:100%">
          <option value="">Chung toàn trường</option>
          ${sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}" ${currentUser?.classId === c.id ? 'selected' : ''}>Lớp ${escapeHtml(c.name)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Nội dung *</label>
      <textarea id="forum-post-content" class="form-input" rows="4" placeholder="Viết câu hỏi, tài liệu hoặc ý kiến chia sẻ với mọi người..."></textarea>
    </div>
    <div class="form-group">
      <label><i class="fas fa-image"></i> Đính kèm hình ảnh (tùy chọn)</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <input type="file" id="forum-post-img-file" accept="image/*" style="display:none" onchange="handleForumImageUpload(this)"/>
        <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('forum-post-img-file').click()">
          <i class="fas fa-upload"></i> Chọn ảnh từ máy
        </button>
        <input type="text" id="forum-post-img-url" class="form-input" style="flex:1;min-width:170px" placeholder="Hoặc dán link ảnh https://..." oninput="previewForumImageUrl(this.value)"/>
        <button type="button" class="btn-danger btn-sm" id="forum-img-clear" style="display:none" onclick="clearForumImage()"><i class="fas fa-times"></i></button>
      </div>
      <div id="forum-img-preview-box" style="display:none;text-align:center;background:#F4F8FB;padding:10px;border-radius:8px;border:1px dashed var(--border)">
        <img id="forum-img-preview" src="" alt="Xem trước" style="max-width:100%;max-height:180px;border-radius:6px"/>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitForumPost()"><i class="fas fa-paper-plane"></i> Đăng bài</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

function handleForumImageUpload(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 900;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w >= h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      pendingForumImage = dataUrl;
      document.getElementById('forum-post-img-url').value = '';
      showForumImagePreview(dataUrl);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function previewForumImageUrl(url) {
  const trimmed = url.trim();
  if (/^https:\/\/.+/i.test(trimmed)) {
    pendingForumImage = trimmed;
    showForumImagePreview(trimmed);
  } else if (!trimmed) {
    clearForumImage();
  }
}

function showForumImagePreview(src) {
  const box = document.getElementById('forum-img-preview-box');
  const img = document.getElementById('forum-img-preview');
  const clr = document.getElementById('forum-img-clear');
  if (box && img) {
    img.src = src;
    box.style.display = 'block';
  }
  if (clr) clr.style.display = 'inline-flex';
}

function clearForumImage() {
  pendingForumImage = '';
  const box = document.getElementById('forum-img-preview-box');
  const inp = document.getElementById('forum-post-img-url');
  const file = document.getElementById('forum-post-img-file');
  const clr = document.getElementById('forum-img-clear');
  if (box) box.style.display = 'none';
  if (inp) inp.value = '';
  if (file) file.value = '';
  if (clr) clr.style.display = 'none';
}

function openForumImageZoom(src) {
  openModal(`
    <div style="text-align:center">
      <img src="${escapeHtml(src)}" alt="Ảnh phóng to" style="max-width:100%;max-height:72vh;border-radius:10px"/>
    </div>
    <div class="form-actions" style="justify-content:center">
      <button class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

async function submitForumPost() {
  const title = document.getElementById('forum-post-title').value.trim();
  const content = document.getElementById('forum-post-content').value.trim();
  const category = document.getElementById('forum-post-cat').value;
  const classId = document.getElementById('forum-post-class').value;

  if (!title || !content) {
    showToast('Vui lòng nhập đầy đủ tiêu đề và nội dung!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/forum', 'POST', { title, content, category, classId, image: pendingForumImage });
    if (res.success) {
      pendingForumImage = '';
      showToast('Đã đăng bài viết lên Forum!', 'success');
      closeModal();
      await loadForumPosts();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function toggleForumLike(postId) {
  try {
    const res = await apiCall(`/api/forum/${postId}/like`, 'POST');
    if (res.success) {
      await loadForumPosts();
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function submitForumComment(postId) {
  const inp = document.getElementById(`cmt-input-${postId}`);
  if (!inp) return;
  const text = inp.value.trim();
  if (!text) return;

  try {
    const res = await apiCall(`/api/forum/${postId}/comments`, 'POST', { text });
    if (res.success) {
      inp.value = '';
      await loadForumPosts();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteForumPost(postId) {
  const ok = await confirmDialog({
    title: 'Xóa bài viết Forum',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Bài viết và toàn bộ bình luận bên dưới sẽ bị xóa vĩnh viễn!'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/forum/${postId}`, 'DELETE');
    if (res.success) {
      showToast('Đã xóa bài viết!', 'success');
      await loadForumPosts();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function deleteForumComment(postId, commentId) {
  const ok = await confirmDialog({
    title: 'Xóa bình luận',
    icon: 'fa-trash',
    tone: 'danger',
    message: 'Bạn có chắc muốn xóa bình luận này?'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/forum/${postId}/comments/${commentId}`, 'DELETE');
    if (res.success) {
      await loadForumPosts();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function revealDeferredForumImage(btn) {
  const src = btn?.getAttribute('data-deferred-src');
  const box = btn?.closest('.forum-deferred-img-box');
  if (!src || !box) return;
  const wrap = document.createElement('div');
  wrap.className = 'forum-post-image-wrap';
  const img = document.createElement('img');
  img.src = src;
  img.alt = 'Ảnh bài viết';
  img.className = 'forum-post-image';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.onclick = () => {
    if (typeof openForumImageZoom === 'function') openForumImageZoom(img.src);
  };
  wrap.appendChild(img);
  box.replaceWith(wrap);
}

function cleanupForumModule(clearDom = true) {
  if (forumRef && forumValueHandler) {
    try { forumRef.off('value', forumValueHandler); } catch {}
  }
  forumRef = null;
  forumValueHandler = null;
  forumListenerBound = false;
  pendingForumImage = '';
  if (clearDom) {
    cachedForumPosts = [];
    const el = document.getElementById('forum-content');
    if (el) {
      el.innerHTML = `<div class="empty-state">${typeof rmIconBadge === 'function' ? rmIconBadge('forum', 'cyan', 26) : ''}<p>Đang chờ tải bài viết diễn đàn...</p></div>`;
    }
  }
}
