// conduct.js — Quản lý điểm trật tự (100đ gốc/tuần T6->T5, tổng hợp T5, TB 4 tuần tháng)

let currentConductClassId = null;
let currentConductWeekKey = '';
let conductListener = null;
let lastConductData = null;
let conductSearchQuery = '';
let conductFilterStatus = 'all';

function applyConductFilters() {
  conductSearchQuery = (document.getElementById('conduct-search')?.value || '').trim().toLowerCase();
  conductFilterStatus = document.getElementById('conduct-rank-filter')?.value || 'all';
  document.querySelectorAll('#conduct-content tr[data-conduct-row]').forEach(tr => {
    const hay = (tr.dataset.hay || '').toLowerCase();
    const score = Number(tr.dataset.score || 100);
    const matchText = !conductSearchQuery || hay.includes(conductSearchQuery);
    const matchRank = conductFilterStatus === 'all'
      || (conductFilterStatus === 'good' && score >= 90)
      || (conductFilterStatus === 'warn' && score < 90);
    tr.style.display = (matchText && matchRank) ? '' : 'none';
  });
}

function initConductPage() {
  const sel = document.getElementById('conduct-class-select');
  const sortedClasses = sortClassesAZ(Object.values(allClasses));
  sel.innerHTML = '<option value="">-- Chọn lớp --</option>' +
    sortedClasses.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  // Nếu user thuộc 1 lớp cụ thể thì tự chọn lớp đó
  const defaultClass = currentUser?.classId || sortedClasses[0]?.id || '';
  if (defaultClass && allClasses[defaultClass]) {
    sel.value = defaultClass;
    loadConductForClass();
  }
}

async function loadConductForClass() {
  const classId = document.getElementById('conduct-class-select').value;
  if (!classId) return;
  currentConductClassId = classId;

  const weekSel = document.getElementById('conduct-week-select');
  const selectedWeek = weekSel.value || '';

  try {
    const query = selectedWeek ? `?weekKey=${encodeURIComponent(selectedWeek)}` : '';
    const res = await apiCall(`/api/conduct/${classId}${query}`);
    if (!res.success) {
      showToast('Lỗi: ' + res.message, 'error');
      return;
    }

    lastConductData = res;
    currentConductWeekKey = res.targetWeekKey;

    // Cập nhật dropdown 4 tuần gần nhất
    weekSel.innerHTML = res.recentWeeks.map((w, idx) =>
      `<option value="${w.weekKey}" ${w.weekKey === res.targetWeekKey ? 'selected' : ''}>
        ${idx === 0 ? 'Tuần này: ' : ''}${w.label}
      </option>`
    ).join('');

    renderConductBoard(res);

    // Lắng nghe real-time thay đổi điểm trật tự của lớp
    if (conductListener) { conductListener(); conductListener = null; }
    if (firebaseDb) {
      const ref = firebaseDb.ref(`conduct/${classId}`);
      const handler = () => {
        // Khi có cập nhật từ người khác -> reload nhẹ
        refreshConductSilently();
      };
      ref.on('child_changed', handler);
      ref.on('child_added', handler);
      conductListener = () => {
        ref.off('child_changed', handler);
        ref.off('child_added', handler);
      };
    }
  } catch (err) {
    showToast('Lỗi tải dữ liệu trật tự!', 'error');
  }
}

async function refreshConductSilently() {
  if (!currentConductClassId) return;
  const query = currentConductWeekKey ? `?weekKey=${encodeURIComponent(currentConductWeekKey)}` : '';
  const res = await apiCall(`/api/conduct/${currentConductClassId}${query}`);
  if (res.success) {
    lastConductData = res;
    renderConductBoard(res);
  }
}

