// grades.js — Bảng điểm dọc theo học kỳ, 2 ô dự phòng, điểm cộng, học sinh nhập (Enter lưu & khóa), xuất Excel/Word & In

const SMAS_DISCLAIMER = 'Chỉ là điểm của bạn đã biết, ko phải điểm nhập vô smas nên ko đc sử dụng để đối chiếu điểm số';

let currentGradesClassId = null;
let currentGradesUid = null;
let currentGradesData = {};
let gradesListener = null;
let saveTimer = null;
let activeSemesterFilter = 'all'; // 'all' | '1' | '2'

function getAllowedViewableStudents(cls) {
  const students = cls?.students || {};
  const allUids = Object.keys(students);
  if (isStaff()) return allUids;

  const myUid = currentUser?.uid;
  const myRole = (allUsers[myUid]?.classRole || currentUser?.classRole || '').toLowerCase();

  // Lớp trưởng được xem điểm tất cả học sinh trong lớp mình quản lý
  if (myRole === 'lop_truong' || myRole.includes('lớp trưởng')) {
    return allUids;
  }

  // Tổ trưởng được xem điểm các thành viên thuộc tổ mình quản lý
  if (myRole === 'to_truong' || myRole.includes('tổ trưởng')) {
    const allowedSet = new Set();
    if (myUid && students[myUid]) allowedSet.add(myUid);
    const groups = cls?.groups || {};
    Object.values(groups).forEach(grp => {
      const members = grp.members || {};
      if (members[myUid]) {
        Object.keys(members).forEach(mUid => {
          if (students[mUid]) allowedSet.add(mUid);
        });
      }
    });
    return Array.from(allowedSet);
  }

  // Học sinh thường chỉ xem điểm của chính mình
  return myUid && students[myUid] ? [myUid] : [];
}

function canReportTargetGrade(classId, targetUid) {
  if (!currentUser || !classId || !targetUid) return { allowed: false, isGroupLeader: false };
  if (isStaff()) return { allowed: true, isGroupLeader: false, groupName: '' };

  const myRole = (allUsers[currentUser.uid]?.classRole || currentUser.classRole || '').toLowerCase();
  if (myRole === 'lop_truong' || myRole.includes('lớp trưởng')) {
    return { allowed: true, isGroupLeader: false, groupName: '' };
  }

  if (myRole === 'to_truong' || myRole.includes('tổ trưởng')) {
    const groups = allClasses[classId]?.groups || {};
    for (const grp of Object.values(groups)) {
      const members = grp.members || {};
      if (members[currentUser.uid] && members[targetUid]) {
        return { allowed: true, isGroupLeader: true, groupName: grp.name || '' };
      }
    }
  }
  return { allowed: false, isGroupLeader: false };
}

function selectGradeStudentQuick(uid) {
  const sel = document.getElementById('grades-student-select');
  if (!sel) return;
  sel.value = uid;
  loadStudentGrades();
}

function initGradesPage() {
  const sel = document.getElementById('grades-class-select');
  sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
    Object.values(allClasses).map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  if (currentUser?.classId && allClasses[currentUser.classId]) {
    sel.value = currentUser.classId;
    loadGradesForClass();
  }
}

async function loadGradesForClass() {
  const classId = document.getElementById('grades-class-select').value;
  if (!classId) return;
  currentGradesClassId = classId;

  const cls = allClasses[classId];
  const viewableUids = getAllowedViewableStudents(cls);

  const sel = document.getElementById('grades-student-select');
  sel.innerHTML = '<option value="">-- Chọn học sinh --</option>';

  for (const uid of viewableUids) {
    const user = allUsers[uid];
    if (user) {
      const opt = document.createElement('option');
      opt.value = uid;
      const roleStr = user.classRole ? ` - ${getClassRoleLabel(user.classRole)}` : '';
      opt.textContent = `${user.fullName || user.email}${user.nickname ? ` (${user.nickname})` : ''}${roleStr}`;
      sel.appendChild(opt);
    }
  }

  // Nếu là học sinh thường hoặc chỉ có 1 lựa chọn là bản thân thì tự chọn
  if (currentUser?.role === 'student' && viewableUids.length <= 1 && viewableUids.includes(currentUser.uid)) {
    sel.value = currentUser.uid;
    loadStudentGrades();
  } else {
    const myRole = (allUsers[currentUser?.uid]?.classRole || currentUser?.classRole || '').toLowerCase();
    const isTT = myRole === 'to_truong' || myRole.includes('tổ trưởng');
    const isLT = myRole === 'lop_truong' || myRole.includes('lớp trưởng');
    const roleHint = isLT
      ? 'Bạn đang có quyền Lớp trưởng: có thể xem điểm tất cả thành viên trong lớp và tiếp nhận báo cáo sai điểm từ Tổ trưởng.'
      : isTT
        ? 'Bạn đang có quyền Tổ trưởng: chọn từng tổ viên để kiểm tra điểm đã nhập; nếu phát hiện sai sót, bấm "🚨 Báo cáo sai điểm" để gửi lên Lớp trưởng trở lên.'
        : 'Chọn học sinh để xem và nhập điểm';

    const chipsHtml = (isTT || isLT) && viewableUids.length > 0 ? `
      <div style="margin-top:14px;text-align:left;max-width:680px;margin-left:auto;margin-right:auto;background:white;padding:14px;border-radius:10px;border:1px solid var(--border-light)">
        <strong style="font-size:13px;color:var(--primary-dark)">${isTT ? '🚩 Chọn nhanh tổ viên để kiểm tra điểm:' : '⭐ Chọn nhanh học sinh trong lớp:'}</strong>
        <div class="member-check-chips">
          ${viewableUids.map(uid => {
            const stu = allUsers[uid];
            if (!stu) return '';
            const label = (stu.fullName || stu.email) + (uid === currentUser?.uid ? ' (Bạn)' : '');
            return `<button type="button" class="member-check-chip" onclick="selectGradeStudentQuick('${uid}')">🎓 ${escapeHtml(label)}</button>`;
          }).join('')}
        </div>
      </div>
    ` : '';

    document.getElementById('grades-content').innerHTML = `
      <div class="empty-state"><span>🎓</span><p>${roleHint}</p>${chipsHtml}</div>`;
  }
}

