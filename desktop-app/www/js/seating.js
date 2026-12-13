// seating.js — Sơ đồ lớp học 2 dãy + Bảng đen/Bục giảng trực quan cho PC & Mobile (Class patch 1.2.2)

let currentSeatingClassId = null;
let seatingListener = null;
let seatingViewMode = ''; // 'both-fit' | 'both-wide' | 'aisle-1' | 'aisle-2'
let seatingSearchQuery = '';
let seatingQuickPickUid = '';
let seatingSwapMode = false;
let seatingSwapFirst = null; // { aisle, row, col, uid, seatKey }

function filterSeatingByStudent(q = '') {
  seatingSearchQuery = String(q || '').trim().toLowerCase();
  document.querySelectorAll('#seating-content .seat-cell').forEach(cell => {
    const nameHay = (cell.dataset.hay || '').toLowerCase();
    cell.classList.toggle('search-hit', Boolean(seatingSearchQuery && nameHay.includes(seatingSearchQuery)));
  });
}

function selectQuickPickStudentForSeat(uid) {
  seatingSwapMode = false;
  seatingSwapFirst = null;
  seatingQuickPickUid = seatingQuickPickUid === uid ? '' : uid;
  if (currentSeatingClassId && allClasses[currentSeatingClassId]) {
    renderSeatingMap(allClasses[currentSeatingClassId]);
  }
}

function toggleSeatingSwapMode() {
  seatingQuickPickUid = '';
  seatingSwapMode = !seatingSwapMode;
  seatingSwapFirst = null;
  if (currentSeatingClassId && allClasses[currentSeatingClassId]) {
    renderSeatingMap(allClasses[currentSeatingClassId]);
  }
}

function getActiveSeatingViewMode() {
  if (seatingViewMode) return seatingViewMode;
  return window.innerWidth <= 768 ? 'both-fit' : 'both-wide';
}

function setSeatingViewMode(mode) {
  seatingViewMode = mode;
  if (currentSeatingClassId && allClasses[currentSeatingClassId]) {
    renderSeatingMap(allClasses[currentSeatingClassId]);
  }
}

function initSeatingPage() {
  const sel = document.getElementById('seating-class-select');
  const sortedClasses = sortClassesAZ(Object.values(allClasses));
  sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
    sortedClasses.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

  if (isStaff()) {
    document.getElementById('seating-admin-controls').style.display = 'flex';
  }

  // Tự chọn lớp nếu người dùng đang thuộc lớp hoặc chỉ có 1 lớp
  const classIds = Object.keys(allClasses);
  const autoClassId = (currentUser?.classId && allClasses[currentUser.classId])
    ? currentUser.classId
    : (classIds.length === 1 ? classIds[0] : '');
  if (autoClassId) {
    sel.value = autoClassId;
    loadSeatingMap();
  }
}

function loadSeatingMap() {
  const classId = document.getElementById('seating-class-select').value;
  if (!classId) return;
  currentSeatingClassId = classId;
  if (seatingListener) { seatingListener(); seatingListener = null; }

  if (allClasses[classId]) {
    renderSeatingMap(allClasses[classId]);
  }

  seatingListener = listenToClass(classId, (cls) => {
    if (!cls) return;
    const savedCode = allClasses[classId]?.joinCode;
    allClasses[classId] = savedCode ? { ...cls, joinCode: savedCode } : cls;
    renderSeatingMap(allClasses[classId]);
  });
}

function normalizeSeatingMap(rawMap) {
  const map = rawMap || {};
  // Hỗ trợ dữ liệu cũ (chỉ có rows/cols) và dữ liệu mới (aisle1, aisle2)
  const aisle1 = map.aisle1 || {
    rows: Number(map.rows) || 5,
    cols: map.cols ? Math.max(1, Math.ceil(Number(map.cols) / 2)) : 3
  };
  const aisle2 = map.aisle2 || {
    rows: Number(map.rows) || 5,
    cols: map.cols ? Math.max(1, Math.floor(Number(map.cols) / 2)) : 3
  };
  return {
    aisle1: { rows: Number(aisle1.rows) || 5, cols: Number(aisle1.cols) || 3 },
    aisle2: { rows: Number(aisle2.rows) || 5, cols: Number(aisle2.cols) || 3 },
    seats: map.seats || {}
  };
}

