// seating.js — Sơ đồ lớp học 2 dãy, chỉnh thông số từng dãy, quản lý điểm qua sơ đồ

let currentSeatingClassId = null;
let seatingListener = null;

function initSeatingPage() {
  const sel = document.getElementById('seating-class-select');
  sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
    Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  if (isStaff()) {
    document.getElementById('seating-admin-controls').style.display = 'flex';
  }
}

function loadSeatingMap() {
  const classId = document.getElementById('seating-class-select').value;
  if (!classId) return;
  currentSeatingClassId = classId;
  if (seatingListener) { seatingListener(); seatingListener = null; }

  seatingListener = listenToClass(classId, (cls) => {
    if (!cls) return;
    allClasses[classId] = cls;
    renderSeatingMap(cls);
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

function renderSeatingMap(cls) {
  const map = normalizeSeatingMap(cls.seatingMap);
  const staff = isStaff();

  let html = `
    <div class="seating-legend">
      <div class="legend-item"><div class="legend-box" style="background:#E3F2FD;border:2px solid var(--primary-light)"></div> Có học sinh</div>
      <div class="legend-item"><div class="legend-box" style="background:var(--bg);border:2px solid var(--border)"></div> Chỗ trống</div>
      ${staff ? '<div class="legend-item"><div class="legend-box" style="background:#FFF8E1;border:2px solid var(--secondary)"></div> Đang chọn</div>' : ''}
      <span style="margin-left:auto;color:var(--text-secondary);font-size:13px">
        📐 Dãy 1: ${map.aisle1.rows}×${map.aisle1.cols} &nbsp;|&nbsp; Dãy 2: ${map.aisle2.rows}×${map.aisle2.cols}
      </span>
    </div>
    <div class="classroom-map">
      <div class="classroom-top">
        <div class="teacher-desk">🖊️ BẢN TRÌNH CHIẾU / BỤC GIẢNG</div>
      </div>
      <div class="seating-aisles-container">
  `;

  // Render Dãy 1 (Trái)
  html += renderAisleGrid(1, 'Dãy 1 (Trái)', map.aisle1, map.seats, staff);

  // Lối đi ở giữa
  html += `<div class="aisle-divider">LỐI ĐI</div>`;

  // Render Dãy 2 (Phải)
  html += renderAisleGrid(2, 'Dãy 2 (Phải)', map.aisle2, map.seats, staff);

  html += `</div></div>`;

  if (staff) {
    html += `
      <div class="admin-section" style="margin-top:20px">
        <div class="admin-section-header">
          <div class="admin-section-title"><i class="fas fa-users-cog"></i> Quản lý vị trí & Điểm theo sơ đồ</div>
        </div>
        <div id="seat-assignment-panel">
          <p class="text-muted">Nhấn vào bất kỳ ô ghế nào trên sơ đồ để gán học sinh hoặc mở bảng điểm của học sinh đó.</p>
        </div>
      </div>
    `;
  }

  document.getElementById('seating-content').innerHTML = html;
}

function renderAisleGrid(aisleNum, title, aisleConf, seats, staff) {
  let html = `
    <div class="seating-aisle-box">
      <div class="aisle-title">${title} (${aisleConf.rows} hàng × ${aisleConf.cols} cột)</div>
      <div class="seating-grid" style="
        display:grid;
        grid-template-columns: repeat(${aisleConf.cols}, 100px);
        gap:10px;
        justify-content:center;
      ">
  `;

  for (let r = 0; r < aisleConf.rows; r++) {
    for (let c = 0; c < aisleConf.cols; c++) {
      const seatKey = `d${aisleNum}_r${r}_c${c}`;
      // Tương thích ngược nếu từng lưu theo key cũ r0_c0
      const seat = seats[seatKey] || (aisleNum === 1 ? seats[`r${r}_c${c}`] : null);
      const uid = seat?.uid;
      const user = uid ? allUsers[uid] : null;
      const roleIcon = user?.classRole ? '⭐ ' : '';

      html += `<div class="seat-cell ${uid ? 'occupied' : 'empty'}"
        id="seat-${seatKey}"
        onclick="${staff ? `adminClickSeat(${aisleNum}, ${r}, ${c}, '${seatKey}', '${uid || ''}')` : uid ? `viewStudentGrades('${uid}')` : 'return'}"
        title="${user ? `${user.fullName || user.email}${user.classRole ? ` (${getClassRoleLabel(user.classRole)})` : ''}` : `Dãy ${aisleNum} - Hàng ${r + 1}, Cột ${c + 1}`}">
        <span class="seat-num">H${r + 1}-C${c + 1}</span>
        ${uid && user ? `
          <span class="seat-avatar" style="width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(user, '🎓')}</span>
          <span class="seat-name">${roleIcon}${truncate(user.fullName || user.email, 11)}</span>
          ${user.nickname ? `<span class="seat-nickname">🏷️ ${truncate(user.nickname, 10)}</span>` : ''}
        ` : `<span style="font-size:20px;color:var(--border)">💺</span><span class="seat-name" style="color:var(--text-light)">Trống</span>`}
      </div>`;
    }
  }

  html += `</div></div>`;
  return html;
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

function adminClickSeat(aisle, row, col, seatKey, currentUid) {
  const cls = allClasses[currentSeatingClassId];
  if (!cls) return;
  const students = cls.students || {};
  const studentList = Object.keys(students)
    .map(uid => allUsers[uid])
    .filter(Boolean);

  document.querySelectorAll('.seat-cell.selected').forEach(el => el.classList.remove('selected'));
  const seatEl = document.getElementById(`seat-${seatKey}`);
  if (seatEl) seatEl.classList.add('selected');

  const currentStudent = currentUid ? allUsers[currentUid] : null;
  const panel = document.getElementById('seat-assignment-panel');
  panel.innerHTML = `
    <p style="font-size:14px;font-weight:600;margin-bottom:12px">
      📍 Dãy ${aisle} — Hàng ${row + 1}, Cột ${col + 1}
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
}

async function assignSeat(aisle, row, col) {
  const uid = document.getElementById('seat-student-select').value;
  try {
    const res = await apiCall(`/api/class/${currentSeatingClassId}/seating-map/seat`, 'PUT', {
      aisle, row, col, uid: uid || null
    });
    if (res.success) {
      showToast(uid ? 'Đã gán học sinh vào ghế! 🪑' : 'Đã xóa học sinh khỏi ghế!', 'success');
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
      <strong style="color:var(--primary-dark);display:block;margin-bottom:8px">📘 Dãy 1 (Bên trái)</strong>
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
      <strong style="color:var(--primary-dark);display:block;margin-bottom:8px">📗 Dãy 2 (Bên phải)</strong>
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
      showToast(`Đã cập nhật sơ đồ 2 dãy thành công! ✅`, 'success');
      closeModal();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch (err) {
    showToast('Lỗi kết nối!', 'error');
  }
}