async function loadStudentGrades() {
  const uid = document.getElementById('grades-student-select').value;
  if (!uid || !currentGradesClassId) return;
  currentGradesUid = uid;

  if (gradesListener) { gradesListener(); gradesListener = null; }

  const user = allUsers[uid] || {};
  const cls = allClasses[currentGradesClassId] || {};
  const isSelfStudent = currentUser?.role === 'student' && currentUser?.uid === uid;
  const reportPerm = canReportTargetGrade(currentGradesClassId, uid);

  const infoBar = `
    <div class="smas-notice">
      <i class="fas fa-exclamation-triangle" style="font-size:18px;flex-shrink:0"></i>
      <span>${SMAS_DISCLAIMER}</span>
    </div>
    ${reportPerm.isGroupLeader && !isSelfStudent ? `
      <div class="admin-notice" style="background:linear-gradient(135deg,#FFF8E1,#FFF3E0);border-color:#FFB74D;color:#BF360C;margin-bottom:14px">
        <i class="fas fa-flag"></i>
        <span><strong>Chế độ Tổ trưởng kiểm tra điểm (${escapeHtml(reportPerm.groupName || 'Tổ của bạn')}):</strong> Đối chiếu các cột điểm tổ viên đã nhập; nếu phát hiện nhập sai, bấm nút <strong>🚨 Báo cáo sai điểm</strong> hoặc biểu tượng 🚨 cạnh tên môn để gửi thông báo cho <strong>Lớp trưởng trở lên</strong>.</span>
      </div>
    ` : ''}
    <div class="student-info-bar">
      <div class="student-avatar" style="width:56px;height:56px;border-radius:50%;background:#E3F2FD;display:flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(user, '🎓')}</div>
      <div class="student-info-text">
        <h3>${escapeHtml(user.fullName || user.email)} ${getClassRoleBadge(user.classRole)}</h3>
        <p>
          <i class="fas fa-id-card"></i> Mã HS: ${escapeHtml(user.studentCode || 'N/A')} &nbsp;|&nbsp;
          <i class="fas fa-chalkboard"></i> Lớp: ${escapeHtml(cls.name || '')}
          ${user.nickname ? `&nbsp;|&nbsp;<span class="nickname-badge">🏷️ ${escapeHtml(user.nickname)}</span>` : ''}
        </p>
        ${isSelfStudent ? `<p style="margin-top:6px;color:var(--info);font-size:12px"><i class="fas fa-info-circle"></i> Bạn có thể nhập điểm vào các ô trống và nhấn <strong>Enter</strong> (hoặc nút Lưu). Sau khi lưu, chỉ Admin/Giáo viên mới có quyền sửa.</p>` : ''}
      </div>
      <div class="no-print" style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        ${isSelfStudent ? `<button class="btn-success btn-sm" onclick="saveAllPendingStudentGrades()"><i class="fas fa-save"></i> Lưu điểm đã nhập</button>` : ''}
        ${reportPerm.allowed ? `<button class="btn-danger btn-sm" onclick="openGradeReportModal('${currentGradesClassId}', '${uid}')" title="Báo cáo sai điểm gửi Lớp trưởng trở lên"><i class="fas fa-flag"></i> Báo cáo sai điểm</button>` : ''}
        ${(isStaff() || currentUser?.uid === uid) ? `<button class="btn-secondary btn-sm" onclick="openSetNickname('${uid}')"><i class="fas fa-tag"></i> Biệt danh</button>` : ''}
        <button class="btn-secondary btn-sm" onclick="exportGradesExcel()" title="Xuất ra Excel"><i class="fas fa-file-excel" style="color:#2E7D32"></i> Excel</button>
        <button class="btn-secondary btn-sm" onclick="exportGradesWord()" title="Xuất ra Word"><i class="fas fa-file-word" style="color:#1565C0"></i> Word</button>
        <button class="btn-secondary btn-sm" onclick="printGrades()"><i class="fas fa-print"></i> In</button>
      </div>
    </div>
  `;

  document.getElementById('grades-content').innerHTML = infoBar + `<div id="grades-table-container"><div class="empty-state"><span>⏳</span><p>Đang tải điểm...</p></div></div>`;

  // Kiểm tra quyền & lấy dữ liệu điểm qua backend bảo mật trước
  const res = await apiCall(`/api/grades/${currentGradesClassId}/${uid}`);
  if (!res.success) {
    document.getElementById('grades-table-container').innerHTML = `<div class="empty-state"><span>🔒</span><p>${res.message || 'Không có quyền xem điểm!'}</p></div>`;
    return;
  }

  currentGradesData = res.grades || {};
  renderGradesTable(uid, currentGradesData);

  gradesListener = listenToGrades(currentGradesClassId, uid, (gradesData) => {
    currentGradesData = gradesData || {};
    renderGradesTable(uid, currentGradesData);
  });
}

function setSemesterFilter(filter) {
  activeSemesterFilter = filter;
  renderGradesTable(currentGradesUid, currentGradesData);
}