function formatShortSeatName(fullName, mode) {
  const raw = (fullName || '').trim();
  if (!raw) return '';
  if (mode === 'both-fit') {
    const parts = raw.split(/\s+/);
    const last = parts[parts.length - 1] || raw;
    return truncate(last, 8);
  }
  return truncate(raw, 12);
}

function renderSeatingMap(cls) {
  const map = normalizeSeatingMap(cls.seatingMap);
  const staff = isStaff();
  const mode = getActiveSeatingViewMode();
  const stageClass = mode === 'both-fit'
    ? 'mode-both-fit'
    : mode === 'both-wide'
      ? 'mode-both-wide'
      : 'mode-single';

  const totalSeats = map.aisle1.rows * map.aisle1.cols + map.aisle2.rows * map.aisle2.cols;
  const seatedUids = new Set();
  for (let a = 1; a <= 2; a++) {
    const conf = a === 1 ? map.aisle1 : map.aisle2;
    for (let r = 0; r < conf.rows; r++) {
      for (let c = 0; c < conf.cols; c++) {
        const sk = `d${a}_r${r}_c${c}`;
        const seat = map.seats[sk] || (a === 1 ? map.seats[`r${r}_c${c}`] : null);
        if (seat?.uid && allUsers[seat.uid]) seatedUids.add(seat.uid);
      }
    }
  }
  const classStudentUids = typeof getValidClassStudentUids === 'function'
    ? getValidClassStudentUids(cls)
    : Object.keys(cls.students || {}).filter(uid => Boolean(allUsers[uid]));
  const unassignedStudents = sortUsersAZ(
    classStudentUids.filter(uid => !seatedUids.has(uid)).map(uid => allUsers[uid]).filter(Boolean)
  );
  if (seatingQuickPickUid && seatedUids.has(seatingQuickPickUid)) {
    seatingQuickPickUid = '';
  }

  let aislesHtml = '';
  if (mode === 'aisle-1') {
    aislesHtml = renderAisleGrid(1, 'Dãy 1 (Trái)', map.aisle1, map.seats, staff, mode);
  } else if (mode === 'aisle-2') {
    aislesHtml = renderAisleGrid(2, 'Dãy 2 (Phải)', map.aisle2, map.seats, staff, mode);
  } else {
    aislesHtml = renderAisleGrid(1, 'Dãy 1 (Trái)', map.aisle1, map.seats, staff, mode)
      + `<div class="aisle-divider">LỐI ĐI</div>`
      + renderAisleGrid(2, 'Dãy 2 (Phải)', map.aisle2, map.seats, staff, mode);
  }

  let html = `
    <div class="seating-legend">
      <div class="legend-item"><div class="legend-box" style="background:#E3F2FD;border:2px solid var(--primary-light)"></div> Có HS (${seatedUids.size}/${classStudentUids.length})</div>
      <div class="legend-item"><div class="legend-box" style="background:var(--bg);border:2px solid var(--border)"></div> Chỗ trống (${Math.max(0, totalSeats - seatedUids.size)})</div>
      ${staff ? '<div class="legend-item"><div class="legend-box" style="background:#FFF8E1;border:2px solid var(--secondary)"></div> Đang chọn</div>' : ''}
      <span style="margin-left:auto;color:var(--text-secondary);font-size:12px">
        ${rmIcon('ruler', 13)} Dãy 1: ${map.aisle1.rows}×${map.aisle1.cols} &nbsp;|&nbsp; Dãy 2: ${map.aisle2.rows}×${map.aisle2.cols}
      </span>
    </div>

    <div class="seating-mode-bar">
      <div class="seating-mode-tabs">
        <button type="button" class="seating-mode-btn ${mode === 'both-fit' ? 'active' : ''}" onclick="setSeatingViewMode('both-fit')">
          <i class="fas fa-compress-alt"></i> Thu gọn 2 dãy
        </button>
        <button type="button" class="seating-mode-btn ${mode === 'both-wide' ? 'active' : ''}" onclick="setSeatingViewMode('both-wide')">
          ${rmIcon('seating', 14)} Cả 2 dãy (Chi tiết)
        </button>
        <button type="button" class="seating-mode-btn ${mode === 'aisle-1' ? 'active' : ''}" onclick="setSeatingViewMode('aisle-1')">
          <i class="fas fa-columns"></i> Dãy 1
        </button>
        <button type="button" class="seating-mode-btn ${mode === 'aisle-2' ? 'active' : ''}" onclick="setSeatingViewMode('aisle-2')">
          <i class="fas fa-columns"></i> Dãy 2
        </button>
        ${staff ? `
          <button type="button" class="seating-mode-btn ${seatingSwapMode ? 'active' : ''}" onclick="toggleSeatingSwapMode()" title="Bấm 2 ghế liên tiếp để đổi chỗ">
            <i class="fas fa-exchange-alt"></i> ${seatingSwapMode ? 'Đang bật Đổi chỗ' : 'Đổi chỗ 2 bạn'}
          </button>
        ` : ''}
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <input type="text" id="seating-search-q" class="form-input" style="padding:6px 10px;width:165px" value="${escapeHtml(seatingSearchQuery)}" placeholder="Tìm vị trí học sinh..." oninput="filterSeatingByStudent(this.value)"/>
      </div>
    </div>

    ${staff && unassignedStudents.length > 0 ? `
      <div class="seating-unassigned-bar">
        <div style="font-size:12px;font-weight:700;color:#1E3A8A;margin-bottom:6px">
          ${rmIcon('student', 13)} Chưa có chỗ ngồi (${unassignedStudents.length}) — bấm tên bạn rồi bấm trực tiếp vào ghế trên sơ đồ:
        </div>
        <div class="unassigned-chips-wrap">
          ${unassignedStudents.map(u => `
            <button type="button" class="unassigned-chip ${seatingQuickPickUid === u.uid ? 'active' : ''}" onclick="selectQuickPickStudentForSeat('${u.uid}')">
              ${escapeHtml(u.fullName || u.email)}
            </button>
          `).join('')}
        </div>
      </div>
    ` : ''}

    ${seatingSwapMode ? `
      <div class="admin-notice" style="margin-bottom:12px">
        <i class="fas fa-exchange-alt"></i>
        <span>${seatingSwapFirst ? `Đã chọn ghế 1 (${seatingSwapFirst.label}). Hãy bấm vào ghế thứ 2 để hoán đổi!` : 'Chế độ Đổi chỗ nhanh: Bấm vào ghế thứ nhất rồi bấm vào ghế thứ hai để đổi vị trí.'}</span>
      </div>
    ` : ''}

    <div class="classroom-map">
      <div class="classroom-stage ${stageClass}">
        <div class="classroom-top">
          <div class="chalkboard-banner">${rmIcon('board', 16)} BẢNG ĐEN / MÀN CHIẾU LỚP HỌC</div>
          <div class="teacher-desk">${rmIcon('desk', 15)} BỤC GIẢNG — BÀN GIÁO VIÊN</div>
        </div>
        <div class="seating-aisles-container">
          ${aislesHtml}
        </div>
      </div>
    </div>
  `;

  if (staff) {
    html += `
      <div class="admin-section" style="margin-top:16px">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-users-cog"></i> Quản lý vị trí &amp; Điểm theo sơ đồ</div>
        </div>
        <div id="seat-assignment-panel">
          <p class="text-muted">Nhấn vào bất kỳ ô ghế nào trên sơ đồ để gán học sinh, đổi chỗ hoặc mở bảng điểm của học sinh đó.</p>
        </div>
      </div>
    `;
  }

  document.getElementById('seating-content').innerHTML = html;
  if (seatingSearchQuery) filterSeatingByStudent(seatingSearchQuery);
}

