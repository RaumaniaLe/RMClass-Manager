const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { getWeekInfo, getRecentWeeks, getConductRank } = require('../utils/weekHelper');

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

const ALLOWED_OFFICER_ROLES = new Set([
  'lop_truong',
  'lop_pho_hoc_tap',
  'lop_pho_ky_luat',
  'lop_pho_lao_dong',
  'to_truong',
  'bi_thu'
]);

async function canManageConduct(db, sessionUser) {
  if (!sessionUser) return false;
  if (sessionUser.role === 'admin' || sessionUser.role === 'teacher') return true;

  // Đọc classRole mới nhất từ DB để không bị lệ thuộc session cũ
  const snap = await db.ref(`users/${sessionUser.uid}/classRole`).once('value');
  const classRole = (snap.val() || '').toString().trim();
  if (!classRole) return false;
  if (ALLOWED_OFFICER_ROLES.has(classRole)) return true;

  const lower = classRole.toLowerCase();
  return lower.includes('trưởng') || lower.includes('phó') || lower.includes('bí thư');
}

function calcWeekScore(weekLogsObj) {
  const logs = Object.values(weekLogsObj || {});
  const deltaSum = logs.reduce((acc, item) => acc + Number(item.delta || 0), 0);
  return 100 + deltaSum;
}

// Lấy bảng điểm trật tự của 1 lớp (theo tuần & trung bình 4 tuần tháng)
router.get('/:classId', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const classId = req.params.classId;
    const currentWeek = getWeekInfo();
    const recentWeeks = getRecentWeeks(4);
    const targetWeekKey = req.query.weekKey || currentWeek.weekKey;

    const [clsSnap, conductSnap] = await Promise.all([
      db.ref(`classes/${classId}`).once('value'),
      db.ref(`conduct/${classId}`).once('value')
    ]);

    if (!clsSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lớp!' });
    }

    const cls = clsSnap.val();
    const students = cls.students || {};
    const conductData = conductSnap.val() || {};

    const studentSummaries = {};
    for (const uid of Object.keys(students)) {
      const targetLogsObj = (conductData[targetWeekKey] || {})[uid] || {};
      const weekScore = calcWeekScore(targetLogsObj);
      const weekRank = getConductRank(weekScore);

      // Tính trung bình 4 tuần gần nhất cho xếp loại tháng
      const weekScores4 = recentWeeks.map(w => {
        const wLogs = (conductData[w.weekKey] || {})[uid] || {};
        return calcWeekScore(wLogs);
      });
      const monthAvg = Math.round((weekScores4.reduce((a, b) => a + b, 0) / recentWeeks.length) * 10) / 10;
      const monthRank = getConductRank(monthAvg);

      const logsList = Object.entries(targetLogsObj)
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

      studentSummaries[uid] = {
        uid,
        weekScore,
        weekRank,
        monthAvg,
        monthRank,
        weekScores4,
        logs: logsList
      };
    }

    const canManage = await canManageConduct(db, req.session.user);

    res.json({
      success: true,
      currentWeek,
      targetWeekKey,
      recentWeeks,
      canManage,
      summaries: studentSummaries
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Ghi nhận cộng/trừ điểm trật tự
router.post('/:classId/log', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const allowed = await canManageConduct(db, req.session.user);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Admin, Giáo viên, Tổ trưởng, Lớp trưởng, Lớp phó mới có quyền chấm điểm trật tự!'
      });
    }

    const { uid, delta, reason, category, weekKey } = req.body;
    const numDelta = Number(delta);
    if (!uid || isNaN(numDelta) || numDelta === 0) {
      return res.status(400).json({ success: false, message: 'Số điểm cộng/trừ không hợp lệ!' });
    }

    const targetWeek = weekKey || getWeekInfo().weekKey;
    const ref = db.ref(`conduct/${req.params.classId}/${targetWeek}/${uid}`).push();

    const entry = {
      id: ref.key,
      uid,
      delta: numDelta,
      reason: (reason || '').trim() || (numDelta > 0 ? 'Cộng điểm nề nếp' : 'Trừ điểm trật tự'),
      category: category || 'custom',
      byUid: req.session.user.uid,
      byName: req.session.user.fullName || req.session.user.email,
      timestamp: Date.now()
    };

    await ref.set(entry);
    res.json({ success: true, entry });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa / hoàn tác 1 dòng điểm trật tự
router.delete('/:classId/log/:weekKey/:uid/:logId', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const { classId, weekKey, uid, logId } = req.params;
    const user = req.session.user;
    const isStaff = user.role === 'admin' || user.role === 'teacher';

    const logSnap = await db.ref(`conduct/${classId}/${weekKey}/${uid}/${logId}`).once('value');
    if (!logSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy mục này!' });
    }

    const logData = logSnap.val();
    if (!isStaff && logData.byUid !== user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn chỉ có thể xóa mục do chính mình chấm hoặc cần quyền GV/Admin!' });
    }

    await db.ref(`conduct/${classId}/${weekKey}/${uid}/${logId}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