function renderGradesTable(uid, gradesData) {
  const container = document.getElementById('grades-table-container');
  if (!container) return;

  const staff = isStaff();
  const isSelfStudent = currentUser?.role === 'student' && currentUser?.uid === uid;
  const subjects = Object.values(allSubjects);

  if (subjects.length === 0) {
    container.innerHTML = `
      <div class="empty-state"><span>📚</span><p>Chưa có môn học. Admin cần khởi tạo môn học!</p>
      ${staff ? '<button class="btn-primary mt-16" onclick="initDefaultSubjects()">🚀 Khởi tạo môn học mặc định</button>' : ''}</div>`;
    return;
  }

  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');

  let html = `
    <div class="semester-tabs no-print">
      <button class="semester-tab ${activeSemesterFilter === 'all' ? 'active' : ''}" onclick="setSemesterFilter('all')">📚 Tất cả (HK1 + HK2 + Cả năm)</button>
      <button class="semester-tab ${activeSemesterFilter === '1' ? 'active' : ''}" onclick="setSemesterFilter('1')">📘 Chỉ Học kỳ 1</button>
      <button class="semester-tab ${activeSemesterFilter === '2' ? 'active' : ''}" onclick="setSemesterFilter('2')">📗 Chỉ Học kỳ 2</button>
    </div>
  `;

  // Hiển thị Học kỳ 1 và/hoặc Học kỳ 2 theo chiều dọc (mỗi hàng 1 môn)
  const semestersToShow = activeSemesterFilter === 'all' ? [1, 2] : [Number(activeSemesterFilter)];

  for (const sem of semestersToShow) {
    html += `
      <div class="semester-card">
        <div class="semester-banner">
          <h3>${sem === 1 ? '📘 HỌC KỲ 1' : '📗 HỌC KỲ 2'}</h3>
          <span class="badge badge-primary">Hệ số: TX & Dự phòng (×1) | GK (×2) | CK (×3) | Điểm cộng (+ trực tiếp vào TB)</span>
        </div>
    `;

    if (scoreSubjects.length > 0) {
      html += buildVerticalScoreTable(scoreSubjects, gradesData, uid, sem, staff, isSelfStudent);
    }

    if (pfSubjects.length > 0) {
      html += `<h4 style="margin:18px 0 10px;color:var(--primary-dark);display:flex;align-items:center;gap:6px"><i class="fas fa-check-circle"></i> Môn đánh giá Đạt / Chưa đạt — Học kỳ ${sem}</h4>`;
      html += buildVerticalPassFailTable(pfSubjects, gradesData, uid, sem, staff, isSelfStudent);
    }

    html += `</div>`;
  }

  // Bảng tổng kết cả năm (khi xem tất cả)
  if (activeSemesterFilter === 'all' && scoreSubjects.length > 0) {
    html += buildYearSummaryCard(scoreSubjects, gradesData);
  }

  container.innerHTML = html;
}

function buildVerticalScoreTable(subjects, gradesData, uid, sem, staff, isSelfStudent) {
  const canReport = canReportTargetGrade(currentGradesClassId, uid).allowed;
  let html = `<div class="grades-wrapper"><table class="grades-table">
    <thead>
      <tr>
        <th style="text-align:left;padding-left:12px;min-width:150px">Môn học</th>
        <th>TX1</th>
        <th>TX2</th>
        <th>TX3</th>
        <th>TX4</th>
        <th style="background:#1976D2" title="Ô dự phòng 1">DP1</th>
        <th style="background:#1976D2" title="Ô dự phòng 2">DP2</th>
        <th style="background:#E65100" title="Điểm cộng thêm vào TB học kỳ">Điểm +</th>
        <th>Giữa kỳ</th>
        <th>Cuối kỳ</th>
        <th style="background:#0A3D7A">TB HK${sem}</th>
      </tr>
    </thead>
    <tbody>`;

  subjects.forEach(sub => {
    const sc = sub[`semester${sem}`] || {};
    const txMax = sc.thuongXuyen || 0;
    const subGrades = (gradesData[sub.id] || {})[`ky${sem}`] || {};
    const reportBtn = canReport
      ? ` <button type="button" class="btn-icon no-print" title="Báo cáo sai điểm môn ${escapeHtml(sub.name)}" onclick="openGradeReportModal('${currentGradesClassId}', '${uid}', '${sub.id}', ${sem})" style="font-size:12px;padding:1px 4px">🚨</button>`
      : '';

    html += `<tr>`;
    html += `<td style="font-weight:700;text-align:left;padding-left:12px;white-space:nowrap">${escapeHtml(sub.name)}${reportBtn}</td>`;

    // 4 cột TX (môn chỉ có 2 TX thì 2 cột sau hiện "—")
    for (let i = 0; i < 4; i++) {
      if (i < txMax) {
        const val = subGrades.thuongXuyen?.[i] ?? '';
        html += `<td>${renderScoreCell(sub.id, sem, 'thuongXuyen', i, val, uid, staff, isSelfStudent, 'grade-input')}</td>`;
      } else {
        html += `<td style="color:var(--text-light);background:#FAFAFA">—</td>`;
      }
    }

    // 2 ô dự phòng (DP1, DP2)
    for (let i = 0; i < 2; i++) {
      const val = subGrades.duPhong?.[i] ?? '';
      html += `<td>${renderScoreCell(sub.id, sem, 'duPhong', i, val, uid, staff, isSelfStudent, 'grade-input grade-input-backup')}</td>`;
    }

    // Ô điểm cộng thêm
    const bonusVal = subGrades.diemCong ?? '';
    html += `<td>${renderScoreCell(sub.id, sem, 'diemCong', null, bonusVal, uid, staff, isSelfStudent, 'grade-input grade-input-bonus', 5)}</td>`;

    // Giữa kỳ & Cuối kỳ
    const gkVal = subGrades.giuaKy ?? '';
    const ckVal = subGrades.cuoiKy ?? '';
    html += `<td>${renderScoreCell(sub.id, sem, 'giuaKy', null, gkVal, uid, staff, isSelfStudent, 'grade-input')}</td>`;
    html += `<td>${renderScoreCell(sub.id, sem, 'cuoiKy', null, ckVal, uid, staff, isSelfStudent, 'grade-input')}</td>`;

    // Trung bình học kỳ
    const avg = subGrades.trungBinh;
    html += `<td class="grade-avg" style="${getScoreColor(avg)}">${formatScore(avg)}</td>`;
    html += `</tr>`;
  });

  // Hàng trung bình chung học kỳ
  const semAvgs = subjects
    .map(sub => (gradesData[sub.id] || {})[`ky${sem}`]?.trungBinh)
    .filter(v => v !== null && v !== undefined && v !== '')
    .map(Number);
  const overallSem = semAvgs.length > 0 ? Math.round((semAvgs.reduce((a, b) => a + b, 0) / semAvgs.length) * 10) / 10 : null;

  html += `
    <tr class="total-row">
      <td colspan="10" style="text-align:right;padding-right:16px">Điểm Trung Bình chung Học kỳ ${sem}:</td>
      <td style="${getScoreColor(overallSem)};font-size:15px">${formatScore(overallSem)}</td>
    </tr>
  `;

  html += `</tbody></table></div>`;
  return html;
}