function renderAisleGrid(aisleNum, title, aisleConf, seats, staff, mode = 'both-wide') {
  const shortTitle = mode === 'both-fit'
    ? `Dãy ${aisleNum} (${aisleNum === 1 ? 'Trái' : 'Phải'})`
    : `${title} (${aisleConf.rows} hàng × ${aisleConf.cols} cột)`;

  let html = `
    <div class="seating-aisle-box">
      <div class="aisle-title">${shortTitle}</div>
      <div class="seating-grid" style="--aisle-cols:${aisleConf.cols}">
  `;

  for (let r = 0; r < aisleConf.rows; r++) {
    for (let c = 0; c < aisleConf.cols; c++) {
      const seatKey = `d${aisleNum}_r${r}_c${c}`;
      // Tương thích ngược nếu từng lưu theo key cũ r0_c0
      const seat = seats[seatKey] || (aisleNum === 1 ? seats[`r${r}_c${c}`] : null);
      const uid = seat?.uid;
      const user = uid ? allUsers[uid] : null;
      const roleIcon = user?.classRole ? rmIcon('star', 11, 'rm-role-ico') : '';
      const coordLabel = mode === 'both-fit' ? `${r + 1}-${c + 1}` : `H${r + 1}-C${c + 1}`;
      const displayName = user ? formatShortSeatName(user.fullName || user.email, mode) : '';

      const clickAttr = staff
        ? `adminClickSeat(${aisleNum}, ${r}, ${c}, '${seatKey}', '${uid || ''}')`
        : uid
          ? `openSeatStudentModal('${uid}', ${aisleNum}, ${r}, ${c})`
          : 'return';

      const isSwapSel = Boolean(seatingSwapFirst && seatingSwapFirst.seatKey === seatKey);
      const hay = user ? escapeHtml(`${user.fullName || ''} ${user.nickname || ''} ${user.email || ''}`) : '';
      html += `<div class="seat-cell ${uid ? 'occupied' : 'empty'} ${isSwapSel ? 'selected' : ''}"
        id="seat-${seatKey}"
        data-hay="${hay}"
        onclick="${clickAttr}"
        title="${user ? `${escapeHtml(user.fullName || user.email)}${user.classRole ? ` (${escapeHtml(getClassRoleLabel(user.classRole))})` : ''}` : `Dãy ${aisleNum} - Hàng ${r + 1}, Cột ${c + 1}`}">
        <span class="seat-num">${coordLabel}</span>
        ${uid && user ? `
          <span class="seat-avatar">${renderAvatarHtml(user, 'student')}</span>
          <span class="seat-name">${roleIcon}${escapeHtml(displayName)}</span>
          ${user.nickname ? `<span class="seat-nickname">${rmIcon('tag', 10)} ${escapeHtml(truncate(user.nickname, 10))}</span>` : ''}
        ` : `<span class="seat-empty-icon">${rmIcon('seat', 18)}</span><span class="seat-name seat-empty-label">Trống</span>`}
      </div>`;
    }
  }

  html += `</div></div>`;
  return html;
}