function renderConductBoard(data) {
  const { currentWeek, targetWeekKey, canManage, summaries } = data;
  const cls = allClasses[currentConductClassId] || {};
  const studentUids = typeof getValidClassStudentUids === 'function'
    ? getValidClassStudentUids(cls)
    : Object.keys(cls.students || {});

  let html = `
    <div class="admin-section" style="margin-bottom:20px">
      <div class="admin-section-header" style="margin-bottom:10px">
        <div class="admin-section-title">
          <i class="fas fa-clipboard-check"></i> Sổ Theo Dõi Trật Tự — Lớp ${cls.name || ''}
        </div>
        <span class="badge badge-primary">${rmIcon('semester', 14)} Chu kỳ: Thứ 6 → Thứ 5 (Tổng hợp Thứ 5)</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px">
        <span class="badge badge-primary">${rmIcon('conduct', 14)} Điểm gốc: 100đ/tuần</span>
        <span class="badge badge-success">≥ 90đ: Tốt</span>
        <span class="badge badge-primary">70–89đ: Khá</span>
        <span class="badge badge-warning">50–69đ: TB</span>
        <span class="badge badge-warning" style="background:#FFF3E0;color:#E65100">30–49đ: Yếu</span>
        <span class="badge badge-danger">&lt; 30đ: Kém</span>
        <span class="badge" style="background:#EDE7F6;color:#4A148C">${rmIcon('grades', 14)} Xếp loại tháng = TB 4 tuần</span>
      </div>
      ${canManage
        ? `<p style="margin-top:10px;font-size:13px;color:var(--success);font-weight:600"><i class="fas fa-check-circle"></i> Bạn có quyền chấm điểm trật tự (Admin / Giáo viên / Ban cán sự).</p>`
        : `<p style="margin-top:10px;font-size:13px;color:var(--text-secondary)"><i class="fas fa-eye"></i> Chế độ xem. Chỉ Admin, Giáo viên, Tổ trưởng, Lớp trưởng, Lớp phó mới có quyền cộng/trừ điểm.</p>`}
    </div>
  `;

  if (studentUids.length === 0) {
    html += `<div class="empty-state">${rmIconBadge('student', 'blue', 26)}<p>Lớp chưa có học sinh nào.</p></div>`;
    document.getElementById('conduct-content').innerHTML = html;
    return;
  }

  let totCount = 0;
  let warnCount = 0;
  let scoreSum = 0;
  studentUids.forEach(uid => {
    const sc = Number((summaries[uid] || { weekScore: 100 }).weekScore ?? 100);
    scoreSum += sc;
    if (sc >= 90) totCount++;
    else warnCount++;
  });
  const classAvg = (scoreSum / studentUids.length).toFixed(1);

  html += `
    <div class="admin-section" style="padding:12px">
      <div class="conduct-filter-bar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <span class="badge badge-primary">${rmIcon('student', 12)} Sĩ số: ${studentUids.length}</span>
          <span class="badge badge-success">${rmIcon('check', 12)} Tốt (≥90đ): ${totCount}</span>
          <span class="badge ${warnCount ? 'badge-warning' : 'badge-success'}">${rmIcon('warning', 12)} Cần nhắc (&lt;90đ): ${warnCount}</span>
          <span class="badge badge-primary">TB tuần lớp: ${classAvg}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="text" id="conduct-search" class="form-input" style="width:170px;padding:6px 10px" value="${escapeHtml(conductSearchQuery)}" placeholder="Tìm tên học sinh..." oninput="applyConductFilters()"/>
          <select id="conduct-rank-filter" class="form-select" onchange="applyConductFilters()">
            <option value="all" ${conductFilterStatus === 'all' ? 'selected' : ''}>Tất cả học sinh</option>
            <option value="warn" ${conductFilterStatus === 'warn' ? 'selected' : ''}>Cần nhắc nhở (&lt;90đ)</option>
            <option value="good" ${conductFilterStatus === 'good' ? 'selected' : ''}>Đạt Tốt (≥90đ)</option>
          </select>
        </div>
      </div>
      <div class="table-responsive">
      <table class="data-table">
        <thead>
          <tr>
            <th>Học sinh</th>
            <th style="text-align:center">Điểm tuần</th>
            <th style="text-align:center">Xếp loại tuần</th>
            <th style="text-align:center">TB Tháng (4 tuần)</th>
            <th style="text-align:center">Xếp loại tháng</th>
            ${canManage ? '<th>Chấm nhanh & Sổ theo dõi</th>' : ''}
            <th style="text-align:right">Chi tiết</th>
          </tr>
        </thead>
        <tbody>
  `;

  studentUids.forEach(uid => {
    const u = allUsers[uid] || {};
    const s = summaries[uid] || {
      weekScore: 100,
      weekRank: { label: 'Tốt', color: '#2E7D32', badge: 'badge-success' },
      monthAvg: 100,
      monthRank: { label: 'Tốt', color: '#2E7D32', badge: 'badge-success' },
      logs: []
    };
    const hay = escapeHtml(`${u.fullName || ''} ${u.nickname || ''} ${u.email || ''}`);

    html += `
      <tr data-conduct-row="1" data-hay="${hay}" data-score="${s.weekScore}">
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="width:32px;height:32px;border-radius:50%;background:#E3F2FD;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0">${renderAvatarHtml(u, 'student')}</span>
            <div>
              <strong>${escapeHtml(u.fullName || u.email || uid)}</strong>
              ${u.nickname ? `<span class="nickname-badge" style="margin-left:4px">${rmIcon('tag', 11)} ${escapeHtml(u.nickname)}</span>` : ''}
              ${u.classRole ? `<div>${getClassRoleBadge(u.classRole)}</div>` : ''}
            </div>
          </div>
        </td>
        <td style="text-align:center;font-size:17px;font-weight:800;color:${s.weekRank.color}">${s.weekScore}</td>
        <td style="text-align:center"><span class="badge ${s.weekRank.badge}">${s.weekRank.label}</span></td>
        <td style="text-align:center;font-weight:700;color:${s.monthRank.color}">${s.monthAvg}</td>
        <td style="text-align:center"><span class="badge ${s.monthRank.badge}">${s.monthRank.label}</span></td>
        ${canManage ? `
          <td>
            <div class="conduct-actions-bar">
              <button class="btn-conduct-minus" onclick="logQuickConduct('${uid}', -5, 'Nói chuyện', 'talk')"><i class="fas fa-comment-slash"></i> Nói chuyện -5</button>
              <button class="btn-conduct-minus" onclick="logQuickConduct('${uid}', -5, 'Ra khỏi chỗ', 'leave_seat')"><i class="fas fa-walking"></i> Ra khỏi chỗ -5</button>
              <button class="btn-conduct-plus" onclick="logQuickConduct('${uid}', 2, 'Phát biểu', 'speak_up')"><i class="fas fa-hand-paper"></i> Phát biểu +2</button>
              <button class="btn-secondary btn-sm" onclick="openCustomConductModal('${uid}')" title="Cộng/trừ điểm theo sổ theo dõi">${rmIcon('edit', 13)} Sổ theo dõi</button>
            </div>
          </td>
        ` : ''}
        <td style="text-align:right">
          <button class="btn-secondary btn-sm" onclick="openConductHistory('${uid}')">
            <i class="fas fa-history"></i> (${s.logs.length})
          </button>
        </td>
      </tr>
    `;
  });

  html += `</tbody></table></div></div>`;
  document.getElementById('conduct-content').innerHTML = html;
  applyConductFilters();
}