function buildVerticalPassFailTable(subjects, gradesData, uid, sem, staff, isSelfStudent) {
  const canReport = canReportTargetGrade(currentGradesClassId, uid).allowed;
  let html = `<div class="grades-wrapper"><table class="grades-table">
    <thead>
      <tr>
        <th style="text-align:left;padding-left:12px;min-width:150px">Môn học</th>
        <th>TX1</th>
        <th>TX2</th>
        <th style="background:#1976D2">DP1</th>
        <th style="background:#1976D2">DP2</th>
        <th>Cuối kỳ</th>
        <th style="background:#0A3D7A">Kết quả HK${sem}</th>
      </tr>
    </thead>
    <tbody>`;

  subjects.forEach(sub => {
    const sc = sub[`semester${sem}`] || {};
    const txMax = sc.thuongXuyen || 0;
    const subGrades = (gradesData[sub.id] || {})[`ky${sem}`] || {};
    const reportBtn = canReport
      ? ` <button type="button" class="btn-icon no-print" title="Báo cáo sai điểm môn ${escapeHtml(sub.name)}" onclick="openGradeReportModal('${currentGradesClassId}', '${uid}', '${sub.id}', ${sem})" style="font-size:12px;padding:1px 4px">🚨</button>`
      : '';

    html += `<tr>`;
    html += `<td style="font-weight:700;text-align:left;padding-left:12px">${escapeHtml(sub.name)}${reportBtn}</td>`;

    for (let i = 0; i < 2; i++) {
      if (i < txMax) {
        const val = subGrades.thuongXuyen?.[i] ?? '';
        html += `<td>${renderPassFailCell(sub.id, sem, 'thuongXuyen', i, val, uid, staff, isSelfStudent)}</td>`;
      } else {
        html += `<td>—</td>`;
      }
    }

    for (let i = 0; i < 2; i++) {
      const val = subGrades.duPhong?.[i] ?? '';
      html += `<td>${renderPassFailCell(sub.id, sem, 'duPhong', i, val, uid, staff, isSelfStudent)}</td>`;
    }

    const ckVal = subGrades.cuoiKy ?? '';
    html += `<td>${renderPassFailCell(sub.id, sem, 'cuoiKy', null, ckVal, uid, staff, isSelfStudent)}</td>`;

    html += `<td><span class="${ckVal === 'D' ? 'grade-pass' : ckVal === 'CD' ? 'grade-fail' : ''}">${ckVal === 'D' ? '✅ Đạt' : ckVal === 'CD' ? '❌ Chưa đạt' : '—'}</span></td>`;
    html += `</tr>`;
  });

  html += `</tbody></table></div>`;
  return html;
}

