const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { getWeekInfo } = require('../utils/weekHelper');
const { createRateLimiter, isValidKey, validateParams } = require('../middleware/security');

const reportLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Bạn gửi báo cáo điểm quá nhanh, vui lòng đợi 1 phút!'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

function isStaff(user) {
  return user && (user.role === 'admin' || user.role === 'modder' || user.role === 'teacher');
}

function isLopTruongRole(classRole) {
  const val = (classRole || '').toString().trim();
  return val === 'lop_truong' || val.toLowerCase().includes('lớp trưởng');
}

function isToTruongRole(classRole) {
  const val = (classRole || '').toString().trim();
  return val === 'to_truong' || val.toLowerCase().includes('tổ trưởng');
}

async function isUserInClass(db, uid, classId, userObj = null) {
  if (!uid || !classId) return false;
  if (userObj && userObj.classId === classId) return true;
  const stuSnap = await db.ref(`classes/${classId}/students/${uid}`).once('value');
  return stuSnap.exists();
}

async function isClassLeaderOrAbove(db, sessionUser, classId) {
  if (!sessionUser) return { ok: false };
  if (isStaff(sessionUser)) {
    return {
      ok: true,
      roleLabel: sessionUser.role === 'admin' ? 'Admin' : sessionUser.role === 'modder' ? 'Modder' : 'Giáo viên',
      isStaff: true
    };
  }
  const uSnap = await db.ref(`users/${sessionUser.uid}`).once('value');
  const uData = uSnap.val() || {};
  if (isLopTruongRole(uData.classRole)) {
    const inClass = await isUserInClass(db, sessionUser.uid, classId, uData);
    if (inClass) {
      return { ok: true, roleLabel: 'Lớp trưởng', isStaff: false, userData: uData };
    }
  }
  return { ok: false };
}

async function isGroupLeaderForTarget(db, reporterUid, classId, targetUid) {
  const uSnap = await db.ref(`users/${reporterUid}`).once('value');
  const uData = uSnap.val() || {};
  if (!isToTruongRole(uData.classRole)) return null;
  const groupsSnap = await db.ref(`classes/${classId}/groups`).once('value');
  const groups = groupsSnap.val() || {};
  for (const grp of Object.values(groups)) {
    const members = grp.members || {};
    if (members[reporterUid] && members[targetUid]) {
      return { groupId: grp.id || '', groupName: grp.name || 'Tổ', reporterData: uData };
    }
  }
  return null;
}

async function canViewStudentGrades(db, sessionUser, classId, targetUid) {
  if (!sessionUser) return false;
  if (isStaff(sessionUser)) return true;
  if (sessionUser.uid === targetUid) return true;

  const userSnap = await db.ref(`users/${sessionUser.uid}`).once('value');
  const uData = userSnap.val() || {};
  const classRole = (uData.classRole || '').toString().trim();
  const lowerRole = classRole.toLowerCase();

  // Lớp trưởng (hoặc lớp phó học tập) xem được điểm cả lớp mình quản lý
  if (classRole === 'lop_truong' || lowerRole.includes('lớp trưởng')) {
    const stuSnap = await db.ref(`classes/${classId}/students/${targetUid}`).once('value');
    return stuSnap.exists();
  }

  // Tổ trưởng xem được điểm các thành viên trong tổ của mình
  if (classRole === 'to_truong' || lowerRole.includes('tổ trưởng')) {
    const groupsSnap = await db.ref(`classes/${classId}/groups`).once('value');
    const groups = groupsSnap.val() || {};
    for (const grp of Object.values(groups)) {
      const members = grp.members || {};
      if (members[sessionUser.uid] && members[targetUid]) {
        return true;
      }
    }
  }

  return false;
}

// Xếp hạng điểm theo tuần (Bayesian Weighted Score: tránh 1 con 10 thắng 24 con TB 9.3)
const RANKING_PRIOR_WEIGHT = 5;
const RANKING_PRIOR_MEAN = 7.0;