function openSeatStudentModal(uid, aisleNum, r, c) {
  const u = allUsers[uid];
  if (!u) return;
  openModal(`
    <div class="modal-title"><i class="fas fa-chair"></i> Thông Tin Vị Trí Ngồi</div>
    <div style="display:flex;align-items:center;gap:14px;background:#F4F8FB;padding:14px;border-radius:10px;border:1px solid var(--border-light);margin-bottom:14px">
      <div class="podium-avatar clickable-user-trigger" onclick="closeModal(); openUserProfileModal('${escapeHtml(uid)}')" title="Xem hồ sơ &amp; nhạc chủ đề" style="width:52px;height:52px;font-size:24px">${renderAvatarHtml(u, 'student')}</div>
      <div>
        <div class="clickable-user-trigger" onclick="closeModal(); openUserProfileModal('${escapeHtml(uid)}')" style="font-size:16px;font-weight:800;color:var(--primary-dark)">${escapeHtml(u.fullName || u.email)}</div>
        <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">
          ${u.classRole ? getClassRoleBadge(u.classRole) : `<span class="badge badge-primary">${rmIcon('student', 13)} Thành viên</span>`}
          ${u.nickname ? `<span class="nickname-badge" style="margin:0">${rmIcon('tag', 11)} ${escapeHtml(u.nickname)}</span>` : ''}
        </div>
        <div class="text-muted" style="margin-top:6px">${rmIcon('mapPin', 13)} Dãy ${aisleNum} — Hàng ${r + 1}, Cột ${c + 1}</div>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="closeModal(); viewStudentGrades('${uid}')"><i class="fas fa-table"></i> Xem bảng điểm</button>
      <button class="btn-success" onclick="closeModal(); openUserProfileModal('${escapeHtml(uid)}')">${rmIcon('headphones', 14)} Hồ sơ &amp; Nhạc</button>
      <button class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

function truncate(str, maxLen) {
  if (!str) return '';
  return str.length > maxLen ? str.substring(0, maxLen) + '…' : str;
}

function viewStudentGrades(uid) {
  navigateTo('grades');
  setTimeout(async () => {
    const targetClassId = currentSeatingClassId || allUsers[uid]?.classId;
    if (targetClassId) {
      document.getElementById('grades-class-select').value = targetClassId;
      await loadGradesForClass();
      document.getElementById('grades-student-select').value = uid;
      loadStudentGrades();
    }
  }, 200);
}

async function adminClickSeat(aisle, row, col, seatKey, currentUid) {
  const cls = allClasses[currentSeatingClassId];
  if (!cls) return;

  if (seatingQuickPickUid) {
    const pickedUid = seatingQuickPickUid;
    seatingQuickPickUid = '';
    const res = await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
      aisle, row, col, uid: pickedUid
    });
    if (res.success) {
      showToast(`Đã xếp ${allUsers[pickedUid]?.fullName || 'học sinh'} vào Dãy ${aisle} H${row + 1}-C${col + 1}!`, 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
    return;
  }

  if (seatingSwapMode) {
    const label = `Dãy ${aisle} H${row + 1}-C${col + 1}`;
    if (!seatingSwapFirst) {
      seatingSwapFirst = { aisle, row, col, uid: currentUid || '', seatKey, label };
      document.querySelectorAll('.seat-cell.selected').forEach(el => el.classList.remove('selected'));
      document.getElementById(`seat-${seatKey}`)?.classList.add('selected');
      showToast(`Đã chọn ghế 1 (${label}). Bấm ghế 2 để đổi chỗ!`, 'info', 2200);
      return;
    }
    const first = seatingSwapFirst;
    seatingSwapFirst = null;
    if (first.seatKey === seatKey) {
      renderSeatingMap(cls);
      return;
    }
    if (!first.uid && !currentUid) {
      showToast('Cả hai ghế đều trống!', 'warning');
      renderSeatingMap(cls);
      return;
    }
    try {
      if (first.uid) {
        await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
          aisle, row, col, uid: first.uid
        });
      }
      if (currentUid) {
        await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
          aisle: first.aisle, row: first.row, col: first.col, uid: currentUid
        });
      } else {
        await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
          aisle: first.aisle, row: first.row, col: first.col, uid: null
        });
      }
      showToast('Đã hoán đổi vị trí thành công!', 'success');
    } catch {
      showToast('Lỗi hoán đổi vị trí!', 'error');
    }
    return;
  }

  const students = cls.students || {};
  const studentList = sortUsersAZ(Object.keys(students)
    .map(uid => allUsers[uid])
    .filter(Boolean));

  document.querySelectorAll('.seat-cell.selected').forEach(el => el.classList.remove('selected'));
  const seatEl = document.getElementById(`seat-${seatKey}`);
  if (seatEl) seatEl.classList.add('selected');

  const currentStudent = currentUid ? allUsers[currentUid] : null;
  const panel = document.getElementById('seat-assignment-panel');
  panel.innerHTML = `
    <p style="font-size:14px;font-weight:600;margin-bottom:12px">
      ${rmIcon('mapPin', 14)} Dãy ${aisle} — Hàng ${row + 1}, Cột ${col + 1}
      ${currentStudent ? ` &nbsp;|&nbsp; Đang ngồi: <span style="color:var(--primary)">${currentStudent.fullName || currentStudent.email}</span> ${getClassRoleBadge(currentStudent.classRole)}` : ''}
    </p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
      <div class="form-group" style="margin:0;flex:1;min-width:220px">
        <label>Chọn học sinh</label>
        <select id="seat-student-select" class="form-select" style="width:100%">
          <option value="">-- Bỏ trống ghế --</option>
          ${studentList.map(u => `<option value="${u.uid}" ${u.uid === currentUid ? 'selected' : ''}>${u.fullName || u.email}${u.nickname ? ` (${u.nickname})` : ''}</option>`).join('')}
        </select>
      </div>
      <button class="btn-primary" onclick="assignSeat(${aisle}, ${row}, ${col})">
        <i class="fas fa-chair"></i> Gán chỗ
      </button>
      ${currentUid ? `
        <button class="btn-success" onclick="viewStudentGrades('${currentUid}')">
          <i class="fas fa-edit"></i> Xem / Nhập điểm
        </button>
        <button class="btn-danger" onclick="clearSeat(${aisle}, ${row}, ${col})">
          <i class="fas fa-times"></i> Xóa khỏi ghế
        </button>
      ` : ''}
    </div>
  `;
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function assignSeat(aisle, row, col) {
  const uid = document.getElementById('seat-student-select').value;
  try {
    const res = await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
      aisle, row, col, uid: uid || null
    });
    if (res.success) {
      showToast(uid ? 'Đã gán học sinh vào ghế!' : 'Đã xóa học sinh khỏi ghế!', 'success');
      document.getElementById('seat-assignment-panel').innerHTML = '<p class="text-muted">Nhấn vào ghế để gán học sinh hoặc mở bảng điểm</p>';
      document.querySelectorAll('.seat-cell.selected').forEach(el => el.classList.remove('selected'));
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch (err) {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function clearSeat(aisle, row, col) {
  try {
    const res = await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
      aisle, row, col, uid: null
    });
    if (res.success) {
      showToast('Đã xóa học sinh khỏi ghế!', 'success');
      document.getElementById('seat-assignment-panel').innerHTML = '<p class="text-muted">Nhấn vào ghế để gán học sinh hoặc mở bảng điểm</p>';
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openSeatingConfig() {
  const cls = allClasses[currentSeatingClassId];
  if (!cls) {
    showToast('Vui lòng chọn lớp trước!', 'warning');
    return;
  }
  const map = normalizeSeatingMap(cls.seatingMap);

  openModal(`
    <div class="modal-title"><i class="fas fa-th"></i> Cấu hình sơ đồ 2 dãy</div>
    <div style="background:#F8FBFF;padding:12px;border-radius:8px;margin-bottom:14px">
      <strong style="color:var(--primary-dark);display:block;margin-bottom:8px"><i class="fas fa-columns"></i> Dãy 1 (Bên trái)</strong>
      <div class="form-row">
        <div class="form-group">
          <label>Số hàng (Dãy 1)</label>
          <input type="number" id="map-a1-rows" class="form-input" value="${map.aisle1.rows}" min="1" max="15"/>
        </div>
        <div class="form-group">
          <label>Số cột (Dãy 1)</label>
          <input type="number" id="map-a1-cols" class="form-input" value="${map.aisle1.cols}" min="1" max="10"/>
        </div>
      </div>
    </div>
    <div style="background:#F8FBFF;padding:12px;border-radius:8px;margin-bottom:14px">
      <strong style="color:var(--primary-dark);display:block;margin-bottom:8px"><i class="fas fa-columns"></i> Dãy 2 (Bên phải)</strong>
      <div class="form-row">
        <div class="form-group">
          <label>Số hàng (Dãy 2)</label>
          <input type="number" id="map-a2-rows" class="form-input" value="${map.aisle2.rows}" min="1" max="15"/>
        </div>
        <div class="form-group">
          <label>Số cột (Dãy 2)</label>
          <input type="number" id="map-a2-cols" class="form-input" value="${map.aisle2.cols}" min="1" max="10"/>
        </div>
      </div>
    </div>
    <div class="admin-notice">
      <i class="fas fa-info-circle"></i>
      Thay đổi kích thước sẽ giữ nguyên vị trí học sinh đã được gán trong từng dãy.
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="saveSeatingConfig()"><i class="fas fa-save"></i> Lưu cấu hình</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function saveSeatingConfig() {
  const a1Rows = Number(document.getElementById('map-a1-rows').value);
  const a1Cols = Number(document.getElementById('map-a1-cols').value);
  const a2Rows = Number(document.getElementById('map-a2-rows').value);
  const a2Cols = Number(document.getElementById('map-a2-cols').value);

  if ([a1Rows, a2Rows].some(v => v < 1 || v > 15) || [a1Cols, a2Cols].some(v => v < 1 || v > 10)) {
    showToast('Số hàng từ 1-15, số cột mỗi dãy từ 1-10!', 'warning');
    return;
  }

  const cls = allClasses[currentSeatingClassId];
  const existingSeats = cls?.seatingMap?.seats || {};

  try {
    const res = await apiCall(`/api/class/${currentSeatingClassId}/seating-map`, 'PUT', {
      aisle1: { rows: a1Rows, cols: a1Cols },
      aisle2: { rows: a2Rows, cols: a2Cols },
      seats: existingSeats
    });
    if (res.success) {
      showToast('Đã cập nhật sơ đồ 2 dãy thành công!', 'success');
      closeModal();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch (err) {
    showToast('Lỗi kết nối!', 'error');
  }
}

function cleanupSeatingModule(clearDom = true) {
  if (seatingListener) {
    try { seatingListener(); } catch {}
    seatingListener = null;
  }
  seatingSwapMode = false;
  seatingSwapFirst = null;
  seatingQuickPickUid = '';
  if (clearDom) {
    const el = document.getElementById('seating-content');
    if (el) {
      el.innerHTML = `<div class="empty-state">${typeof rmIconBadge === 'function' ? rmIconBadge('seating', 'green', 26) : ''}<p>Chọn lớp để xem sơ đồ chỗ ngồi 2 dãy</p></div>`;
    }
  }
}