function buildYearSummaryCard(scoreSubjects, gradesData) {
  let rows = '';
  const yearAvgs = [];

  scoreSubjects.forEach(sub => {
    const g = gradesData[sub.id] || {};
    const tb1 = g.ky1?.trungBinh;
    const tb2 = g.ky2?.trungBinh;
    const tbCn = g.trungBinhCaNam;
    if (tbCn !== null && tbCn !== undefined) yearAvgs.push(Number(tbCn));

    rows += `
      <tr>
        <td style="text-align:left;padding-left:12px;font-weight:700">${sub.name}</td>
        <td style="${getScoreColor(tb1)}">${formatScore(tb1)}</td>
        <td style="${getScoreColor(tb2)}">${formatScore(tb2)}</td>
        <td style="${getScoreColor(tbCn)};font-size:15px;font-weight:800">${formatScore(tbCn)}</td>
      </tr>
    `;
  });

  const overallYear = yearAvgs.length > 0 ? Math.round((yearAvgs.reduce((a, b) => a + b, 0) / yearAvgs.length) * 10) / 10 : null;

  return `
    <div class="semester-card">
      <div class="semester-banner">
        <h3>🏆 TỔNG KẾT CẢ NĂM</h3>
        <span class="badge badge-warning">Công thức: (TB HK1 + TB HK2 × 2) ÷ 3</span>
      </div>
      <div class="grades-wrapper">
        <table class="grades-table" style="min-width:500px">
          <thead>
            <tr>
              <th style="text-align:left;padding-left:12px">Môn học</th>
              <th>TB Học kỳ 1</th>
              <th>TB Học kỳ 2</th>
              <th style="background:#0A3D7A">TB Cả năm</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
            <tr class="total-row">
              <td colspan="3" style="text-align:right;padding-right:16px">Điểm Trung Bình Cả Năm:</td>
              <td style="${getScoreColor(overallYear)};font-size:16px">${formatScore(overallYear)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderScoreCell(subjectId, semester, colType, colIndex, value, uid, staff, isSelfStudent, cssClass = 'grade-input', maxVal = 10) {
  const hasValue = value !== '' && value !== null && value !== undefined;

  // Học sinh: chỉ được nhập khi ô đang trống; đã có điểm -> khóa
  if (!staff) {
    if (isSelfStudent && !hasValue) {
      const indexAttr = colIndex !== null ? `data-idx="${colIndex}"` : '';
      return `<input type="number" class="${cssClass} student-pending-input"
        min="0" max="${maxVal}" step="0.1"
        data-uid="${uid}" data-subject="${subjectId}" data-sem="${semester}"
        data-col="${colType}" ${indexAttr}
        value="" placeholder="Nhập"
        onkeydown="handleStudentGradeKeydown(event, this)"
        title="Nhập điểm và nhấn Enter để lưu (sau khi lưu không thể tự sửa)"/>`;
    }
    return `<span class="grade-locked" style="${getScoreColor(value)}" title="${hasValue ? 'Điểm đã lưu (chỉ Admin/GV sửa)' : ''}">${hasValue ? value : '—'}</span>`;
  }

  // Admin / Giáo viên: sửa mọi lúc
  const indexAttr = colIndex !== null ? `data-idx="${colIndex}"` : '';
  return `<input type="number" class="${cssClass}"
    min="0" max="${maxVal}" step="0.1"
    data-uid="${uid}" data-subject="${subjectId}" data-sem="${semester}"
    data-col="${colType}" ${indexAttr}
    value="${hasValue ? value : ''}"
    placeholder="—"
    onkeydown="if(event.key==='Enter'){ event.preventDefault(); this.blur(); }"
    onchange="saveGrade(this)"
    style="${hasValue ? getScoreColor(value) : ''}"/>`;
}

function renderPassFailCell(subjectId, semester, colType, colIndex, value, uid, staff, isSelfStudent) {
  const hasValue = value !== '' && value !== null && value !== undefined;

  if (!staff) {
    if (isSelfStudent && !hasValue) {
      const indexAttr = colIndex !== null ? `data-idx="${colIndex}"` : '';
      return `<select class="pass-fail-select student-pending-input"
        data-uid="${uid}" data-subject="${subjectId}" data-sem="${semester}"
        data-col="${colType}" ${indexAttr}
        onchange="saveGrade(this, true)">
        <option value="" selected>—</option>
        <option value="D">✅ Đạt</option>
        <option value="CD">❌ Chưa đạt</option>
      </select>`;
    }
    if (value === 'D') return '<span class="grade-pass">✅ Đạt</span>';
    if (value === 'CD') return '<span class="grade-fail">❌ Chưa đạt</span>';
    return '—';
  }

  const indexAttr = colIndex !== null ? `data-idx="${colIndex}"` : '';
  return `<select class="pass-fail-select"
    data-uid="${uid}" data-subject="${subjectId}" data-sem="${semester}"
    data-col="${colType}" ${indexAttr}
    onchange="saveGrade(this)">
    <option value="" ${!value ? 'selected' : ''}>—</option>
    <option value="D" ${value === 'D' ? 'selected' : ''}>✅ Đạt</option>
    <option value="CD" ${value === 'CD' ? 'selected' : ''}>❌ Chưa đạt</option>
  </select>`;
}

function handleStudentGradeKeydown(event, el) {
  if (event.key === 'Enter') {
    event.preventDefault();
    saveGrade(el, true);
  }
}

async function saveGrade(el, isStudentSubmit = false) {
  const uid = el.dataset.uid;
  const subjectId = el.dataset.subject;
  const semester = el.dataset.sem;
  const colType = el.dataset.col;
  const colIndex = el.dataset.idx !== undefined ? Number(el.dataset.idx) : null;
  const value = el.value === '' ? null : el.type === 'number' ? Number(el.value) : el.value;
  const maxVal = Number(el.max || 10);

  if (el.type === 'number') {
    if (value !== null && (isNaN(value) || value < 0 || value > maxVal)) {
      showToast(`Điểm phải từ 0 đến ${maxVal}!`, 'warning');
      el.value = '';
      return;
    }
  }

  if (isStudentSubmit && value === null) {
    showToast('Vui lòng nhập điểm trước khi nhấn Enter!', 'warning');
    return;
  }

  try {
    const res = await apiCall(`/api/grades/${currentGradesClassId}/${uid}`, 'PUT', {
      subjectId, semester: Number(semester), columnType: colType, columnIndex: colIndex, value
    });
    if (res.success) {
      if (res.trungBinh !== undefined) {
        const quickAvgCell = document.getElementById(`quick-avg-${uid}`);
        if (quickAvgCell) {
          quickAvgCell.textContent = formatScore(res.trungBinh);
          quickAvgCell.setAttribute('style', getScoreColor(res.trungBinh));
        }
      }
      if (isStudentSubmit) {
        showToast('Đã lưu điểm! (Điểm đã khóa, chỉ Admin/GV mới có quyền sửa)', 'success');
      } else {
        showSaveIndicator();
      }
    } else {
      showToast('Lỗi lưu điểm: ' + res.message, 'error');
      if (isStudentSubmit) el.value = '';
    }
  } catch (err) {
    showToast('Lỗi kết nối!', 'error');
  }
}

async function saveAllPendingStudentGrades() {
  const inputs = document.querySelectorAll('.student-pending-input');
  const updates = [];

  for (const el of inputs) {
    if (el.value === '') continue;
    const val = el.type === 'number' ? Number(el.value) : el.value;
    const maxVal = Number(el.max || 10);
    if (el.type === 'number' && (isNaN(val) || val < 0 || val > maxVal)) {
      showToast(`Có ô điểm không hợp lệ (phải từ 0 đến ${maxVal})!`, 'warning');
      return;
    }
    updates.push({
      subjectId: el.dataset.subject,
      semester: Number(el.dataset.sem),
      columnType: el.dataset.col,
      columnIndex: el.dataset.idx !== undefined ? Number(el.dataset.idx) : null,
      value: val
    });
  }

  if (updates.length === 0) {
    showToast('Chưa có ô điểm mới nào được nhập!', 'info');
    return;
  }

  try {
    const res = await apiCall(`/api/grades/${currentGradesClassId}/${currentGradesUid}/bulk`, 'PUT', { updates });
    if (res.success) {
      showToast(`Đã lưu ${res.savedCount} cột điểm! (Đã khóa sửa đối với học sinh)`, 'success');
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function showSaveIndicator() {
  let ind = document.getElementById('save-indicator');
  if (!ind) {
    ind = document.createElement('div');
    ind.id = 'save-indicator';
    ind.className = 'save-indicator';
    ind.innerHTML = '<div class="save-dot"></div> Đã lưu tự động';
    document.body.appendChild(ind);
  }
  ind.classList.add('visible');
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => ind.classList.remove('visible'), 2000);
}

function printGrades() {
  window.print();
}

// ===== XUẤT EXCEL =====
function exportGradesExcel() {
  if (typeof XLSX === 'undefined') {
    showToast('Đang tải thư viện Excel, vui lòng thử lại sau giây lát!', 'warning');
    return;
  }
  if (!currentGradesUid || !currentGradesClassId) return;

  const user = allUsers[currentGradesUid] || {};
  const cls = allClasses[currentGradesClassId] || {};
  const subjects = Object.values(allSubjects);
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');

  const wb = XLSX.utils.book_new();

  for (const sem of [1, 2]) {
    const rows = [
      [`BẢNG ĐIỂM HỌC KỲ ${sem} - LỚP ${cls.name || ''}`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [`Học sinh: ${user.fullName || user.email}`, `Mã HS: ${user.studentCode || ''}`, `Biệt danh: ${user.nickname || ''}`],
      [],
      ['Môn học', 'TX1', 'TX2', 'TX3', 'TX4', 'DP1', 'DP2', 'Điểm +', 'Giữa kỳ', 'Cuối kỳ', `TB HK${sem}`]
    ];

    scoreSubjects.forEach(sub => {
      const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
      rows.push([
        sub.name,
        g.thuongXuyen?.[0] ?? '',
        g.thuongXuyen?.[1] ?? '',
        g.thuongXuyen?.[2] ?? '',
        g.thuongXuyen?.[3] ?? '',
        g.duPhong?.[0] ?? '',
        g.duPhong?.[1] ?? '',
        g.diemCong ?? '',
        g.giuaKy ?? '',
        g.cuoiKy ?? '',
        g.trungBinh ?? ''
      ]);
    });

    if (pfSubjects.length > 0) {
      rows.push([]);
      rows.push(['Môn đánh giá Đạt/Chưa đạt', 'TX1', 'TX2', 'DP1', 'DP2', 'Cuối kỳ']);
      pfSubjects.forEach(sub => {
        const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
        const fmt = v => v === 'D' ? 'Đạt' : v === 'CD' ? 'Chưa đạt' : '';
        rows.push([
          sub.name,
          fmt(g.thuongXuyen?.[0]),
          fmt(g.thuongXuyen?.[1]),
          fmt(g.duPhong?.[0]),
          fmt(g.duPhong?.[1]),
          fmt(g.cuoiKy)
        ]);
      });
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, `Hoc Ky ${sem}`);
  }

  // Sheet tổng kết
  const sumRows = [
    [`TỔNG KẾT CẢ NĂM - ${user.fullName || user.email} (${cls.name || ''})`],
    [`Lưu ý: ${SMAS_DISCLAIMER}`],
    [],
    ['Môn học', 'TB HK1', 'TB HK2', 'TB Cả năm']
  ];
  scoreSubjects.forEach(sub => {
    const g = currentGradesData[sub.id] || {};
    sumRows.push([sub.name, g.ky1?.trungBinh ?? '', g.ky2?.trungBinh ?? '', g.trungBinhCaNam ?? '']);
  });
  const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
  XLSX.utils.book_append_sheet(wb, wsSum, 'Tong Ket');

  const fileName = `BangDiem_${(user.fullName || 'HocSinh').replace(/\s+/g, '_')}.xlsx`;
  XLSX.writeFile(wb, fileName);
  showToast('Đã xuất file Excel thành công! 📊', 'success');
}

// ===== XUẤT WORD =====
function exportGradesWord() {
  if (!currentGradesUid || !currentGradesClassId) return;

  const user = allUsers[currentGradesUid] || {};
  const cls = allClasses[currentGradesClassId] || {};
  const subjects = Object.values(allSubjects);
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');

  const buildSemHtml = (sem) => {
    let trs = '';
    scoreSubjects.forEach(sub => {
      const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
      trs += `<tr>
        <td style="text-align:left;font-weight:bold">${sub.name}</td>
        <td>${g.thuongXuyen?.[0] ?? ''}</td>
        <td>${g.thuongXuyen?.[1] ?? ''}</td>
        <td>${g.thuongXuyen?.[2] ?? ''}</td>
        <td>${g.thuongXuyen?.[3] ?? ''}</td>
        <td>${g.duPhong?.[0] ?? ''}</td>
        <td>${g.duPhong?.[1] ?? ''}</td>
        <td>${g.diemCong ?? ''}</td>
        <td>${g.giuaKy ?? ''}</td>
        <td>${g.cuoiKy ?? ''}</td>
        <td style="font-weight:bold">${formatScore(g.trungBinh)}</td>
      </tr>`;
    });

    let pfTrs = '';
    pfSubjects.forEach(sub => {
      const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
      const fmt = v => v === 'D' ? 'Đạt' : v === 'CD' ? 'Chưa đạt' : '';
      pfTrs += `<tr>
        <td style="text-align:left;font-weight:bold">${sub.name}</td>
        <td>${fmt(g.thuongXuyen?.[0])}</td>
        <td>${fmt(g.thuongXuyen?.[1])}</td>
        <td>${fmt(g.duPhong?.[0])}</td>
        <td>${fmt(g.duPhong?.[1])}</td>
        <td colspan="5">Cuối kỳ: ${fmt(g.cuoiKy)}</td>
        <td style="font-weight:bold">${fmt(g.cuoiKy)}</td>
      </tr>`;
    });

    return `
      <h3>HỌC KỲ ${sem}</h3>
      <table>
        <thead>
          <tr>
            <th>Môn học</th><th>TX1</th><th>TX2</th><th>TX3</th><th>TX4</th>
            <th>DP1</th><th>DP2</th><th>Điểm +</th><th>GK</th><th>CK</th><th>TB HK${sem}</th>
          </tr>
        </thead>
        <tbody>${trs}${pfTrs}</tbody>
      </table>
    `;
  };

  let sumTrs = '';
  scoreSubjects.forEach(sub => {
    const g = currentGradesData[sub.id] || {};
    sumTrs += `<tr>
      <td style="text-align:left;font-weight:bold">${sub.name}</td>
      <td>${formatScore(g.ky1?.trungBinh)}</td>
      <td>${formatScore(g.ky2?.trungBinh)}</td>
      <td style="font-weight:bold">${formatScore(g.trungBinhCaNam)}</td>
    </tr>`;
  });

  const docHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'><title>Bảng Điểm</title>
    <style>
      body { font-family: 'Times New Roman', serif; font-size: 13pt; }
      h2 { text-align: center; color: #1565C0; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
      th, td { border: 1px solid #333; padding: 6px; text-align: center; font-size: 11pt; }
      th { background-color: #E3F2FD; }
    </style></head>
    <body>
      <h2>PHIẾU BẢNG ĐIỂM HỌC TẬP</h2>
      <p style="border:1px solid #D32F2F;background:#FFEBEE;color:#B71C1C;padding:8px;font-weight:bold;text-align:center">
        ${SMAS_DISCLAIMER}
      </p>
      <p><strong>Học sinh:</strong> ${user.fullName || user.email} &nbsp;|&nbsp; <strong>Mã HS:</strong> ${user.studentCode || 'N/A'} &nbsp;|&nbsp; <strong>Lớp:</strong> ${cls.name || ''}</p>
      ${buildSemHtml(1)}
      ${buildSemHtml(2)}
      <h3>TỔNG KẾT CẢ NĂM</h3>
      <table>
        <thead><tr><th>Môn học</th><th>TB HK1</th><th>TB HK2</th><th>TB Cả năm</th></tr></thead>
        <tbody>${sumTrs}</tbody>
      </table>
    </body></html>
  `;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BangDiem_${(user.fullName || 'HocSinh').replace(/\s+/g, '_')}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Đã xuất file Word thành công! 📄', 'success');
}