router.get('/ranking/weekly', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const weekInfo = getWeekInfo();
    const targetClassId = req.query.classId || '';
    const [logsSnap, usersSnap] = await Promise.all([
      db.ref('weeklyGradeLogs').once('value'),
      db.ref('users').once('value')
    ]);
    const allLogs = logsSnap.val() || {};
    const usersMap = usersSnap.val() || {};
    const hasUsers = Object.keys(usersMap).length > 0;

    const classIds = targetClassId ? [targetClassId] : Object.keys(allLogs);
    const rankings = [];

    for (const cid of classIds) {
      const weekData = (allLogs[cid] || {})[weekInfo.weekKey] || {};
      for (const [uid, cells] of Object.entries(weekData)) {
        if (hasUsers && !usersMap[uid]) continue;
        const entries = Object.values(cells || {}).filter(
          e => e && typeof e.value === 'number' && !isNaN(e.value)
        );
        if (entries.length === 0) continue;
        const sum = entries.reduce((acc, e) => acc + Number(e.value), 0);
        const avgScore = Math.round((sum / entries.length) * 100) / 100;
        const fairScore = Math.round(((sum + RANKING_PRIOR_WEIGHT * RANKING_PRIOR_MEAN) / (entries.length + RANKING_PRIOR_WEIGHT)) * 100) / 100;
        const uInfo = usersMap[uid] || {};
        rankings.push({
          uid,
          studentName: (uInfo.fullName || uInfo.nickname || uInfo.email || '').trim(),
          classId: cid,
          count: entries.length,
          avgScore,
          fairScore,
          totalPoints: Math.round(sum * 10) / 10
        });
      }
    }

    rankings.sort((a, b) => {
      if (b.fairScore !== a.fairScore) return b.fairScore - a.fairScore;
      if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
      if (b.count !== a.count) return b.count - a.count;
      return String(a.studentName || '').localeCompare(String(b.studentName || ''), 'vi', { sensitivity: 'base' });
    });

    res.json({
      success: true,
      weekInfo,
      formula: { priorWeight: RANKING_PRIOR_WEIGHT, priorMean: RANKING_PRIOR_MEAN },
      rankings
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ===== BÁO CÁO SAI ĐIỂM (TỔ TRƯỞNG -> LỚP TRƯỞNG TRỞ LÊN — New function 1.1.5) =====

// Lấy danh sách báo cáo sai điểm (Lớp trưởng+ nhận thông báo lớp/trường; Tổ trưởng xem lại báo cáo đã gửi)
router.get('/reports/list', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const sessionUser = req.session.user;
    const staff = isStaff(sessionUser);

    const uSnap = await db.ref(`users/${sessionUser.uid}`).once('value');
    const uData = uSnap.val() || {};
    const lopTruong = !staff && isLopTruongRole(uData.classRole);
    const toTruong = isToTruongRole(uData.classRole);

    if (!staff && !lopTruong && !toTruong) {
      return res.json({
        success: true,
        reports: [],
        pendingCount: 0,
        canReceiveAlerts: false,
        canSubmitReports: false
      });
    }

    const queryClassId = typeof req.query.classId === 'string' && isValidKey(req.query.classId) ? req.query.classId : '';
    const managedClassIds = new Set();
    if (lopTruong) {
      if (uData.classId) managedClassIds.add(uData.classId);
      const clsSnap = await db.ref('classes').once('value');
      const allCls = clsSnap.val() || {};
      for (const [cid, clsObj] of Object.entries(allCls)) {
        if (clsObj?.students?.[sessionUser.uid]) {
          managedClassIds.add(cid);
        }
      }
    }

    const reportsSnap = queryClassId
      ? await db.ref(`gradeReports/${queryClassId}`).once('value')
      : await db.ref('gradeReports').once('value');
    const raw = reportsSnap.val() || {};

    const list = [];
    if (queryClassId) {
      for (const r of Object.values(raw)) {
        if (!r || !r.id) continue;
        if (staff || (lopTruong && managedClassIds.has(queryClassId)) || r.reporterUid === sessionUser.uid) {
          list.push(r);
        }
      }
    } else {
      for (const [cid, classBucket] of Object.entries(raw)) {
        if (!classBucket || typeof classBucket !== 'object') continue;
        for (const r of Object.values(classBucket)) {
          if (!r || !r.id) continue;
          if (staff || (lopTruong && managedClassIds.has(cid)) || r.reporterUid === sessionUser.uid) {
            list.push(r);
          }
        }
      }
    }

    list.sort((a, b) => {
      const aPend = a.status === 'pending' ? 0 : 1;
      const bPend = b.status === 'pending' ? 0 : 1;
      if (aPend !== bPend) return aPend - bPend;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    const canReceiveAlerts = staff || lopTruong;
    const pendingCount = canReceiveAlerts ? list.filter(r => r.status === 'pending').length : 0;

    res.json({
      success: true,
      reports: list.slice(0, 60),
      pendingCount,
      canReceiveAlerts,
      canSubmitReports: staff || lopTruong || toTruong
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tổ trưởng (hoặc Lớp trưởng+) gửi báo cáo tổ viên nhập sai điểm -> gửi lên Lớp trưởng trở lên
router.post('/report-mismatch', requireAuth, reportLimiter, async (req, res) => {
  const { classId, targetUid, subjectId, semester, columnLabel, enteredValue, expectedValue, note } = req.body || {};

  if (!isValidKey(classId) || !isValidKey(targetUid)) {
    return res.status(400).json({ success: false, message: 'Thiếu hoặc sai mã lớp / học sinh!' });
  }

  const cleanColumn = typeof columnLabel === 'string' ? columnLabel.trim().slice(0, 60) : '';
  const cleanNote = typeof note === 'string' ? note.trim().slice(0, 600) : '';
  const cleanEntered = enteredValue !== undefined && enteredValue !== null ? String(enteredValue).trim().slice(0, 30) : '';
  const cleanExpected = expectedValue !== undefined && expectedValue !== null ? String(expectedValue).trim().slice(0, 30) : '';

  if (!cleanNote && !cleanColumn) {
    return res.status(400).json({ success: false, message: 'Vui lòng mô tả cột điểm hoặc nội dung sai lệch!' });
  }

  try {
    const db = getDB();
    const sessionUser = req.session.user;

    const [leaderInfo, groupInfo] = await Promise.all([
      isClassLeaderOrAbove(db, sessionUser, classId),
      isGroupLeaderForTarget(db, sessionUser.uid, classId, targetUid)
    ]);

    if (!leaderInfo.ok && !groupInfo) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Tổ trưởng (trong tổ của bạn) hoặc Lớp trưởng trở lên mới có quyền gửi báo cáo kiểm tra điểm!'
      });
    }

    const [clsSnap, targetSnap, reporterSnap] = await Promise.all([
      db.ref(`classes/${classId}`).once('value'),
      db.ref(`users/${targetUid}`).once('value'),
      db.ref(`users/${sessionUser.uid}`).once('value')
    ]);

    if (!clsSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lớp học!' });
    }
    const clsData = clsSnap.val() || {};
    if (!clsData.students?.[targetUid] && !groupInfo) {
      return res.status(404).json({ success: false, message: 'Học sinh không thuộc lớp học này!' });
    }

    const targetData = targetSnap.val() || {};
    const reporterData = reporterSnap.val() || {};

    let cleanSubjectId = '';
    let subName = 'Chung / Chưa chọn môn';
    if (typeof subjectId === 'string' && isValidKey(subjectId)) {
      const subSnap = await db.ref(`subjects/${subjectId}/name`).once('value');
      if (subSnap.exists()) {
        cleanSubjectId = subjectId;
        subName = subSnap.val();
      }
    }

    const ref = db.ref(`gradeReports/${classId}`).push();
    const report = {
      id: ref.key,
      classId,
      className: clsData.name || '',
      groupName: groupInfo?.groupName || '',
      targetUid,
      targetName: targetData.fullName || targetData.email || targetUid,
      targetCode: targetData.studentCode || '',
      subjectId: cleanSubjectId,
      subjectName: subName,
      semester: Number(semester) === 2 ? 2 : 1,
      columnLabel: cleanColumn,
      enteredValue: cleanEntered,
      expectedValue: cleanExpected,
      note: cleanNote,
      reporterUid: sessionUser.uid,
      reporterName: reporterData.fullName || sessionUser.fullName || sessionUser.email,
      reporterRole: reporterData.role || sessionUser.role,
      reporterClassRole: reporterData.classRole || '',
      status: 'pending',
      createdAt: Date.now()
    };

    await ref.set(report);
    await db.ref(`gradeReportPing/${classId}`).set({ updatedAt: Date.now() });

    res.json({ success: true, report });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lớp trưởng trở lên đánh dấu đã xử lý / xác nhận báo cáo
router.put('/reports/:classId/:reportId/resolve', requireAuth, validateParams('classId', 'reportId'), async (req, res) => {
  const { classId, reportId } = req.params;
  const status = ['resolved', 'dismissed', 'pending'].includes(req.body?.status) ? req.body.status : 'resolved';
  const resolvedNote = typeof req.body?.resolvedNote === 'string' ? req.body.resolvedNote.trim().slice(0, 300) : '';

  try {
    const db = getDB();
    const leader = await isClassLeaderOrAbove(db, req.session.user, classId);
    if (!leader.ok) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Lớp trưởng trở lên (Lớp trưởng, Giáo viên, Modder, Admin) mới có quyền xử lý báo cáo!'
      });
    }

    const reportRef = db.ref(`gradeReports/${classId}/${reportId}`);
    const snap = await reportRef.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy báo cáo!' });
    }

    const uSnap = await db.ref(`users/${req.session.user.uid}/fullName`).once('value');
    const resolverName = uSnap.val() || req.session.user.fullName || req.session.user.email;

    await reportRef.update({
      status,
      resolvedBy: req.session.user.uid,
      resolvedByName: resolverName,
      resolvedByRole: leader.roleLabel,
      resolvedNote,
      resolvedAt: Date.now()
    });
    await db.ref(`gradeReportPing/${classId}`).set({ updatedAt: Date.now() });

    res.json({ success: true, status });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa báo cáo sai điểm (Lớp trưởng+ của lớp hoặc chính người gửi)
router.delete('/reports/:classId/:reportId', requireAuth, validateParams('classId', 'reportId'), async (req, res) => {
  const { classId, reportId } = req.params;
  try {
    const db = getDB();
    const reportRef = db.ref(`gradeReports/${classId}/${reportId}`);
    const snap = await reportRef.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy báo cáo!' });
    }
    const report = snap.val();
    const leader = await isClassLeaderOrAbove(db, req.session.user, classId);
    if (!leader.ok && report.reporterUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa báo cáo này!' });
    }

    await reportRef.remove();
    await db.ref(`gradeReportPing/${classId}`).set({ updatedAt: Date.now() });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy điểm của 1 học sinh trong 1 lớp (Admin/GV xem tất cả; Lớp trưởng xem cả lớp; Tổ trưởng xem tổ mình; HS xem của mình)
router.get('/:classId/:uid', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const allowed = await canViewStudentGrades(db, req.session.user, req.params.classId, req.params.uid);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xem điểm cá nhân của học sinh này!' });
    }
    const snap = await db.ref(`grades/${req.params.classId}/${req.params.uid}`).once('value');
    res.json({ success: true, grades: snap.val() || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy điểm tất cả học sinh trong lớp (chỉ Admin/Giáo viên)
router.get('/:classId', requireAuth, async (req, res) => {
  if (!isStaff(req.session.user)) {
    return res.status(403).json({ success: false, message: 'Chỉ Admin/Giáo viên mới xem được bảng điểm toàn lớp!' });
  }
  try {
    const db = getDB();
    const snap = await db.ref(`grades/${req.params.classId}`).once('value');
    res.json({ success: true, grades: snap.val() || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật điểm (Admin/Giáo viên sửa mọi lúc; Học sinh chỉ được nhập khi ô còn trống)
router.put('/:classId/:uid', requireAuth, async (req, res) => {
  const { subjectId, semester, columnType, columnIndex, value } = req.body;
  // columnType: 'thuongXuyen' | 'duPhong' | 'diemCong' | 'giuaKy' | 'cuoiKy'
  const user = req.session.user;
  const staff = isStaff(user);

  if (!staff && user.uid !== req.params.uid) {
    return res.status(403).json({ success: false, message: 'Bạn chỉ có thể nhập điểm của chính mình!' });
  }

  try {
    const db = getDB();
    let path = `grades/${req.params.classId}/${req.params.uid}/${subjectId}/ky${semester}/${columnType}`;
    if (columnType === 'thuongXuyen' || columnType === 'duPhong') {
      path += `/${columnIndex}`;
    }

    // Nếu là học sinh: kiểm tra setting cho phép nhập điểm & kiểm tra ô đã có điểm chưa
    if (!staff) {
      const allowSnap = await db.ref('settings/allowStudentGradeInput').once('value');
      if (allowSnap.val() === false) {
        return res.status(403).json({
          success: false,
          message: 'Admin đã tạm khóa chức năng tự nhập điểm của học sinh!'
        });
      }
      const existingSnap = await db.ref(path).once('value');
      const existingVal = existingSnap.val();
      if (existingVal !== null && existingVal !== undefined && existingVal !== '') {
        return res.status(403).json({
          success: false,
          message: 'Điểm đã được lưu! Chỉ Admin mới có quyền chỉnh sửa.'
        });
      }
      if (value === null || value === undefined || value === '') {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập điểm hợp lệ!' });
      }
    }

    await db.ref(path).set(value);

    // Ghi log con điểm theo tuần (chỉ ghi điểm số hợp lệ, bỏ qua điểm cộng/chuỗi Đạt-Chưa đạt)
    const weekInfo = getWeekInfo();
    const cellKey = `${subjectId}_k${semester}_${columnType}_${columnIndex ?? 0}`;
    const logPath = `weeklyGradeLogs/${req.params.classId}/${weekInfo.weekKey}/${req.params.uid}/${cellKey}`;
    if (columnType !== 'diemCong' && typeof value === 'number' && !isNaN(value)) {
      await db.ref(logPath).set({
        value,
        subjectId,
        semester: Number(semester),
        columnType,
        timestamp: Date.now()
      });
    } else if (value === null || value === undefined || value === '') {
      await db.ref(logPath).remove();
    }

    // Tính lại điểm trung bình
    const avg = await recalcAverage(db, req.params.classId, req.params.uid, subjectId, semester);

    res.json({ success: true, trungBinh: avg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật điểm hàng loạt cho 1 học sinh (Admin/Giáo viên hoặc học sinh lưu các ô trống của mình)
router.put('/:classId/:uid/bulk', requireAuth, async (req, res) => {
  const { updates } = req.body; // Array of { subjectId, semester, columnType, columnIndex, value }
  const user = req.session.user;
  const staff = isStaff(user);

  if (!staff && user.uid !== req.params.uid) {
    return res.status(403).json({ success: false, message: 'Không có quyền!' });
  }

  try {
    const db = getDB();
    if (!staff) {
      const allowSnap = await db.ref('settings/allowStudentGradeInput').once('value');
      if (allowSnap.val() === false) {
        return res.status(403).json({
          success: false,
          message: 'Admin đã tạm khóa chức năng tự nhập điểm của học sinh!'
        });
      }
    }
    const dbUpdates = {};
    const touchedSubjects = new Set();

    for (const update of updates) {
      const { subjectId, semester, columnType, columnIndex, value } = update;
      let path = `grades/${req.params.classId}/${req.params.uid}/${subjectId}/ky${semester}/${columnType}`;
      if (columnType === 'thuongXuyen' || columnType === 'duPhong') {
        path += `/${columnIndex}`;
      }

      if (!staff) {
        const existingSnap = await db.ref(path).once('value');
        const existingVal = existingSnap.val();
        if (existingVal !== null && existingVal !== undefined && existingVal !== '') {
          continue; // Bỏ qua ô đã có điểm đối với học sinh
        }
        if (value === null || value === undefined || value === '') continue;
      }

      dbUpdates[path] = value;
      touchedSubjects.add(`${subjectId}::${semester}`);
    }

    if (Object.keys(dbUpdates).length > 0) {
      await db.ref('/').update(dbUpdates);

      const weekInfo = getWeekInfo();
      const logUpdates = {};
      for (const update of updates) {
        const { subjectId, semester, columnType, columnIndex, value } = update;
        const cellKey = `${subjectId}_k${semester}_${columnType}_${columnIndex ?? 0}`;
        const logPath = `weeklyGradeLogs/${req.params.classId}/${weekInfo.weekKey}/${req.params.uid}/${cellKey}`;
        if (columnType !== 'diemCong' && typeof value === 'number' && !isNaN(value)) {
          logUpdates[logPath] = {
            value,
            subjectId,
            semester: Number(semester),
            columnType,
            timestamp: Date.now()
          };
        }
      }
      if (Object.keys(logUpdates).length > 0) {
        await db.ref('/').update(logUpdates);
      }

      for (const key of touchedSubjects) {
        const [subjectId, semester] = key.split('::');
        await recalcAverage(db, req.params.classId, req.params.uid, subjectId, Number(semester));
      }
    }

    res.json({ success: true, savedCount: Object.keys(dbUpdates).length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

async function recalcAverage(db, classId, uid, subjectId, semester) {
  try {
    const subjectSnap = await db.ref(`subjects/${subjectId}`).once('value');
    const subject = subjectSnap.val();
    if (!subject || subject.type === 'pass_fail') return;

    const semKey = `ky${semester}`;
    const gradeSnap = await db.ref(`grades/${classId}/${uid}/${subjectId}/${semKey}`).once('value');
    const gradeData = gradeSnap.val() || {};

    const thuongXuyen = gradeData.thuongXuyen || {};
    const duPhong = gradeData.duPhong || {};
    const giuaKy = gradeData.giuaKy;
    const cuoiKy = gradeData.cuoiKy;
    const diemCong = gradeData.diemCong;

    const txValues = Object.values(thuongXuyen).filter(v => v !== null && v !== undefined && v !== '');
    const dpValues = Object.values(duPhong).filter(v => v !== null && v !== undefined && v !== '');

    const hasGk = giuaKy !== undefined && giuaKy !== null && giuaKy !== '';
    const hasCk = cuoiKy !== undefined && cuoiKy !== null && cuoiKy !== '';

    if (txValues.length === 0 && dpValues.length === 0 && !hasGk && !hasCk) {
      await db.ref(`grades/${classId}/${uid}/${subjectId}/${semKey}/trungBinh`).remove();
      return;
    }

    // Trọng số: thường xuyên & dự phòng hệ số 1, giữa kỳ hệ số 2, cuối kỳ hệ số 3
    let total = 0, weight = 0;
    txValues.forEach(v => { total += Number(v); weight += 1; });
    dpValues.forEach(v => { total += Number(v); weight += 1; });
    if (hasGk) { total += Number(giuaKy) * 2; weight += 2; }
    if (hasCk) { total += Number(cuoiKy) * 3; weight += 3; }

    let avg = weight > 0 ? total / weight : null;
    if (avg !== null) {
      if (diemCong !== undefined && diemCong !== null && diemCong !== '') {
        avg = Math.min(10, avg + Number(diemCong));
      }
      avg = Math.round(avg * 10) / 10;
    }

    await db.ref(`grades/${classId}/${uid}/${subjectId}/${semKey}/trungBinh`).set(avg);

    // Tính điểm cả năm
    const ky1Snap = await db.ref(`grades/${classId}/${uid}/${subjectId}/ky1/trungBinh`).once('value');
    const ky2Snap = await db.ref(`grades/${classId}/${uid}/${subjectId}/ky2/trungBinh`).once('value');
    const tb1 = ky1Snap.val();
    const tb2 = ky2Snap.val();
    if (tb1 !== null && tb2 !== null) {
      const tbCaNam = Math.round(((Number(tb1) + Number(tb2) * 2) / 3) * 10) / 10;
      await db.ref(`grades/${classId}/${uid}/${subjectId}/trungBinhCaNam`).set(tbCaNam);
    } else {
      await db.ref(`grades/${classId}/${uid}/${subjectId}/trungBinhCaNam`).remove();
    }
    return avg;
  } catch (err) {
    console.error('Lỗi tính trung bình:', err);
    return null;
  }
}

module.exports = router;
