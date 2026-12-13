// grades.js — Bảng điểm dọc theo học kỳ, 2 ô dự phòng, điểm cộng, học sinh nhập (Enter lưu & khóa), xuất Excel/Word & In

const SMAS_DISCLAIMER = 'Điểm số hiện thị ở đây ko liên quan đến SMAS, vui lòng không sử dụng để phúc khảo trong bất kì trường hợp nào!';

let currentGradesClassId = null;
let currentGradesUid = null;
let currentGradesData = {};
let gradesListener = null;
let saveTimer = null;
let activeSemesterFilter = 'all'; // 'all' | '1' | '2'

function getAllowedViewableStudents(cls) {
  const students = cls?.students || {};
  const allUids = typeof getValidClassStudentUids === 'function'
    ? getValidClassStudentUids(cls)
    : Object.keys(students);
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
    return typeof sortUidsByUserAZ === 'function'
      ? sortUidsByUserAZ(Array.from(allowedSet))
      : Array.from(allowedSet);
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

let activeGradeSubjectQuery = '';
let activeGradeMissingOnly = false;
let gradesRealtimeSyncTimer = null;

function selectGradeStudentQuick(uid) {
  const sel = document.getElementById('grades-student-select');
  if (!sel) return;
  sel.value = uid;
  loadStudentGrades();
}

function filterGradesStudentOptions(query = '') {
  const sel = document.getElementById('grades-student-select');
  if (!sel) return;
  const q = String(query || '').trim().toLowerCase();
  Array.from(sel.options).forEach((opt, idx) => {
    if (idx === 0) return;
    const match = !q || (opt.textContent || '').toLowerCase().includes(q);
    opt.hidden = !match;
  });
}

function initGradesPage() {
  const sel = document.getElementById('grades-class-select');
  sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
    sortClassesAZ(Object.values(allClasses)).map(c => `<option value="${c.id}">${c.name}</option>`).join('');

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

  const stuSearch = document.getElementById('grades-student-search');
  if (stuSearch) {
    stuSearch.value = '';
    stuSearch.style.display = viewableUids.length > 5 ? 'inline-block' : 'none';
  }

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
        ? 'Bạn đang có quyền Tổ trưởng: chọn từng tổ viên để kiểm tra điểm đã nhập; nếu phát hiện sai sót, bấm "Báo cáo sai điểm" để gửi lên Lớp trưởng trở lên.'
        : 'Chọn học sinh để xem và nhập điểm';

    const chipsHtml = (isTT || isLT) && viewableUids.length > 0 ? `
      <div style="margin-top:14px;text-align:left;max-width:680px;margin-left:auto;margin-right:auto;background:white;padding:14px;border-radius:10px;border:1px solid var(--border-light)">
        <strong style="font-size:13px;color:var(--primary-dark)">${isTT ? `${rmIcon('flag', 13)} Chọn nhanh tổ viên để kiểm tra điểm:` : `${rmIcon('star', 13)} Chọn nhanh học sinh trong lớp:`}</strong>
        <div class="member-check-chips">
          ${viewableUids.map(uid => {
            const stu = allUsers[uid];
            if (!stu) return '';
            const label = (stu.fullName || stu.email) + (uid === currentUser?.uid ? ' (Bạn)' : '');
            return `<button type="button" class="member-check-chip" onclick="selectGradeStudentQuick('${uid}')">${rmIcon('student', 13)} ${escapeHtml(label)}</button>`;
          }).join('')}
        </div>
      </div>
    ` : '';

    document.getElementById('grades-content').innerHTML = `
      <div class="empty-state">${rmIconBadge('student', 'blue', 26)}<p>${roleHint}</p>${chipsHtml}</div>`;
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
  const allowSelfInput = typeof systemSettings === 'undefined' || systemSettings.allowStudentGradeInput !== false;
  const reportPerm = canReportTargetGrade(currentGradesClassId, uid);

  const infoBar = `
    <div class="smas-notice">
      <i class="fas fa-exclamation-triangle" style="font-size:18px;flex-shrink:0"></i>
      <span>${SMAS_DISCLAIMER}</span>
    </div>
    ${isSelfStudent && !allowSelfInput ? `
      <div class="module-locked-screen" style="margin:0 0 14px;padding:16px 18px;max-width:none;text-align:left;display:flex;align-items:center;gap:14px;flex-wrap:wrap">
        ${rmIconBadge('lock', 'amber', 22)}
        <div style="flex:1;min-width:220px">
          <div style="font-weight:800;font-size:14.5px;color:#92400E">Chức Năng Học Sinh Tự Nhập Điểm Đang Tạm Tắt</div>
          <div style="font-size:12.5px;color:#78350F;margin-top:2px">Quản trị viên đã tắt công tắc học sinh tự điền ô điểm trống. Bạn vẫn có thể xem, xuất Excel/Word bảng điểm hiện tại; nếu cần cập nhật hãy liên hệ Giáo viên hoặc Ban cán sự.</div>
        </div>
      </div>
    ` : ''}
    ${reportPerm.isGroupLeader && !isSelfStudent ? `
      <div class="admin-notice" style="background:linear-gradient(135deg,#FFF8E1,#FFF3E0);border-color:#FFB74D;color:#BF360C;margin-bottom:14px">
        <i class="fas fa-flag"></i>
        <span><strong>Chế độ Tổ trưởng kiểm tra điểm (${escapeHtml(reportPerm.groupName || 'Tổ của bạn')}):</strong> Đối chiếu các cột điểm tổ viên đã nhập; nếu phát hiện nhập sai, bấm nút <strong>Báo cáo sai điểm</strong> hoặc biểu tượng cảnh báo cạnh tên môn để gửi thông báo cho <strong>Lớp trưởng trở lên</strong>.</span>
      </div>
    ` : ''}
    <div class="student-info-bar">
      <div class="student-avatar clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(uid)}')" title="Xem hồ sơ &amp; nhạc chủ đề" style="width:56px;height:56px;border-radius:50%;background:#E3F2FD;display:flex;align-items:center;justify-content:center;overflow:hidden">${renderAvatarHtml(user, 'student')}</div>
      <div class="student-info-text">
        <h3><span class="clickable-user-trigger" onclick="openUserProfileModal('${escapeHtml(uid)}')">${escapeHtml(user.fullName || user.email)}</span> ${getClassRoleBadge(user.classRole)}</h3>
        <p>
          <i class="fas fa-id-card"></i> Mã HS: ${escapeHtml(user.studentCode || 'N/A')} &nbsp;|&nbsp;
          <i class="fas fa-chalkboard"></i> Lớp: ${escapeHtml(cls.name || '')}
          ${user.nickname ? `&nbsp;|&nbsp;<span class="nickname-badge">${rmIcon('tag', 11)} ${escapeHtml(user.nickname)}</span>` : ''}
        </p>
        ${(isSelfStudent && allowSelfInput) ? `<p style="margin-top:6px;color:var(--info);font-size:12px"><i class="fas fa-info-circle"></i> Bạn có thể nhập điểm vào các ô trống và nhấn <strong>Enter</strong> (hoặc nút Lưu). Sau khi lưu, chỉ Admin/Giáo viên mới có quyền sửa.</p>` : ''}
      </div>
      <div class="no-print" style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        ${(isSelfStudent && allowSelfInput) ? `<button class="btn-success btn-sm" onclick="saveAllPendingStudentGrades()"><i class="fas fa-save"></i> Lưu điểm đã nhập</button>` : ''}
        ${reportPerm.allowed ? `<button class="btn-danger btn-sm" onclick="openGradeReportModal('${currentGradesClassId}', '${uid}')" title="Báo cáo sai điểm gửi Lớp trưởng trở lên"><i class="fas fa-flag"></i> Báo cáo sai điểm</button>` : ''}
        ${(isStaff() || currentUser?.uid === uid) ? `<button class="btn-secondary btn-sm" onclick="openSetNickname('${uid}')"><i class="fas fa-tag"></i> Biệt danh</button>` : ''}
        <button class="btn-secondary btn-sm" onclick="exportGradesExcel()" title="Xuất ra Excel"><i class="fas fa-file-excel" style="color:#2E7D32"></i> Excel</button>
        <button class="btn-secondary btn-sm" onclick="exportGradesWord()" title="Xuất ra Word"><i class="fas fa-file-word" style="color:#1565C0"></i> Word</button>
        <button class="btn-secondary btn-sm" onclick="printGrades()"><i class="fas fa-print"></i> In</button>
      </div>
    </div>
  `;

  document.getElementById('grades-content').innerHTML = infoBar + `<div id="grades-table-container"><div class="empty-state">${rmIconBadge('refresh', 'blue', 26)}<p>Đang tải điểm...</p></div></div>`;

  // Kiểm tra quyền & lấy dữ liệu điểm qua backend bảo mật trước
  const res = await apiCall(`/api/grades/${currentGradesClassId}/${uid}`);
  if (!res.success) {
    document.getElementById('grades-table-container').innerHTML = `<div class="empty-state">${rmIconBadge('lock', 'amber', 26)}<p>${res.message || 'Không có quyền xem điểm!'}</p></div>`;
    return;
  }

  currentGradesData = res.grades || {};
  renderGradesTable(uid, currentGradesData);

  gradesListener = listenToGrades(currentGradesClassId, uid, (gradesData) => {
    currentGradesData = gradesData || {};
    if (gradesRealtimeSyncTimer) clearTimeout(gradesRealtimeSyncTimer);
    gradesRealtimeSyncTimer = setTimeout(() => {
      const container = document.getElementById('grades-table-container');
      const active = document.activeElement;
      const isEditingInTable = Boolean(container && active && container.contains(active) && (active.tagName === 'INPUT' || active.tagName === 'SELECT'));
      if (isEditingInTable && syncGradesTableInPlace(uid, currentGradesData)) {
        return;
      }
      renderGradesTable(uid, currentGradesData);
    }, 60);
  });
}

function setSemesterFilter(filter) {
  activeSemesterFilter = filter;
  renderGradesTable(currentGradesUid, currentGradesData);
}

function applyGradesSubjectFilter() {
  activeGradeSubjectQuery = (document.getElementById('grades-subject-search')?.value || '').trim().toLowerCase();
  activeGradeMissingOnly = Boolean(document.getElementById('grades-missing-only')?.checked);
  document.querySelectorAll('#grades-table-container tr[data-subject-row]').forEach(tr => {
    const name = (tr.dataset.subjectName || '').toLowerCase();
    const isMissing = tr.dataset.missing === '1';
    const show = (!activeGradeSubjectQuery || name.includes(activeGradeSubjectQuery)) && (!activeGradeMissingOnly || isMissing);
    tr.style.display = show ? '' : 'none';
  });
}

function computeGradesSummaryStats(scoreSubjects, pfSubjects, gradesData) {
  const calcSemOverall = (sem) => {
    const vals = scoreSubjects
      .map(sub => (gradesData[sub.id] || {})[`ky${sem}`]?.trungBinh)
      .filter(v => v !== null && v !== undefined && v !== '')
      .map(Number);
    return vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  };
  const avg1 = calcSemOverall(1);
  const avg2 = calcSemOverall(2);
  const yrVals = scoreSubjects
    .map(sub => (gradesData[sub.id] || {}).trungBinhCaNam)
    .filter(v => v !== null && v !== undefined && v !== '')
    .map(Number);
  const avgYear = yrVals.length > 0 ? Math.round((yrVals.reduce((a, b) => a + b, 0) / yrVals.length) * 10) / 10 : null;

  const activeSem = activeSemesterFilter === '2' ? 2 : 1;
  let scoreReady = 0;
  let highSubjects = 0;
  scoreSubjects.forEach(sub => {
    const tb = (gradesData[sub.id] || {})[`ky${activeSem}`]?.trungBinh;
    if (tb !== null && tb !== undefined && tb !== '') {
      scoreReady++;
      if (Number(tb) >= 8) highSubjects++;
    }
  });
  let pfPassed = 0;
  pfSubjects.forEach(sub => {
    const ck = (gradesData[sub.id] || {})[`ky${activeSem}`]?.cuoiKy;
    if (ck === 'D') pfPassed++;
  });
  return { avg1, avg2, avgYear, scoreReady, totalScore: scoreSubjects.length, highSubjects, pfPassed, totalPf: pfSubjects.length, activeSem };
}

function buildGradesKpiStripHtml(stats) {
  return `
    <div class="grades-kpi-strip" id="grades-kpi-strip">
      <div class="grades-kpi-card">
        <span class="grades-kpi-label">TB Học kỳ 1</span>
        <strong class="grades-kpi-val" style="${getScoreColor(stats.avg1)}">${formatScore(stats.avg1)}</strong>
      </div>
      <div class="grades-kpi-card">
        <span class="grades-kpi-label">TB Học kỳ 2</span>
        <strong class="grades-kpi-val" style="${getScoreColor(stats.avg2)}">${formatScore(stats.avg2)}</strong>
      </div>
      <div class="grades-kpi-card highlight">
        <span class="grades-kpi-label">TB Cả năm</span>
        <strong class="grades-kpi-val" style="${getScoreColor(stats.avgYear)}">${formatScore(stats.avgYear)}</strong>
      </div>
      <div class="grades-kpi-card">
        <span class="grades-kpi-label">Môn có TB (HK${stats.activeSem})</span>
        <strong class="grades-kpi-val" style="color:var(--primary-dark)">${stats.scoreReady}/${stats.totalScore}</strong>
      </div>
      <div class="grades-kpi-card">
        <span class="grades-kpi-label">Môn ≥ 8.0 (HK${stats.activeSem})</span>
        <strong class="grades-kpi-val" style="color:#2E7D32">${stats.highSubjects}</strong>
      </div>
    </div>
  `;
}

function syncGradesTableInPlace(uid, gradesData) {
  const container = document.getElementById('grades-table-container');
  if (!container) return false;
  const activeEl = document.activeElement;
  container.querySelectorAll('input[data-uid][data-subject], select[data-uid][data-subject]').forEach(el => {
    if (el === activeEl || el.dataset.uid !== uid) return;
    const subId = el.dataset.subject;
    const semKey = `ky${el.dataset.sem}`;
    const colType = el.dataset.col;
    const idx = el.dataset.idx;
    const subGrades = (gradesData[subId] || {})[semKey] || {};
    const val = idx !== undefined ? (subGrades[colType]?.[Number(idx)] ?? '') : (subGrades[colType] ?? '');
    const strVal = (val === null || val === undefined) ? '' : String(val);
    if (el.value !== strVal) {
      el.value = strVal;
      if (el.tagName === 'INPUT') el.setAttribute('style', strVal ? getScoreColor(strVal) : '');
    }
  });
  container.querySelectorAll('.grade-avg[data-avg-sub][data-avg-sem]').forEach(cell => {
    const subId = cell.dataset.avgSub;
    const sem = cell.dataset.avgSem;
    const avg = (gradesData[subId] || {})[`ky${sem}`]?.trungBinh;
    cell.textContent = formatScore(avg);
    cell.setAttribute('style', getScoreColor(avg));
  });
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');
  const stats = computeGradesSummaryStats(scoreSubjects, pfSubjects, gradesData);
  [1, 2].forEach(sem => {
    const totEl = container.querySelector(`[data-sem-overall="${sem}"]`);
    if (totEl) {
      const ov = sem === 1 ? stats.avg1 : stats.avg2;
      totEl.textContent = formatScore(ov);
      totEl.setAttribute('style', `${getScoreColor(ov)};font-size:15px`);
    }
  });
  const kpiWrap = document.getElementById('grades-kpi-strip');
  if (kpiWrap) {
    kpiWrap.outerHTML = buildGradesKpiStripHtml(stats);
  }
  return true;
}

function handleGradesTableKeyNav(event) {
  if (!event || !['Enter', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
  const el = event.target;
  if (!el || !el.classList.contains('grade-input')) return;
  if (el.classList.contains('student-pending-input') && event.key === 'Enter') return;
  event.preventDefault();
  const td = el.closest('td');
  const tr = td?.closest('tr');
  if (!td || !tr) return;
  const colIdx = Array.from(tr.children).indexOf(td);
  if (event.key === 'Enter') el.blur();
  const dir = event.key === 'ArrowUp' ? 'previousElementSibling' : 'nextElementSibling';
  let sibling = tr[dir];
  while (sibling && sibling.style.display === 'none') sibling = sibling[dir];
  if (sibling && colIdx >= 0) {
    const targetInput = sibling.children[colIdx]?.querySelector('input.grade-input');
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
    }
  }
}

function renderGradesTable(uid, gradesData) {
  const container = document.getElementById('grades-table-container');
  if (!container) return;

  const staff = isStaff();
  const isSelfStudent = currentUser?.role === 'student' && currentUser?.uid === uid;
  const subjects = sortSubjectsAZ(Object.values(allSubjects));

  if (subjects.length === 0) {
    container.innerHTML = `
      <div class="empty-state">${rmIconBadge('subjects', 'blue', 26)}<p>Chưa có môn học. Admin cần khởi tạo môn học!</p>
      ${staff ? `<button class="btn-primary mt-16" onclick="initDefaultSubjects()">${rmIcon('rocket', 15)} Khởi tạo môn học mặc định</button>` : ''}</div>`;
    return;
  }

  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');
  const stats = computeGradesSummaryStats(scoreSubjects, pfSubjects, gradesData);

  let html = buildGradesKpiStripHtml(stats);
  html += `
    <div class="grades-toolbar no-print">
      <div class="semester-tabs" style="margin:0">
        <button class="semester-tab ${activeSemesterFilter === 'all' ? 'active' : ''}" onclick="setSemesterFilter('all')">${rmIcon('subjects', 14)} Tất cả (HK1 + HK2 + Cả năm)</button>
        <button class="semester-tab ${activeSemesterFilter === '1' ? 'active' : ''}" onclick="setSemesterFilter('1')">${rmIcon('semester', 14)} Chỉ Học kỳ 1</button>
        <button class="semester-tab ${activeSemesterFilter === '2' ? 'active' : ''}" onclick="setSemesterFilter('2')">${rmIcon('semester', 14)} Chỉ Học kỳ 2</button>
      </div>
      <div class="grades-filter-bar">
        <input type="text" id="grades-subject-search" class="form-input" style="padding:7px 11px;min-width:170px" value="${escapeHtml(activeGradeSubjectQuery)}" placeholder="Tìm môn học..." oninput="applyGradesSubjectFilter()"/>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap">
          <input type="checkbox" id="grades-missing-only" ${activeGradeMissingOnly ? 'checked' : ''} onchange="applyGradesSubjectFilter()"/> Chưa đủ TB
        </label>
      </div>
    </div>
  `;

  // Hiển thị Học kỳ 1 và/hoặc Học kỳ 2 theo chiều dọc (mỗi hàng 1 môn)
  const semestersToShow = activeSemesterFilter === 'all' ? [1, 2] : [Number(activeSemesterFilter)];

  for (const sem of semestersToShow) {
    html += `
      <div class="semester-card">
        <div class="semester-banner">
          <h3>${rmIcon('semester', 16)} ${sem === 1 ? 'HỌC KỲ 1' : 'HỌC KỲ 2'}</h3>
          <span class="badge badge-primary">Hệ số: TX &amp; Dự phòng (×1) | GK (×2) | CK (×3) | Điểm + (cộng thẳng TB)</span>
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
  applyGradesSubjectFilter();
}

function buildVerticalScoreTable(subjects, gradesData, uid, sem, staff, isSelfStudent) {
  const canReport = canReportTargetGrade(currentGradesClassId, uid).allowed;
  let html = `<div class="grades-wrapper"><table class="grades-table" onkeydown="handleGradesTableKeyNav(event)">
    <thead>
      <tr>
        <th style="text-align:left;padding-left:12px;min-width:140px">Môn học</th>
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
    const avg = subGrades.trungBinh;
    const isMissing = avg === null || avg === undefined || avg === '' ? '1' : '0';
    const reportBtn = canReport
      ? ` <button type="button" class="btn-icon no-print" title="Báo cáo sai điểm môn ${escapeHtml(sub.name)}" onclick="openGradeReportModal('${currentGradesClassId}', '${uid}', '${sub.id}', ${sem})" style="font-size:12px;padding:1px 4px;color:var(--danger)">${rmIcon('report', 13)}</button>`
      : '';

    html += `<tr data-subject-row="1" data-subject-name="${escapeHtml(sub.name)}" data-missing="${isMissing}">`;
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
    html += `<td class="grade-avg" data-avg-sub="${sub.id}" data-avg-sem="${sem}" style="${getScoreColor(avg)}">${formatScore(avg)}</td>`;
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
      <td data-sem-overall="${sem}" style="${getScoreColor(overallSem)};font-size:15px">${formatScore(overallSem)}</td>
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
        <th style="text-align:left;padding-left:12px;min-width:140px">Môn học</th>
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
    const ckVal = subGrades.cuoiKy ?? '';
    const isMissing = !ckVal ? '1' : '0';
    const reportBtn = canReport
      ? ` <button type="button" class="btn-icon no-print" title="Báo cáo sai điểm môn ${escapeHtml(sub.name)}" onclick="openGradeReportModal('${currentGradesClassId}', '${uid}', '${sub.id}', ${sem})" style="font-size:12px;padding:1px 4px;color:var(--danger)">${rmIcon('report', 13)}</button>`
      : '';

    html += `<tr data-subject-row="1" data-subject-name="${escapeHtml(sub.name)}" data-missing="${isMissing}">`;
    html += `<td style="font-weight:700;text-align:left;padding-left:12px;white-space:nowrap">${escapeHtml(sub.name)}${reportBtn}</td>`;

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

    html += `<td>${renderPassFailCell(sub.id, sem, 'cuoiKy', null, ckVal, uid, staff, isSelfStudent)}</td>`;

    html += `<td><span class="${ckVal === 'D' ? 'grade-pass' : ckVal === 'CD' ? 'grade-fail' : ''}">${ckVal === 'D' ? `${rmIcon('check', 13)} Đạt` : ckVal === 'CD' ? `${rmIcon('cross', 13)} Chưa đạt` : '—'}</span></td>`;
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
        <h3>${rmIcon('trophy', 17)} TỔNG KẾT CẢ NĂM</h3>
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

  // Học sinh: chỉ được nhập khi ô đang trống & công tắc cho phép; đã có điểm -> khóa
  const allowSelfInput = typeof systemSettings === 'undefined' || systemSettings.allowStudentGradeInput !== false;
  if (!staff) {
    if (isSelfStudent && allowSelfInput && !hasValue) {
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
  const allowSelfInput = typeof systemSettings === 'undefined' || systemSettings.allowStudentGradeInput !== false;

  if (!staff) {
    if (isSelfStudent && allowSelfInput && !hasValue) {
      const indexAttr = colIndex !== null ? `data-idx="${colIndex}"` : '';
      return `<select class="pass-fail-select student-pending-input"
        data-uid="${uid}" data-subject="${subjectId}" data-sem="${semester}"
        data-col="${colType}" ${indexAttr}
        onchange="saveGrade(this, true)">
        <option value="" selected>—</option>
        <option value="D">Đạt</option>
        <option value="CD">Chưa đạt</option>
      </select>`;
    }
    if (value === 'D') return `<span class="grade-pass">${rmIcon('check', 13)} Đạt</span>`;
    if (value === 'CD') return `<span class="grade-fail">${rmIcon('cross', 13)} Chưa đạt</span>`;
    return '—';
  }

  const indexAttr = colIndex !== null ? `data-idx="${colIndex}"` : '';
  return `<select class="pass-fail-select"
    data-uid="${uid}" data-subject="${subjectId}" data-sem="${semester}"
    data-col="${colType}" ${indexAttr}
    onchange="saveGrade(this)">
    <option value="" ${!value ? 'selected' : ''}>—</option>
    <option value="D" ${value === 'D' ? 'selected' : ''}>Đạt</option>
    <option value="CD" ${value === 'CD' ? 'selected' : ''}>Chưa đạt</option>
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
        if (!currentGradesData[subjectId]) currentGradesData[subjectId] = {};
        if (!currentGradesData[subjectId][`ky${semester}`]) currentGradesData[subjectId][`ky${semester}`] = {};
        const semObj = currentGradesData[subjectId][`ky${semester}`];
        if (colIndex !== null) {
          if (!Array.isArray(semObj[colType])) semObj[colType] = [];
          semObj[colType][colIndex] = value;
        } else {
          semObj[colType] = value;
        }
        semObj.trungBinh = res.trungBinh;
        if (res.trungBinhCaNam !== undefined) currentGradesData[subjectId].trungBinhCaNam = res.trungBinhCaNam;

        const quickAvgCell = document.getElementById(`quick-avg-${uid}`);
        if (quickAvgCell) {
          quickAvgCell.textContent = formatScore(res.trungBinh);
          quickAvgCell.setAttribute('style', getScoreColor(res.trungBinh));
        }
        const stuAvgCell = document.querySelector(`.grade-avg[data-avg-sub="${subjectId}"][data-avg-sem="${semester}"]`);
        if (stuAvgCell) {
          stuAvgCell.textContent = formatScore(res.trungBinh);
          stuAvgCell.setAttribute('style', getScoreColor(res.trungBinh));
        }
        if (el.type === 'number') el.setAttribute('style', value !== null ? getScoreColor(value) : '');
        if (typeof refreshQuickGradeStats === 'function') refreshQuickGradeStats();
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

// ===== HỆ THỐNG XUẤT FILE EXCEL (.XLSX) & WORD (.DOC) CHUYÊN NGHIỆP (1.3.1) =====
function sanitizeExportFilename(str) {
  return String(str || 'RMClass_Export')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'RMClass_Export';
}

function toExcelNumOrEmpty(val) {
  if (val === null || val === undefined || val === '') return '';
  const n = Number(val);
  return isNaN(n) ? '' : n;
}

function getAcademicRankInfo(avg) {
  if (avg === null || avg === undefined || avg === '' || isNaN(Number(avg))) {
    return { label: '—', color: '#64748B', bg: '#F8FAFC' };
  }
  const n = Number(avg);
  if (n >= 8.0) return { label: 'Tốt', color: '#1B5E20', bg: '#E8F5E9' };
  if (n >= 6.5) return { label: 'Khá', color: '#0D47A1', bg: '#E3F2FD' };
  if (n >= 5.0) return { label: 'Đạt', color: '#E65100', bg: '#FFF3E0' };
  return { label: 'Chưa đạt', color: '#B71C1C', bg: '#FFEBEE' };
}

function applyExcelSheetLayout(ws, rows, mergeColCount = 0, bannerRowIndices = [], opts = {}) {
  const colWidths = [];
  const skipSet = new Set(bannerRowIndices);

  rows.forEach((row, rIdx) => {
    if (!Array.isArray(row) || skipSet.has(rIdx)) return;
    row.forEach((cell, cIdx) => {
      const len = String(cell ?? '').length;
      const prev = colWidths[cIdx] || 8;
      if (len + 3 > prev) colWidths[cIdx] = Math.min(len + 3, 46);
    });
  });

  // Đảm bảo cột STT / ô điểm tối thiểu dễ nhìn và cột Tên đủ rộng
  ws['!cols'] = colWidths.map((w, idx) => ({ wch: Math.max(idx === 0 ? 10 : 8, w || 10) }));

  // Row heights cho tiêu đề & SMAS disclaimer
  ws['!rows'] = rows.map((_, rIdx) => {
    if (rIdx === 0) return { hpt: 28 };
    if (rIdx === 1) return { hpt: 26 };
    if (bannerRowIndices.includes(rIdx)) return { hpt: 22 };
    return { hpt: 19 };
  });

  if (mergeColCount > 1 && bannerRowIndices.length > 0) {
    ws['!merges'] = bannerRowIndices.map(rIdx => ({
      s: { r: rIdx, c: 0 },
      e: { r: rIdx, c: mergeColCount - 1 }
    }));
  }

  if (typeof opts.autoFilterRow === 'number' && opts.colCount > 1) {
    const startRef = XLSX.utils.encode_cell({ r: opts.autoFilterRow, c: 0 });
    const endRef = XLSX.utils.encode_cell({ r: opts.autoFilterRow, c: opts.colCount - 1 });
    ws['!autofilter'] = { ref: `${startRef}:${endRef}` };
  }

  // Định dạng 1 chữ số thập phân (0.0) cho các cột điểm thập phân
  if (Array.isArray(opts.floatCols) && opts.floatCols.length > 0) {
    const floatSet = new Set(opts.floatCols);
    const headerRow = typeof opts.dataStartRow === 'number' ? opts.dataStartRow : 0;
    for (let r = headerRow; r < rows.length; r++) {
      floatSet.forEach(c => {
        const addr = XLSX.utils.encode_cell({ r, c });
        if (ws[addr] && typeof ws[addr].v === 'number') {
          ws[addr].z = '0.0';
        }
      });
    }
  }
}

function buildWordDocumentHtml({ title, subtitle = '', landscape = false, bodyHtml = '', showSignature = true, teacherName = '', studentName = '', schoolTag = 'HỆ THỐNG QUẢN LÝ LỚP HỌC RMCLASS MANAGER' }) {
  const nowStr = new Date();
  const dateLine = `Ngày ${String(nowStr.getDate()).padStart(2, '0')} tháng ${String(nowStr.getMonth() + 1).padStart(2, '0')} năm ${nowStr.getFullYear()}`;
  const pageSizeCss = landscape ? '29.7cm 21cm' : '21cm 29.7cm';
  const pageOrient = landscape ? 'landscape' : 'portrait';

  const signatureHtml = showSignature ? `
    <table class="sig-table">
      <tr>
        <td>
          <strong>PHỤ HUYNH HỌC SINH</strong><br/>
          <em>(Ký và ghi rõ họ tên)</em>
          <div style="height:56px"></div>
          <span>....................................</span>
        </td>
        <td>
          <strong>${studentName ? 'HỌC SINH' : 'ĐẠI DIỆN LỚP'}</strong><br/>
          <em>(Ký và ghi rõ họ tên)</em>
          <div style="height:56px"></div>
          <span>${studentName ? escapeHtml(studentName) : '....................................'}</span>
        </td>
        <td>
          <em>${dateLine}</em><br/>
          <strong>GIÁO VIÊN CHỦ NHIỆM</strong><br/>
          <em>(Ký và ghi rõ họ tên)</em>
          <div style="height:44px"></div>
          <span>${teacherName ? escapeHtml(teacherName) : '....................................'}</span>
        </td>
      </tr>
    </table>
  ` : `<p style="text-align:right;font-style:italic;margin-top:16px">Xuất lúc ${nowStr.toLocaleString('vi-VN')}</p>`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]><xml>
 <w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
  <w:DoNotOptimizeForBrowser/>
 </w:WordDocument>
</xml><![endif]-->
<style>
  @page WordSection1 {
    size: ${pageSizeCss};
    mso-page-orientation: ${pageOrient};
    margin: 1.5cm 1.4cm 1.5cm 1.4cm;
  }
  div.WordSection1 { page: WordSection1; }
  body {
    font-family: 'Times New Roman', Times, serif;
    font-size: 12pt;
    color: #111827;
    line-height: 1.4;
  }
  .doc-header-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
  }
  .doc-header-table td {
    border: none;
    text-align: center;
    vertical-align: top;
    padding: 2px 4px;
    font-size: 11pt;
  }
  h1.doc-title {
    text-align: center;
    font-size: 16pt;
    color: #0D47A1;
    margin: 8px 0 4px;
    text-transform: uppercase;
  }
  .doc-subtitle {
    text-align: center;
    font-size: 11pt;
    color: #475569;
    margin: 0 0 10px;
  }
  .smas-box {
    border: 1.5px solid #C62828;
    background-color: #FFEBEE;
    color: #B71C1C;
    padding: 7px 10px;
    font-weight: bold;
    text-align: center;
    font-size: 10.5pt;
    margin-bottom: 12px;
  }
  .info-grid-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
    background-color: #F8FBFF;
  }
  .info-grid-table td {
    border: 1px solid #BBDEFB;
    padding: 6px 10px;
    text-align: left;
    font-size: 11pt;
  }
  h3.sec-title {
    color: #0D47A1;
    font-size: 12.5pt;
    margin: 14px 0 6px;
    border-bottom: 1.5px solid #1565C0;
    padding-bottom: 3px;
  }
  table.data-grid {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
  }
  table.data-grid th, table.data-grid td {
    border: 1px solid #334155;
    padding: 5px 5px;
    text-align: center;
    font-size: 10.5pt;
  }
  table.data-grid th {
    background-color: #DBEAFE;
    color: #0F172A;
    font-weight: bold;
  }
  table.data-grid tr.summary-row td {
    background-color: #FEF3C7;
    font-weight: bold;
  }
  .sig-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 20px;
  }
  .sig-table td {
    width: 33.3%;
    border: none;
    text-align: center;
    vertical-align: top;
    font-size: 11pt;
  }
</style>
</head>
<body>
<div class="WordSection1">
  <table class="doc-header-table">
    <tr>
      <td style="width:45%">
        <strong>${escapeHtml(schoolTag)}</strong><br/>
        <span>PHIẾU BÁO KẾT QUẢ HỌC TẬP</span><br/>
        <span>——————</span>
      </td>
      <td style="width:55%">
        <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
        <strong>Độc lập - Tự do - Hạnh phúc</strong><br/>
        <span>————————————</span>
      </td>
    </tr>
  </table>
  <h1 class="doc-title">${escapeHtml(title)}</h1>
  ${subtitle ? `<p class="doc-subtitle">${escapeHtml(subtitle)}</p>` : ''}
  <div class="smas-box">LƯU Ý BẮT BUỘC: ${escapeHtml(SMAS_DISCLAIMER)}</div>
  ${bodyHtml}
  ${signatureHtml}
</div>
</body>
</html>`;
}

function downloadWordBlob(docHtml, fileName) {
  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ===== MỞ MODAL TÙY CHỈNH & XUẤT EXCEL / WORD HỌC SINH =====
function exportGradesExcel() {
  if (typeof XLSX === 'undefined') {
    showToast('Đang tải thư viện Excel, vui lòng thử lại sau giây lát!', 'warning');
    return;
  }
  if (!currentGradesUid || !currentGradesClassId) {
    showToast('Vui lòng chọn lớp và học sinh trước khi xuất!', 'warning');
    return;
  }
  openStudentExportModal('excel');
}

function exportGradesWord() {
  if (!currentGradesUid || !currentGradesClassId) {
    showToast('Vui lòng chọn lớp và học sinh trước khi xuất!', 'warning');
    return;
  }
  openStudentExportModal('word');
}

function openStudentExportModal(mode) {
  const user = allUsers[currentGradesUid] || {};
  const cls = allClasses[currentGradesClassId] || {};
  const isWord = mode === 'word';
  const defaultName = `${isWord ? 'PhieuDiem' : 'BangDiem'}_${sanitizeExportFilename(user.fullName || 'HocSinh')}_${sanitizeExportFilename(cls.name || '')}`;

  openModal(`
    <div class="modal-title" style="color:${isWord ? '#1565C0' : '#2E7D32'}">
      <i class="fas ${isWord ? 'fa-file-word' : 'fa-file-excel'}"></i> Tùy Chỉnh Xuất ${isWord ? 'Word (.doc)' : 'Excel (.xlsx)'} Cá Nhân
    </div>
    <p class="text-muted" style="margin-bottom:12px">
      Học sinh: <strong>${escapeHtml(user.fullName || user.email)}</strong> • Lớp: <strong>${escapeHtml(cls.name || '—')}</strong>
    </p>
    <div class="form-row">
      <div class="form-group">
        <label>Phạm vi học kỳ</label>
        <select id="exp-stu-scope" class="form-select" style="width:100%">
          <option value="all" ${activeSemesterFilter === 'all' ? 'selected' : ''}>Cả năm (HK1 + HK2 + Tổng kết)</option>
          <option value="1" ${activeSemesterFilter === '1' ? 'selected' : ''}>Chỉ Học kỳ 1</option>
          <option value="2" ${activeSemesterFilter === '2' ? 'selected' : ''}>Chỉ Học kỳ 2</option>
        </select>
      </div>
      ${isWord ? `
        <div class="form-group">
          <label>Khổ giấy in A4</label>
          <select id="exp-stu-orient" class="form-select" style="width:100%">
            <option value="portrait">Khổ dọc (Portrait)</option>
            <option value="landscape">Khổ ngang (Landscape)</option>
          </select>
        </div>
      ` : `
        <div class="form-group">
          <label>Tên tệp xuất ra</label>
          <input type="text" id="exp-stu-filename" class="form-input" value="${escapeHtml(defaultName)}"/>
        </div>
      `}
    </div>
    ${isWord ? `
      <div class="form-group">
        <label>Tên tệp xuất ra</label>
        <input type="text" id="exp-stu-filename" class="form-input" value="${escapeHtml(defaultName)}"/>
      </div>
    ` : ''}
    <div class="export-options-grid">
      <label class="export-opt-check"><input type="checkbox" id="exp-stu-pf" checked/> Kèm môn Đạt / Chưa đạt</label>
      <label class="export-opt-check"><input type="checkbox" id="exp-stu-rank" checked/> Kèm cột Xếp loại tham khảo</label>
      ${isWord ? `<label class="export-opt-check"><input type="checkbox" id="exp-stu-sig" checked/> Kèm khung Chữ ký (PHHS/HS/GVCN)</label>` : ''}
    </div>
    <div class="form-actions">
      <button type="button" class="${isWord ? 'btn-primary' : 'btn-success'}" onclick="submitStudentExport('${mode}')">
        <i class="fas fa-download"></i> Xuất file ${isWord ? '.doc' : '.xlsx'} ngay
      </button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

function submitStudentExport(mode) {
  const opts = {
    scope: document.getElementById('exp-stu-scope')?.value || 'all',
    includePassFail: Boolean(document.getElementById('exp-stu-pf')?.checked),
    includeRank: Boolean(document.getElementById('exp-stu-rank')?.checked),
    includeSignature: Boolean(document.getElementById('exp-stu-sig')?.checked),
    landscape: document.getElementById('exp-stu-orient')?.value === 'landscape',
    fileName: sanitizeExportFilename(document.getElementById('exp-stu-filename')?.value || 'BangDiem')
  };
  closeModal();
  if (mode === 'word') executeStudentWordExport(opts);
  else executeStudentExcelExport(opts);
}

function executeStudentExcelExport(opts) {
  const user = allUsers[currentGradesUid] || {};
  const cls = allClasses[currentGradesClassId] || {};
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');
  const sems = opts.scope === 'all' ? [1, 2] : [Number(opts.scope)];

  const wb = XLSX.utils.book_new();

  // Sheet Tổng Quan & Tổng Kết
  if (opts.scope === 'all') {
    const yearAvgs = [];
    const hk1Avgs = [];
    const hk2Avgs = [];
    const sumHeader = ['STT', 'Môn học', 'Loại đánh giá', 'TB HK1', 'TB HK2', 'TB Cả năm'];
    if (opts.includeRank) sumHeader.push('Xếp loại tham khảo');

    const sumRows = [
      [`PHIẾU TỔNG KẾT KẾT QUẢ HỌC TẬP CẢ NĂM — ${user.fullName || user.email}`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [`Học sinh: ${user.fullName || user.email}  |  Mã HS: ${user.studentCode || 'N/A'}  |  Lớp: ${cls.name || 'N/A'}  |  Biệt danh: ${user.nickname || '—'}  |  Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}`],
      [],
      sumHeader
    ];

    scoreSubjects.forEach((sub, idx) => {
      const g = currentGradesData[sub.id] || {};
      const tb1 = toExcelNumOrEmpty(g.ky1?.trungBinh);
      const tb2 = toExcelNumOrEmpty(g.ky2?.trungBinh);
      const tbCn = toExcelNumOrEmpty(g.trungBinhCaNam);
      if (typeof tb1 === 'number') hk1Avgs.push(tb1);
      if (typeof tb2 === 'number') hk2Avgs.push(tb2);
      if (typeof tbCn === 'number') yearAvgs.push(tbCn);

      const row = [idx + 1, sub.name, 'Điểm số', tb1, tb2, tbCn];
      if (opts.includeRank) row.push(getAcademicRankInfo(tbCn).label);
      sumRows.push(row);
    });

    if (opts.includePassFail && pfSubjects.length > 0) {
      pfSubjects.forEach((sub, idx) => {
        const g = currentGradesData[sub.id] || {};
        const fmt = v => v === 'D' ? 'Đạt' : v === 'CD' ? 'Chưa đạt' : '—';
        const ck1 = fmt(g.ky1?.cuoiKy);
        const ck2 = fmt(g.ky2?.cuoiKy);
        const yearRes = g.ky2?.cuoiKy ? ck2 : ck1;
        const row = [scoreSubjects.length + idx + 1, sub.name, 'Đạt / Chưa đạt', ck1, ck2, yearRes];
        if (opts.includeRank) row.push(yearRes);
        sumRows.push(row);
      });
    }

    const avgAll = arr => arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : '';
    const ov1 = avgAll(hk1Avgs);
    const ov2 = avgAll(hk2Avgs);
    const ovCn = avgAll(yearAvgs);
    const totalRow = ['', 'ĐIỂM TRUNG BÌNH CHUNG TẤT CẢ MÔN', '', ov1, ov2, ovCn];
    if (opts.includeRank) totalRow.push(getAcademicRankInfo(ovCn).label);
    sumRows.push([]);
    sumRows.push(totalRow);

    const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
    applyExcelSheetLayout(wsSum, sumRows, sumHeader.length, [0, 1, 2], { floatCols: [3, 4, 5], dataStartRow: 5 });
    XLSX.utils.book_append_sheet(wb, wsSum, 'Tong Ket Ca Nam');
  }

  for (const sem of sems) {
    const header = ['STT', 'Môn học', 'TX1', 'TX2', 'TX3', 'TX4', 'DP1', 'DP2', 'Điểm +', 'Giữa kỳ', 'Cuối kỳ', `TB HK${sem}`];
    if (opts.includeRank) header.push('Xếp loại');

    const rows = [
      [`BẢNG ĐIỂM HỌC KỲ ${sem} — LỚP ${cls.name || ''} (${cls.year || ''}–${(cls.year || 0) + 1})`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [`Học sinh: ${user.fullName || user.email}  |  Mã HS: ${user.studentCode || 'N/A'}  |  Biệt danh: ${user.nickname || '—'}  |  Chức vụ: ${user.classRole ? getClassRoleLabel(user.classRole) : 'Thành viên'}`],
      [],
      header
    ];

    const semAvgs = [];
    scoreSubjects.forEach((sub, idx) => {
      const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
      const tb = toExcelNumOrEmpty(g.trungBinh);
      if (typeof tb === 'number') semAvgs.push(tb);
      const row = [
        idx + 1,
        sub.name,
        toExcelNumOrEmpty(g.thuongXuyen?.[0]),
        toExcelNumOrEmpty(g.thuongXuyen?.[1]),
        toExcelNumOrEmpty(g.thuongXuyen?.[2]),
        toExcelNumOrEmpty(g.thuongXuyen?.[3]),
        toExcelNumOrEmpty(g.duPhong?.[0]),
        toExcelNumOrEmpty(g.duPhong?.[1]),
        toExcelNumOrEmpty(g.diemCong),
        toExcelNumOrEmpty(g.giuaKy),
        toExcelNumOrEmpty(g.cuoiKy),
        tb
      ];
      if (opts.includeRank) row.push(getAcademicRankInfo(tb).label);
      rows.push(row);
    });

    const overallSem = semAvgs.length ? Math.round((semAvgs.reduce((a, b) => a + b, 0) / semAvgs.length) * 10) / 10 : '';
    const sumRow = ['', `ĐIỂM TRUNG BÌNH CHUNG HỌC KỲ ${sem}`, '', '', '', '', '', '', '', '', '', overallSem];
    if (opts.includeRank) sumRow.push(getAcademicRankInfo(overallSem).label);
    rows.push(sumRow);

    if (opts.includePassFail && pfSubjects.length > 0) {
      rows.push([]);
      rows.push(['STT', 'Môn đánh giá Đạt / Chưa đạt', 'TX1', 'TX2', 'DP1', 'DP2', 'Cuối kỳ', `Kết quả HK${sem}`]);
      pfSubjects.forEach((sub, idx) => {
        const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
        const fmt = v => v === 'D' ? 'Đạt' : v === 'CD' ? 'Chưa đạt' : '—';
        rows.push([
          idx + 1,
          sub.name,
          fmt(g.thuongXuyen?.[0]),
          fmt(g.thuongXuyen?.[1]),
          fmt(g.duPhong?.[0]),
          fmt(g.duPhong?.[1]),
          fmt(g.cuoiKy),
          fmt(g.cuoiKy)
        ]);
      });
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyExcelSheetLayout(ws, rows, header.length, [0, 1, 2], { floatCols: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], dataStartRow: 5 });
    XLSX.utils.book_append_sheet(wb, ws, `Hoc Ky ${sem}`);
  }

  XLSX.writeFile(wb, `${opts.fileName}.xlsx`);
  showToast('Đã xuất file Excel định dạng chuẩn!', 'success');
}

function executeStudentWordExport(opts) {
  const user = allUsers[currentGradesUid] || {};
  const cls = allClasses[currentGradesClassId] || {};
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');
  const sems = opts.scope === 'all' ? [1, 2] : [Number(opts.scope)];

  const infoGrid = `
    <table class="info-grid-table">
      <tr>
        <td><strong>Họ và tên học sinh:</strong> ${escapeHtml(user.fullName || user.email)}</td>
        <td><strong>Mã học sinh:</strong> ${escapeHtml(user.studentCode || 'N/A')}</td>
      </tr>
      <tr>
        <td><strong>Lớp / Niên khóa:</strong> ${escapeHtml(cls.name || '—')} (${cls.year || ''}–${(cls.year || 0) + 1})</td>
        <td><strong>Biệt danh / Chức vụ:</strong> ${escapeHtml(user.nickname || '—')} (${escapeHtml(user.classRole ? getClassRoleLabel(user.classRole) : 'Thành viên')})</td>
      </tr>
    </table>
  `;

  const buildSemHtml = (sem) => {
    const semAvgs = [];
    const trs = scoreSubjects.map((sub, idx) => {
      const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
      const tb = g.trungBinh;
      if (tb !== null && tb !== undefined && tb !== '') semAvgs.push(Number(tb));
      const rk = getAcademicRankInfo(tb);
      const cell = v => (v !== null && v !== undefined && v !== '') ? escapeHtml(String(v)) : '—';

      return `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:left;font-weight:bold">${escapeHtml(sub.name)}</td>
        <td>${cell(g.thuongXuyen?.[0])}</td>
        <td>${cell(g.thuongXuyen?.[1])}</td>
        <td>${cell(g.thuongXuyen?.[2])}</td>
        <td>${cell(g.thuongXuyen?.[3])}</td>
        <td>${cell(g.duPhong?.[0])}</td>
        <td>${cell(g.duPhong?.[1])}</td>
        <td>${cell(g.diemCong)}</td>
        <td>${cell(g.giuaKy)}</td>
        <td>${cell(g.cuoiKy)}</td>
        <td style="font-weight:bold;color:${rk.color};background-color:${rk.bg}">${formatScore(tb)}</td>
        ${opts.includeRank ? `<td style="color:${rk.color};font-weight:bold">${escapeHtml(rk.label)}</td>` : ''}
      </tr>`;
    }).join('');

    const overallSem = semAvgs.length ? Math.round((semAvgs.reduce((a, b) => a + b, 0) / semAvgs.length) * 10) / 10 : null;
    const overallRk = getAcademicRankInfo(overallSem);

    let pfHtml = '';
    if (opts.includePassFail && pfSubjects.length > 0) {
      const pfRows = pfSubjects.map((sub, idx) => {
        const g = (currentGradesData[sub.id] || {})[`ky${sem}`] || {};
        const fmt = v => v === 'D' ? 'Đạt' : v === 'CD' ? 'Chưa đạt' : '—';
        const resColor = g.cuoiKy === 'D' ? '#1B5E20' : g.cuoiKy === 'CD' ? '#B71C1C' : '#64748B';
        return `<tr>
          <td>${idx + 1}</td>
          <td style="text-align:left;font-weight:bold">${escapeHtml(sub.name)}</td>
          <td>${fmt(g.thuongXuyen?.[0])}</td>
          <td>${fmt(g.thuongXuyen?.[1])}</td>
          <td>${fmt(g.duPhong?.[0])}</td>
          <td>${fmt(g.duPhong?.[1])}</td>
          <td style="font-weight:bold;color:${resColor}">${fmt(g.cuoiKy)}</td>
        </tr>`;
      }).join('');

      pfHtml = `
        <table class="data-grid" style="margin-top:8px">
          <thead>
            <tr><th style="width:36px">STT</th><th style="text-align:left">Môn đánh giá Đạt / Chưa đạt (HK${sem})</th><th>TX1</th><th>TX2</th><th>DP1</th><th>DP2</th><th>Kết quả HK${sem}</th></tr>
          </thead>
          <tbody>${pfRows}</tbody>
        </table>
      `;
    }

    return `
      <h3 class="sec-title">PHẦN ${sem}: KẾT QUẢ HỌC KỲ ${sem}</h3>
      <table class="data-grid">
        <thead>
          <tr>
            <th style="width:32px">STT</th><th style="text-align:left">Môn học</th><th>TX1</th><th>TX2</th><th>TX3</th><th>TX4</th>
            <th>DP1</th><th>DP2</th><th>+</th><th>GK</th><th>CK</th><th>TB HK${sem}</th>
            ${opts.includeRank ? '<th>Xếp loại</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${trs}
          <tr class="summary-row">
            <td colspan="11" style="text-align:right;padding-right:10px">Điểm Trung Bình Chung Học kỳ ${sem}:</td>
            <td style="color:${overallRk.color}">${formatScore(overallSem)}</td>
            ${opts.includeRank ? `<td style="color:${overallRk.color}">${escapeHtml(overallRk.label)}</td>` : ''}
          </tr>
        </tbody>
      </table>
      ${pfHtml}
    `;
  };

  let yearSummaryHtml = '';
  if (opts.scope === 'all') {
    const yearAvgs = [];
    const scoreTrs = scoreSubjects.map((sub, idx) => {
      const g = currentGradesData[sub.id] || {};
      const tb1 = g.ky1?.trungBinh;
      const tb2 = g.ky2?.trungBinh;
      const tbCn = g.trungBinhCaNam;
      if (tbCn !== null && tbCn !== undefined) yearAvgs.push(Number(tbCn));
      const rk = getAcademicRankInfo(tbCn);
      return `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:left;font-weight:bold">${escapeHtml(sub.name)}</td>
        <td>${formatScore(tb1)}</td>
        <td>${formatScore(tb2)}</td>
        <td style="font-weight:bold;color:${rk.color};background-color:${rk.bg}">${formatScore(tbCn)}</td>
        ${opts.includeRank ? `<td style="color:${rk.color};font-weight:bold">${escapeHtml(rk.label)}</td>` : ''}
      </tr>`;
    }).join('');

    const pfTrs = opts.includePassFail ? pfSubjects.map((sub, idx) => {
      const g = currentGradesData[sub.id] || {};
      const fmt = v => v === 'D' ? 'Đạt' : v === 'CD' ? 'Chưa đạt' : '—';
      return `<tr>
        <td>${scoreSubjects.length + idx + 1}</td>
        <td style="text-align:left;font-weight:bold">${escapeHtml(sub.name)} (Đ/CĐ)</td>
        <td>${fmt(g.ky1?.cuoiKy)}</td>
        <td>${fmt(g.ky2?.cuoiKy)}</td>
        <td style="font-weight:bold">${fmt(g.ky2?.cuoiKy || g.ky1?.cuoiKy)}</td>
        ${opts.includeRank ? `<td>${fmt(g.ky2?.cuoiKy || g.ky1?.cuoiKy)}</td>` : ''}
      </tr>`;
    }).join('') : '';

    const ovCn = yearAvgs.length ? Math.round((yearAvgs.reduce((a, b) => a + b, 0) / yearAvgs.length) * 10) / 10 : null;
    const ovRk = getAcademicRankInfo(ovCn);

    yearSummaryHtml = `
      <h3 class="sec-title">TỔNG KẾT CẢ NĂM HỌC</h3>
      <table class="data-grid">
        <thead>
          <tr><th style="width:36px">STT</th><th style="text-align:left">Môn học</th><th>TB HK1</th><th>TB HK2</th><th>TB Cả năm</th>${opts.includeRank ? '<th>Xếp loại</th>' : ''}</tr>
        </thead>
        <tbody>
          ${scoreTrs}
          ${pfTrs}
          <tr class="summary-row">
            <td colspan="4" style="text-align:right;padding-right:10px">Điểm Trung Bình Chung Cả Năm:</td>
            <td style="color:${ovRk.color}">${formatScore(ovCn)}</td>
            ${opts.includeRank ? `<td style="color:${ovRk.color}">${escapeHtml(ovRk.label)}</td>` : ''}
          </tr>
        </tbody>
      </table>
    `;
  }

  const docHtml = buildWordDocumentHtml({
    title: 'PHIẾU BẢNG ĐIỂM HỌC TẬP CÁ NHÂN',
    subtitle: `Lớp ${cls.name || '—'} • Niên khóa ${cls.year || ''}–${(cls.year || 0) + 1}`,
    landscape: opts.landscape,
    showSignature: opts.includeSignature,
    studentName: user.fullName || user.email || '',
    bodyHtml: infoGrid + sems.map(buildSemHtml).join('') + yearSummaryHtml
  });

  downloadWordBlob(docHtml, `${opts.fileName}.doc`);
  showToast('Đã xuất file Word chuẩn A4 thành công!', 'success');
}

// ===== MỞ MODAL TÙY CHỈNH & XUẤT EXCEL / WORD TỔNG HỢP CẢ LỚP (GIÁO VIÊN / ADMIN) =====
function openClassExportModal(mode = 'excel', preselectClassId = '') {
  const classes = sortClassesAZ(Object.values(allClasses));
  if (classes.length === 0) {
    showToast('Chưa có lớp học nào để xuất báo cáo!', 'warning');
    return;
  }
  const selectedId = preselectClassId && allClasses[preselectClassId]
    ? preselectClassId
    : (typeof adminSelectedClass !== 'undefined' && adminSelectedClass && allClasses[adminSelectedClass] ? adminSelectedClass : classes[0].id);

  const isWord = mode === 'word';
  const clsName = allClasses[selectedId]?.name || 'Lop';
  const defaultName = `${isWord ? 'BaoCaoDiem' : 'BangDiem'}_Lop_${sanitizeExportFilename(clsName)}`;

  openModal(`
    <div class="modal-title" style="color:${isWord ? '#1565C0' : '#2E7D32'}">
      <i class="fas ${isWord ? 'fa-file-word' : 'fa-file-excel'}"></i> Xuất Báo Cáo ${isWord ? 'Word (.doc)' : 'Excel (.xlsx)'} Tổng Hợp Cả Lớp
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Chọn lớp xuất báo cáo</label>
        <select id="cexp-class" class="form-select" style="width:100%" onchange="document.getElementById('cexp-filename').value='${isWord ? 'BaoCaoDiem' : 'BangDiem'}_Lop_' + sanitizeExportFilename(allClasses[this.value]?.name || '')">
          ${classes.map(c => `<option value="${c.id}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.name)} (${Object.keys(c.students || {}).length} HS)</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Phạm vi học kỳ</label>
        <select id="cexp-scope" class="form-select" style="width:100%">
          <option value="all">Cả năm (HK1 + HK2 + Tổng kết)</option>
          <option value="1">Chỉ Học kỳ 1</option>
          <option value="2">Chỉ Học kỳ 2</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Tên tệp xuất ra</label>
        <input type="text" id="cexp-filename" class="form-input" value="${escapeHtml(defaultName)}"/>
      </div>
      ${isWord ? `
        <div class="form-group">
          <label>Khổ giấy Word A4</label>
          <select id="cexp-orient" class="form-select" style="width:100%">
            <option value="landscape" selected>A4 Ngang (khuyên dùng cho nhiều cột môn)</option>
            <option value="portrait">A4 Dọc</option>
          </select>
        </div>
      ` : ''}
    </div>
    <div class="export-options-grid">
      <label class="export-opt-check"><input type="checkbox" id="cexp-stats" checked/> Kèm bảng Thống kê chất lượng lớp</label>
      <label class="export-opt-check"><input type="checkbox" id="cexp-pf" checked/> Kèm các môn Đạt / Chưa đạt</label>
      <label class="export-opt-check"><input type="checkbox" id="cexp-rank" checked/> Kèm cột Xếp loại tham khảo</label>
      ${isWord ? `<label class="export-opt-check"><input type="checkbox" id="cexp-sig" checked/> Kèm khung Chữ ký GVCN</label>` : ''}
    </div>
    <div class="form-actions">
      <button type="button" class="${isWord ? 'btn-primary' : 'btn-success'}" onclick="submitClassExport('${mode}')">
        <i class="fas fa-download"></i> Tải xuống ${isWord ? '.doc' : '.xlsx'} ngay
      </button>
      <button type="button" class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitClassExport(mode) {
  const classId = document.getElementById('cexp-class')?.value;
  if (!classId || !allClasses[classId]) return;
  const opts = {
    classId,
    scope: document.getElementById('cexp-scope')?.value || 'all',
    includeStats: Boolean(document.getElementById('cexp-stats')?.checked),
    includePassFail: Boolean(document.getElementById('cexp-pf')?.checked),
    includeRank: Boolean(document.getElementById('cexp-rank')?.checked),
    includeSignature: Boolean(document.getElementById('cexp-sig')?.checked),
    landscape: document.getElementById('cexp-orient')?.value !== 'portrait',
    fileName: sanitizeExportFilename(document.getElementById('cexp-filename')?.value || 'BangDiem_Lop')
  };
  closeModal();

  showToast('Đang tổng hợp bảng điểm cả lớp...', 'info', 2000);
  try {
    const res = await apiCall(`/api/grades/${classId}`);
    const allGrades = res.grades || {};
    if (mode === 'word') executeClassWordExport(opts, allGrades);
    else executeClassExcelExport(opts, allGrades);
  } catch {
    showToast('Lỗi tải dữ liệu điểm của lớp!', 'error');
  }
}

function computeClassSemesterSummary(cls, allGrades, scoreSubjects, semKey) {
  const studentUids = typeof getValidClassStudentUids === 'function'
    ? getValidClassStudentUids(cls)
    : Object.keys(cls.students || {});
  const perStudent = [];
  let sumAll = 0;
  let countValid = 0;
  let minAvg = null;
  let maxAvg = null;
  const counts = { tot: 0, kha: 0, dat: 0, chuaDat: 0, missing: 0 };

  studentUids.forEach(uid => {
    const gStu = allGrades[uid] || {};
    const subjValues = scoreSubjects.map(s => {
      if (semKey === 'year') return toExcelNumOrEmpty(gStu[s.id]?.trungBinhCaNam);
      return toExcelNumOrEmpty(gStu[s.id]?.[`ky${semKey}`]?.trungBinh);
    });
    const nums = subjValues.filter(v => typeof v === 'number');
    const overall = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : '';

    if (typeof overall === 'number') {
      countValid++;
      sumAll += overall;
      if (minAvg === null || overall < minAvg) minAvg = overall;
      if (maxAvg === null || overall > maxAvg) maxAvg = overall;
      if (overall >= 8.0) counts.tot++;
      else if (overall >= 6.5) counts.kha++;
      else if (overall >= 5.0) counts.dat++;
      else counts.chuaDat++;
    } else {
      counts.missing++;
    }
    perStudent.push({ uid, subjValues, overall });
  });

  const classMean = countValid ? Math.round((sumAll / countValid) * 100) / 100 : '';
  return { perStudent, countValid, classMean, minAvg: minAvg ?? '', maxAvg: maxAvg ?? '', counts };
}

function executeClassExcelExport(opts, allGrades) {
  if (typeof XLSX === 'undefined') {
    showToast('Thư viện Excel đang tải, vui lòng thử lại!', 'warning');
    return;
  }
  const cls = allClasses[opts.classId] || {};
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');
  const sems = opts.scope === 'all' ? [1, 2] : [Number(opts.scope)];
  const wb = XLSX.utils.book_new();

  // Sheet Thống Kê Chất Lượng Lớp
  if (opts.includeStats) {
    const statRows = [
      [`BÁO CÁO THỐNG KÊ CHẤT LƯỢNG HỌC TẬP — LỚP ${cls.name || ''}`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [`Niên khóa: ${cls.year || ''}–${(cls.year || 0) + 1}  |  Sĩ số: ${(typeof getValidClassStudentUids === 'function' ? getValidClassStudentUids(cls) : Object.keys(cls.students || {})).length} HS  |  Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}`],
      [],
      ['Học kỳ / Giai đoạn', 'HS có điểm', 'TB Chung Lớp', 'Cao nhất', 'Thấp nhất', 'Tốt (≥8.0)', 'Khá (6.5-7.9)', 'Đạt (5.0-6.4)', 'Chưa đạt (<5.0)', 'Chưa nhập']
    ];
    const statKeys = opts.scope === 'all' ? [1, 2, 'year'] : [Number(opts.scope)];
    statKeys.forEach(k => {
      const s = computeClassSemesterSummary(cls, allGrades, scoreSubjects, k);
      const label = k === 'year' ? 'Cả năm' : `Học kỳ ${k}`;
      statRows.push([label, s.countValid, s.classMean, s.maxAvg, s.minAvg, s.counts.tot, s.counts.kha, s.counts.dat, s.counts.chuaDat, s.counts.missing]);
    });
    const wsStat = XLSX.utils.aoa_to_sheet(statRows);
    applyExcelSheetLayout(wsStat, statRows, 10, [0, 1, 2], { floatCols: [2, 3, 4], dataStartRow: 5 });
    XLSX.utils.book_append_sheet(wb, wsStat, 'Thong Ke Lop');
  }

  for (const sem of sems) {
    const header = ['STT', 'Họ và tên', 'Biệt danh', 'Mã HS', 'Chức vụ', ...scoreSubjects.map(s => s.name)];
    const pfColsStart = header.length;
    if (opts.includePassFail) {
      pfSubjects.forEach(s => header.push(`${s.name} (Đ/CĐ)`));
    }
    const tbColIdx = header.length;
    header.push('TB Chung');
    if (opts.includeRank) header.push('Xếp loại tham khảo');

    const rows = [
      [`BẢNG TỔNG HỢP ĐIỂM HỌC KỲ ${sem} — LỚP ${cls.name || ''}`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [`Sĩ số: ${(typeof getValidClassStudentUids === 'function' ? getValidClassStudentUids(cls) : Object.keys(cls.students || {})).length} học sinh  |  Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}`],
      [],
      header
    ];

    const summary = computeClassSemesterSummary(cls, allGrades, scoreSubjects, sem);
    summary.perStudent.forEach((st, idx) => {
      const u = allUsers[st.uid] || {};
      const gStu = allGrades[st.uid] || {};
      const row = [
        idx + 1,
        typeof formatStudentDisplayName === 'function' ? formatStudentDisplayName(st.uid) : (u.fullName || u.email || 'Thành viên'),
        u.nickname || '',
        u.studentCode || '',
        u.classRole ? getClassRoleLabel(u.classRole) : 'Thành viên',
        ...st.subjValues
      ];
      if (opts.includePassFail) {
        pfSubjects.forEach(s => {
          const ck = gStu[s.id]?.[`ky${sem}`]?.cuoiKy;
          row.push(ck === 'D' ? 'Đạt' : ck === 'CD' ? 'Chưa đạt' : '');
        });
      }
      row.push(st.overall);
      if (opts.includeRank) row.push(getAcademicRankInfo(st.overall).label);
      rows.push(row);
    });

    const floatCols = Array.from({ length: scoreSubjects.length }, (_, i) => 5 + i);
    floatCols.push(tbColIdx);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    applyExcelSheetLayout(ws, rows, header.length, [0, 1, 2], {
      floatCols,
      dataStartRow: 5,
      autoFilterRow: 4,
      colCount: header.length
    });
    XLSX.utils.book_append_sheet(wb, ws, `HK${sem} - Chi Tiet`);
  }

  // Sheet Tổng Kết Cả Năm cho cả lớp
  if (opts.scope === 'all') {
    const header = ['STT', 'Họ và tên', 'Mã HS', ...scoreSubjects.map(s => s.name), 'TB HK1', 'TB HK2', 'TB Cả năm'];
    if (opts.includeRank) header.push('Xếp loại tham khảo');
    const rows = [
      [`TỔNG KẾT ĐIỂM CẢ NĂM — LỚP ${cls.name || ''}`],
      [`Lưu ý: ${SMAS_DISCLAIMER}`],
      [`Niên khóa: ${cls.year || ''}–${(cls.year || 0) + 1}  |  Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}`],
      [],
      header
    ];
    const s1 = computeClassSemesterSummary(cls, allGrades, scoreSubjects, 1);
    const s2 = computeClassSemesterSummary(cls, allGrades, scoreSubjects, 2);
    const sY = computeClassSemesterSummary(cls, allGrades, scoreSubjects, 'year');

    sY.perStudent.forEach((st, idx) => {
      const u = allUsers[st.uid] || {};
      const row = [
        idx + 1,
        typeof formatStudentDisplayName === 'function' ? formatStudentDisplayName(st.uid) : (u.fullName || u.email || 'Thành viên'),
        u.studentCode || '',
        ...st.subjValues,
        s1.perStudent[idx]?.overall ?? '',
        s2.perStudent[idx]?.overall ?? '',
        st.overall
      ];
      if (opts.includeRank) row.push(getAcademicRankInfo(st.overall).label);
      rows.push(row);
    });

    const floatCols = Array.from({ length: scoreSubjects.length + 3 }, (_, i) => 3 + i);
    const wsY = XLSX.utils.aoa_to_sheet(rows);
    applyExcelSheetLayout(wsY, rows, header.length, [0, 1, 2], {
      floatCols,
      dataStartRow: 5,
      autoFilterRow: 4,
      colCount: header.length
    });
    XLSX.utils.book_append_sheet(wb, wsY, 'Tong Ket Ca Nam');
  }

  XLSX.writeFile(wb, `${opts.fileName}.xlsx`);
  showToast(`Đã xuất Excel tổng hợp Lớp ${cls.name || ''}!`, 'success');
}

function executeClassWordExport(opts, allGrades) {
  const cls = allClasses[opts.classId] || {};
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  const scoreSubjects = subjects.filter(s => s.type === 'score');
  const pfSubjects = subjects.filter(s => s.type === 'pass_fail');
  const sems = opts.scope === 'all' ? [1, 2] : [Number(opts.scope)];

  let bodyHtml = `
    <table class="info-grid-table">
      <tr>
        <td><strong>Lớp học:</strong> ${escapeHtml(cls.name || '—')}</td>
        <td><strong>Niên khóa:</strong> ${cls.year || ''}–${(cls.year || 0) + 1}</td>
        <td><strong>Sĩ số:</strong> ${(typeof getValidClassStudentUids === 'function' ? getValidClassStudentUids(cls) : Object.keys(cls.students || {})).length} học sinh</td>
      </tr>
    </table>
  `;

  if (opts.includeStats) {
    const keys = opts.scope === 'all' ? [1, 2, 'year'] : [Number(opts.scope)];
    const statTrs = keys.map(k => {
      const s = computeClassSemesterSummary(cls, allGrades, scoreSubjects, k);
      const label = k === 'year' ? 'Cả năm' : `Học kỳ ${k}`;
      return `<tr>
        <td style="text-align:left;font-weight:bold">${label}</td>
        <td>${s.countValid}</td>
        <td style="font-weight:bold;color:#0D47A1">${s.classMean !== '' ? s.classMean : '—'}</td>
        <td>${s.maxAvg !== '' ? s.maxAvg : '—'}</td>
        <td>${s.minAvg !== '' ? s.minAvg : '—'}</td>
        <td style="color:#1B5E20;font-weight:bold">${s.counts.tot}</td>
        <td style="color:#0D47A1;font-weight:bold">${s.counts.kha}</td>
        <td style="color:#E65100;font-weight:bold">${s.counts.dat}</td>
        <td style="color:#B71C1C;font-weight:bold">${s.counts.chuaDat}</td>
      </tr>`;
    }).join('');
    bodyHtml += `
      <h3 class="sec-title">I. THỐNG KÊ CHẤT LƯỢNG HỌC TẬP</h3>
      <table class="data-grid">
        <thead>
          <tr><th style="text-align:left">Giai đoạn</th><th>Có điểm</th><th>TB Lớp</th><th>Cao nhất</th><th>Thấp nhất</th><th>Tốt</th><th>Khá</th><th>Đạt</th><th>Chưa đạt</th></tr>
        </thead>
        <tbody>${statTrs}</tbody>
      </table>
    `;
  }

  sems.forEach((sem, idxSem) => {
    const sum = computeClassSemesterSummary(cls, allGrades, scoreSubjects, sem);
    const trs = sum.perStudent.map((st, idx) => {
      const u = allUsers[st.uid] || {};
      const gStu = allGrades[st.uid] || {};
      const rk = getAcademicRankInfo(st.overall);
      return `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:left;font-weight:bold;white-space:nowrap">${escapeHtml(typeof formatStudentDisplayName === 'function' ? formatStudentDisplayName(st.uid) : (u.fullName || u.email || 'Thành viên'))}</td>
        <td>${escapeHtml(u.studentCode || '—')}</td>
        ${st.subjValues.map(v => `<td>${typeof v === 'number' ? v.toFixed(1) : '—'}</td>`).join('')}
        ${opts.includePassFail ? pfSubjects.map(s => {
          const ck = gStu[s.id]?.[`ky${sem}`]?.cuoiKy;
          return `<td>${ck === 'D' ? 'Đ' : ck === 'CD' ? 'CĐ' : '—'}</td>`;
        }).join('') : ''}
        <td style="font-weight:bold;color:${rk.color};background-color:${rk.bg}">${typeof st.overall === 'number' ? st.overall.toFixed(1) : '—'}</td>
        ${opts.includeRank ? `<td style="color:${rk.color};font-weight:bold">${escapeHtml(rk.label)}</td>` : ''}
      </tr>`;
    }).join('');

    bodyHtml += `
      <h3 class="sec-title">${opts.includeStats ? (idxSem === 0 ? 'II' : 'III') : (idxSem === 0 ? 'I' : 'II')}. BẢNG ĐIỂM HỌC KỲ ${sem}</h3>
      <table class="data-grid">
        <thead>
          <tr>
            <th style="width:30px">STT</th><th style="text-align:left">Họ và tên</th><th>Mã HS</th>
            ${scoreSubjects.map(s => `<th>${escapeHtml(s.name)}</th>`).join('')}
            ${opts.includePassFail ? pfSubjects.map(s => `<th>${escapeHtml(s.name)}</th>`).join('') : ''}
            <th>TB HK${sem}</th>
            ${opts.includeRank ? '<th>Xếp loại</th>' : ''}
          </tr>
        </thead>
        <tbody>${trs}</tbody>
      </table>
    `;
  });

  const docHtml = buildWordDocumentHtml({
    title: `BẢNG TỔNG HỢP KẾT QUẢ HỌC TẬP LỚP ${cls.name || ''}`,
    subtitle: `Niên khóa ${cls.year || ''}–${(cls.year || 0) + 1}`,
    landscape: opts.landscape,
    showSignature: opts.includeSignature,
    teacherName: currentUser?.fullName || '',
    bodyHtml
  });

  downloadWordBlob(docHtml, `${opts.fileName}.doc`);
  showToast(`Đã xuất Word tổng hợp Lớp ${cls.name || ''}!`, 'success');
}

async function initDefaultSubjects() {
  try {
    const res = await apiCall('/api/admin/init-subjects', 'POST');
    if (res.success) {
      showToast('Khởi tạo môn học thành công!', 'success');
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
      showToast('Đã cập nhật biệt danh!', 'success');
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
  const subjects = sortSubjectsAZ(Object.values(allSubjects));
  const cols = ['TX1', 'TX2', 'TX3', 'TX4', 'DP1', 'DP2', 'Điểm +', 'Giữa kỳ', 'Cuối kỳ', 'Khác'];

  openModal(`
    <div class="modal-title" style="color:var(--danger)"><i class="fas fa-flag"></i> Báo Cáo Thành Viên Nhập Sai Điểm</div>
    <p style="font-size:13px;color:var(--text-secondary);margin-bottom:14px">
      Thông báo sẽ được gửi ngay tới <strong>Lớp trưởng, Giáo viên, Modder và Admin</strong> để kiểm tra và xử lý.
    </p>
    <div style="background:#FFF5F5;border:1px solid #FFCDD2;padding:10px 12px;border-radius:8px;margin-bottom:14px;font-size:13px">
      <div>${rmIcon('student', 13)} Học sinh: <strong>${escapeHtml(targetUser.fullName || targetUser.email || targetUid)}</strong> ${targetUser.studentCode ? `(${escapeHtml(targetUser.studentCode)})` : ''}</div>
      <div>${rmIcon('school', 13)} Lớp: <strong>${escapeHtml(cls.name || '')}</strong></div>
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
          <option value="1" ${Number(preSem) === 1 ? 'selected' : ''}>Học kỳ 1</option>
          <option value="2" ${Number(preSem) === 2 ? 'selected' : ''}>Học kỳ 2</option>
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
      showToast('Đã gửi báo cáo sai điểm lên Lớp trưởng trở lên!', 'success', 4500);
      if (typeof loadGradeReports === 'function') loadGradeReports();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối máy chủ!', 'error');
  }
}

function cleanupGradesModule(clearDom = true) {
  if (gradesListener) {
    try { gradesListener(); } catch {}
    gradesListener = null;
  }
  if (typeof gradesRealtimeSyncTimer !== 'undefined' && gradesRealtimeSyncTimer) {
    clearTimeout(gradesRealtimeSyncTimer);
    gradesRealtimeSyncTimer = null;
  }
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  currentGradesData = {};
  if (clearDom) {
    const el = document.getElementById('grades-content');
    if (el) {
      el.innerHTML = `<div class="empty-state">${typeof rmIconBadge === 'function' ? rmIconBadge('grades', 'blue', 26) : ''}<p>Chọn lớp và học sinh để xem điểm</p></div>`;
    }
  }
}