async function initDefaultSubjects() {
  try {
    const res = await apiCall('/api/admin/init-subjects', 'POST');
    if (res.success) {
      showToast('Khởi tạo môn học thành công! 🎉', 'success');
      await loadGlobalData();
      loadStudentGrades();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch (err) {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openSetNickname(uid) {
  const user = allUsers[uid] || {};
  const isSelf = uid === currentUser?.uid;
  openModal(`
    <div class="modal-title"><i class="fas fa-tag"></i> ${isSelf ? 'Tự đặt biệt danh của bạn' : 'Đặt biệt danh học sinh'}</div>
    <p style="margin-bottom:16px;color:var(--text-secondary)">Tài khoản: <strong>${escapeHtml(user.fullName || user.email)}</strong></p>
    <div class="form-group">
      <label>Biệt danh (tối đa 50 ký tự, để trống để xóa)</label>
      <input type="text" id="nickname-input" class="form-input" value="${escapeHtml(user.nickname || '')}" maxlength="50" placeholder="Nhập biệt danh..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); saveNickname('${uid}'); }"/>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="saveNickname('${uid}')"><i class="fas fa-save"></i> Lưu biệt danh</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function saveNickname(uid) {
  const nickname = document.getElementById('nickname-input').value.trim();
  const isSelf = uid === currentUser?.uid;
  try {
    const res = isSelf
      ? await apiCall('/api/user/profile', 'PUT', { nickname })
      : await apiCall(`/api/admin/users/${uid}`, 'PUT', { nickname });
    if (res.success) {
      showToast('Đã cập nhật biệt danh! 🏷️', 'success');
      allUsers[uid] = { ...allUsers[uid], nickname };
      if (isSelf && currentUser) {
        currentUser.nickname = nickname;
        updateNavbar(currentUser);
      }
      closeModal();
      if (currentPageName === 'grades' && currentGradesUid) loadStudentGrades();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch (err) {
    showToast('Lỗi kết nối!', 'error');
  }
}

// ===== TỔ TRƯỞNG BÁO CÁO SAI ĐIỂM -> LỚP TRƯỞNG TRỞ LÊN (1.1.5) =====
function lookupGradeCellForReport(subjectId, sem, colLabel) {
  if (!subjectId || !currentGradesData[subjectId]) return '';
  const k = currentGradesData[subjectId][`ky${sem}`] || {};
  switch (colLabel) {
    case 'TX1': return k.thuongXuyen?.[0] ?? '';
    case 'TX2': return k.thuongXuyen?.[1] ?? '';
    case 'TX3': return k.thuongXuyen?.[2] ?? '';
    case 'TX4': return k.thuongXuyen?.[3] ?? '';
    case 'DP1': return k.duPhong?.[0] ?? '';
    case 'DP2': return k.duPhong?.[1] ?? '';
    case 'Điểm +': return k.diemCong ?? '';
    case 'Giữa kỳ': return k.giuaKy ?? '';
    case 'Cuối kỳ': return k.cuoiKy ?? '';
    default: return '';
  }
}

function onGradeReportFieldsChange() {
  const subId = document.getElementById('gr-subject')?.value || '';
  const sem = Number(document.getElementById('gr-semester')?.value || 1);
  const col = document.getElementById('gr-column')?.value || '';
  const enteredInp = document.getElementById('gr-entered');
  if (!enteredInp) return;
  const val = lookupGradeCellForReport(subId, sem, col);
  if (val !== '' && val !== null && val !== undefined) {
    enteredInp.value = String(val);
  }
}

function openGradeReportModal(classId, targetUid, preSubjectId = '', preSem = 1) {
  const targetUser = allUsers[targetUid] || {};
  const cls = allClasses[classId] || {};
  const subjects = Object.values(allSubjects);
  const cols = ['TX1', 'TX2', 'TX3', 'TX4', 'DP1', 'DP2', 'Điểm +', 'Giữa kỳ', 'Cuối kỳ', 'Khác'];

  openModal(`
    <div class="modal-title" style="color:var(--danger)"><i class="fas fa-flag"></i> Báo Cáo Thành Viên Nhập Sai Điểm</div>
    <p style="font-size:13px;color:var(--text-secondary);margin-bottom:14px">
      Thông báo sẽ được gửi ngay tới <strong>Lớp trưởng, Giáo viên, Modder và Admin</strong> để kiểm tra và xử lý.
    </p>
    <div style="background:#FFF5F5;border:1px solid #FFCDD2;padding:10px 12px;border-radius:8px;margin-bottom:14px;font-size:13px">
      <div>🎓 Học sinh: <strong>${escapeHtml(targetUser.fullName || targetUser.email || targetUid)}</strong> ${targetUser.studentCode ? `(${escapeHtml(targetUser.studentCode)})` : ''}</div>
      <div>🏫 Lớp: <strong>${escapeHtml(cls.name || '')}</strong></div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Môn học bị sai</label>
        <select id="gr-subject" class="form-select" style="width:100%" onchange="onGradeReportFieldsChange()">
          <option value="">-- Chọn môn học --</option>
          ${subjects.map(s => `<option value="${s.id}" ${s.id === preSubjectId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Học kỳ</label>
        <select id="gr-semester" class="form-select" style="width:100%" onchange="onGradeReportFieldsChange()">
          <option value="1" ${Number(preSem) === 1 ? 'selected' : ''}>📘 Học kỳ 1</option>
          <option value="2" ${Number(preSem) === 2 ? 'selected' : ''}>📗 Học kỳ 2</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Cột điểm nghi sai</label>
        <select id="gr-column" class="form-select" style="width:100%" onchange="onGradeReportFieldsChange()">
          ${cols.map(c => `<option value="${c}">${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Điểm đang hiển thị (tổ viên nhập)</label>
        <input type="text" id="gr-entered" class="form-input" maxlength="30" placeholder="VD: 10"/>
      </div>
      <div class="form-group">
        <label>Điểm đúng / Đề xuất sửa</label>
        <input type="text" id="gr-expected" class="form-input" maxlength="30" placeholder="VD: 7.5"/>
      </div>
    </div>
    <div class="form-group">
      <label>Chi tiết sai lệch gửi Lớp trưởng &amp; Giáo viên *</label>
      <textarea id="gr-note" class="form-input" rows="3" maxlength="600" placeholder="VD: Bài kiểm tra 15p môn Toán ngày thứ 4 bạn nhập 10 nhưng bài phát lại được 7.5..."></textarea>
    </div>
    <div class="form-actions">
      <button class="btn-danger" onclick="submitGradeReport('${classId}', '${targetUid}')"><i class="fas fa-paper-plane"></i> Gửi báo cáo lên Lớp trưởng+</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
  onGradeReportFieldsChange();
}

async function submitGradeReport(classId, targetUid) {
  const subjectId = document.getElementById('gr-subject')?.value || '';
  const semester = Number(document.getElementById('gr-semester')?.value || 1);
  const columnLabel = document.getElementById('gr-column')?.value || '';
  const enteredValue = document.getElementById('gr-entered')?.value.trim() || '';
  const expectedValue = document.getElementById('gr-expected')?.value.trim() || '';
  const note = document.getElementById('gr-note')?.value.trim() || '';

  if (!note) {
    showToast('Vui lòng nhập nội dung chi tiết sai lệch!', 'warning');
    return;
  }

  try {
    const res = await apiCall('/api/grades/report-mismatch', 'POST', {
      classId,
      targetUid,
      subjectId,
      semester,
      columnLabel,
      enteredValue,
      expectedValue,
      note
    });
    if (res.success) {
      closeModal();
      showToast('Đã gửi báo cáo sai điểm lên Lớp trưởng trở lên! 🚨', 'success', 4500);
      if (typeof loadGradeReports === 'function') loadGradeReports();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối máy chủ!', 'error');
  }
}