async function logQuickConduct(uid, delta, reason, category) {
  try {
    const res = await apiCall(`/api/conduct/${currentConductClassId}/log`, 'POST', {
      uid,
      delta,
      reason,
      category,
      weekKey: currentConductWeekKey
    });
    if (res.success) {
      const u = allUsers[uid] || {};
      showToast(`${delta > 0 ? '+' : ''}${delta}đ (${reason}) cho ${u.fullName || 'học sinh'}!`, delta > 0 ? 'success' : 'warning');
      await refreshConductSilently();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openCustomConductModal(uid) {
  const u = allUsers[uid] || {};
  openModal(`
    <div class="modal-title"><i class="fas fa-book-open"></i> Cộng / Trừ điểm theo Sổ theo dõi</div>
    <p style="margin-bottom:14px;color:var(--text-secondary)">Học sinh: <strong>${u.fullName || u.email}</strong></p>
    <div class="form-group">
      <label>Số điểm cộng hoặc trừ (VD: +5 hoặc -10)</label>
      <input type="number" id="custom-conduct-delta" class="form-input" placeholder="Nhập số dương để cộng, số âm để trừ..." value="2"/>
    </div>
    <div class="form-group">
      <label>Lý do / Ghi chú sổ theo dõi</label>
      <input type="text" id="custom-conduct-reason" class="form-input" placeholder="VD: Trực nhật tốt, Giữ trật tự, Quên phù hiệu..."/>
    </div>
    <div class="form-actions">
      <button class="btn-primary" onclick="submitCustomConduct('${uid}')"><i class="fas fa-save"></i> Ghi sổ</button>
      <button class="btn-secondary" onclick="closeModal()">Hủy</button>
    </div>
  `);
}

async function submitCustomConduct(uid) {
  const delta = Number(document.getElementById('custom-conduct-delta').value);
  const reason = document.getElementById('custom-conduct-reason').value.trim();

  if (isNaN(delta) || delta === 0) {
    showToast('Vui lòng nhập số điểm khác 0!', 'warning');
    return;
  }

  try {
    const res = await apiCall(`/api/conduct/${currentConductClassId}/log`, 'POST', {
      uid,
      delta,
      reason: reason || (delta > 0 ? 'Cộng điểm sổ theo dõi' : 'Trừ điểm sổ theo dõi'),
      category: 'custom',
      weekKey: currentConductWeekKey
    });
    if (res.success) {
      showToast('Đã ghi vào sổ theo dõi!', 'success');
      closeModal();
      await refreshConductSilently();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function openConductHistory(uid) {
  const u = allUsers[uid] || {};
  const summary = lastConductData?.summaries?.[uid];
  const logs = summary?.logs || [];

  openModal(`
    <div class="modal-title"><i class="fas fa-history"></i> Lịch sử trật tự tuần</div>
    <p style="margin-bottom:12px">
      <strong>${u.fullName || u.email}</strong> &nbsp;|&nbsp;
      Điểm tuần: <strong style="color:${summary?.weekRank?.color || '#1565C0'}">${summary?.weekScore ?? 100}đ (${summary?.weekRank?.label || 'Tốt'})</strong>
    </p>
    ${logs.length === 0 ? `<p class="text-muted">Chưa có lượt cộng/trừ nào trong tuần này (100đ gốc).</p>` : `
      <div class="table-responsive" style="max-height:320px;overflow-y:auto">
        <table class="data-table">
          <thead><tr><th>Điểm</th><th>Lý do</th><th>Người chấm</th><th></th></tr></thead>
          <tbody>
            ${logs.map(l => `
              <tr>
                <td><strong style="color:${l.delta > 0 ? 'var(--success)' : 'var(--danger)'}">${l.delta > 0 ? '+' : ''}${l.delta}</strong></td>
                <td>${l.reason}<br><small class="text-muted">${new Date(l.timestamp).toLocaleString('vi-VN')}</small></td>
                <td><small>${l.byName || '—'}</small></td>
                <td style="text-align:right">
                  ${(isStaff() || l.byUid === currentUser?.uid) ? `
                    <button class="btn-icon" title="Xóa" onclick="deleteConductLog('${uid}','${l.id}')">
                      <i class="fas fa-trash" style="color:var(--danger);font-size:12px"></i>
                    </button>
                  ` : ''}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `}
    <div class="form-actions">
      <button class="btn-secondary" onclick="closeModal()">Đóng</button>
    </div>
  `);
}

async function deleteConductLog(uid, logId) {
  const u = allUsers[uid] || {};
  const ok = await confirmDialog({
    title: 'Xóa mục chấm điểm trật tự',
    icon: 'fa-trash',
    tone: 'danger',
    targetLabel: u.fullName || u.email || uid,
    message: 'Điểm trật tự tuần sẽ được tính lại ngay sau khi xóa mục này.'
  });
  if (!ok) return;
  try {
    const res = await apiCall(`/api/conduct/${currentConductClassId}/log/${currentConductWeekKey}/${uid}/${logId}`, 'DELETE');
    if (res.success) {
      showToast('Đã xóa mục điểm trật tự!', 'success');
      closeModal();
      await refreshConductSilently();
    } else {
      showToast('Lỗi: ' + res.message, 'error');
    }
  } catch {
    showToast('Lỗi kết nối!', 'error');
  }
}

function cleanupConductModule(clearDom = true) {
  if (conductListener) {
    try { conductListener(); } catch {}
    conductListener = null;
  }
  lastConductData = null;
  if (clearDom) {
    const el = document.getElementById('conduct-content');
    if (el) {
      el.innerHTML = `<div class="empty-state">${typeof rmIconBadge === 'function' ? rmIconBadge('conduct', 'amber', 26) : ''}<p>Chọn lớp để xem điểm trật tự &amp; xếp loại tuần/tháng</p></div>`;
    }
  }
}
