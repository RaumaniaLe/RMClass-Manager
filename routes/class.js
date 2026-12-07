const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getDB } = require('../middleware/firebase');
const { createRateLimiter } = require('../middleware/security');

const joinCodeLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 15,
  message: 'Bạn thử nhập mã lớp quá nhiều lần! Vui lòng đợi ít phút rồi thử lại.'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

function isStaffUser(user) {
  return user && ['admin', 'modder', 'teacher'].includes(user.role);
}

function generateClassCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < len; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

function requireModOrAdmin(req, res, next) {
  if (!req.session.user || !['admin', 'modder'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Chỉ Modder hoặc Admin mới có quyền thực hiện thao tác này!' });
  }
  next();
}

function requireStaff(req, res, next) {
  if (!isStaffUser(req.session.user)) {
    return res.status(403).json({ success: false, message: 'Yêu cầu quyền Admin, Modder hoặc Giáo viên!' });
  }
  next();
}

// Tạo lớp học mới (kèm mã lớp bí mật chỉ Giáo viên trở lên mới thấy)
router.post('/', requireStaff, async (req, res) => {
  const { name, year, description, joinCode } = req.body;
  try {
    const db = getDB();
    const ref = db.ref('classes').push();
    const finalCode = (typeof joinCode === 'string' && joinCode.trim())
      ? joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
      : generateClassCode(6);

    const classData = {
      id: ref.key,
      name,
      year: year || new Date().getFullYear(),
      description: description || '',
      students: {},
      groups: {},
      seatingMap: {
        aisle1: { rows: 5, cols: 3 },
        aisle2: { rows: 5, cols: 3 },
        seats: {}
      },
      createdBy: req.session.user.uid,
      createdAt: Date.now()
    };
    await ref.set(classData);
    await db.ref(`classSecrets/${ref.key}`).set({ joinCode: finalCode, updatedAt: Date.now() });

    res.json({ success: true, id: ref.key, class: { ...classData, joinCode: finalCode } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Học sinh nhập mã lớp để vào lớp (đặt trước route /:classId)
router.post('/join-by-code', requireAuth, joinCodeLimiter, async (req, res) => {
  const rawCode = (req.body.joinCode || '').toString().trim().toUpperCase();
  if (!rawCode || rawCode.length < 4) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập mã lớp hợp lệ!' });
  }

  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const [secretsSnap, userSnap] = await Promise.all([
      db.ref('classSecrets').once('value'),
      db.ref(`users/${uid}`).once('value')
    ]);

    const secrets = secretsSnap.val() || {};
    let matchedClassId = null;
    for (const [cid, sec] of Object.entries(secrets)) {
      if ((sec?.joinCode || '').toUpperCase() === rawCode) {
        matchedClassId = cid;
        break;
      }
    }

    if (!matchedClassId) {
      return res.status(404).json({ success: false, message: 'Mã lớp không đúng hoặc không tồn tại!' });
    }

    const clsSnap = await db.ref(`classes/${matchedClassId}`).once('value');
    if (!clsSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Lớp học không còn tồn tại!' });
    }

    const uData = userSnap.val() || {};
    if (uData.classId && uData.classId !== matchedClassId) {
      const oldClsSnap = await db.ref(`classes/${uData.classId}/name`).once('value');
      if (oldClsSnap.exists()) {
        return res.status(400).json({
          success: false,
          message: `Bạn đã thuộc lớp ${oldClsSnap.val()}. Liên hệ Giáo viên hoặc Admin nếu muốn chuyển lớp!`
        });
      }
    }

    await db.ref(`classes/${matchedClassId}/students/${uid}`).set({
      uid,
      joinedAt: Date.now(),
      groupId: null
    });
    await db.ref(`users/${uid}/classId`).set(matchedClassId);
    req.session.user.classId = matchedClassId;

    const clsVal = clsSnap.val();
    res.json({ success: true, classId: matchedClassId, className: clsVal.name });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy tất cả lớp học (tự lọc bỏ UID học sinh mồ côi đã xóa khỏi users; chỉ Giáo viên trở lên mới thấy joinCode)
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const [snap, usersSnap] = await Promise.all([
      db.ref('classes').once('value'),
      db.ref('users').once('value')
    ]);
    const classes = snap.val() || {};
    const usersMap = usersSnap.val() || {};
    const hasUsers = Object.keys(usersMap).length > 0;
    const orphanDeletes = [];

    if (hasUsers) {
      for (const [cid, cls] of Object.entries(classes)) {
        if (cls?.students && typeof cls.students === 'object') {
          for (const stUid of Object.keys(cls.students)) {
            if (!usersMap[stUid]) {
              delete cls.students[stUid];
              orphanDeletes.push(db.ref(`classes/${cid}/students/${stUid}`).remove().catch(() => {}));
            }
          }
        }
        if (cls?.groups && typeof cls.groups === 'object') {
          for (const [gid, grp] of Object.entries(cls.groups)) {
            if (grp?.members && typeof grp.members === 'object') {
              for (const mUid of Object.keys(grp.members)) {
                if (!usersMap[mUid]) {
                  delete grp.members[mUid];
                  orphanDeletes.push(db.ref(`classes/${cid}/groups/${gid}/members/${mUid}`).remove().catch(() => {}));
                }
              }
            }
          }
        }
      }
      if (orphanDeletes.length > 0) Promise.all(orphanDeletes).catch(() => {});
    }

    if (isStaffUser(req.session.user)) {
      const secretsSnap = await db.ref('classSecrets').once('value');
      const secrets = secretsSnap.val() || {};
      const missingUpdates = {};

      for (const [cid, cls] of Object.entries(classes)) {
        if (secrets[cid]?.joinCode) {
          cls.joinCode = secrets[cid].joinCode;
        } else {
          const newCode = generateClassCode(6);
          cls.joinCode = newCode;
          missingUpdates[`${cid}`] = { joinCode: newCode, updatedAt: Date.now() };
        }
      }

      if (Object.keys(missingUpdates).length > 0) {
        await db.ref('classSecrets').update(missingUpdates);
      }
    }

    res.json({ success: true, classes });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy thông tin 1 lớp (chỉ Giáo viên trở lên mới thấy joinCode)
router.get('/:classId', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref(`classes/${req.params.classId}`).once('value');
    if (!snap.exists()) return res.status(404).json({ success: false, message: 'Không tìm thấy lớp!' });
    const cls = snap.val();
    if (isStaffUser(req.session.user)) {
      const secSnap = await db.ref(`classSecrets/${req.params.classId}/joinCode`).once('value');
      cls.joinCode = secSnap.val() || '';
    }
    res.json({ success: true, class: cls });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đổi mã lớp mới (Giáo viên trở lên)
router.post('/:classId/regenerate-code', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    const newCode = generateClassCode(6);
    await db.ref(`classSecrets/${req.params.classId}`).set({
      joinCode: newCode,
      updatedAt: Date.now()
    });
    res.json({ success: true, joinCode: newCode });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật thông tin lớp
router.put('/:classId', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    const updates = { ...req.body };
    delete updates.joinCode;
    await db.ref(`classes/${req.params.classId}`).update(updates);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa lớp (Modder & Admin) — tự động gỡ classId của học sinh và dọn dữ liệu liên quan nếu được chọn
router.delete('/:classId', requireModOrAdmin, async (req, res) => {
  const classId = req.params.classId;
  const purgeData = req.query.purgeData === '1' || req.body?.purgeData === true;
  try {
    const db = getDB();
    const [clsSnap, usersSnap] = await Promise.all([
      db.ref(`classes/${classId}`).once('value'),
      db.ref('users').once('value')
    ]);

    const clsData = clsSnap.val() || {};
    const allUsersData = usersSnap.val() || {};
    const rootUpdates = {
      [`classes/${classId}`]: null,
      [`classSecrets/${classId}`]: null,
      [`gradeReports/${classId}`]: null,
      [`gradeReportPing/${classId}`]: null
    };

    // Gỡ classId cho tất cả học sinh từng thuộc lớp này để tránh kẹt trạng thái lớp không tồn tại
    for (const stuUid of Object.keys(clsData.students || {})) {
      if (allUsersData[stuUid]?.classId === classId) {
        rootUpdates[`users/${stuUid}/classId`] = null;
      }
    }
    for (const [uid, u] of Object.entries(allUsersData)) {
      if (u?.classId === classId) {
        rootUpdates[`users/${uid}/classId`] = null;
      }
    }

    if (purgeData) {
      rootUpdates[`grades/${classId}`] = null;
      rootUpdates[`weeklyGradeLogs/${classId}`] = null;
      rootUpdates[`conduct/${classId}`] = null;
      rootUpdates[`chat/${classId}`] = null;
    }

    await db.ref('/').update(rootUpdates);
    if (req.session?.user?.classId === classId) {
      req.session.user.classId = '';
    }
    res.json({ success: true, purged: purgeData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thêm học sinh vào lớp
router.post('/:classId/students', requireStaff, async (req, res) => {
  const { uid, seatPosition } = req.body;
  try {
    const db = getDB();
    const userSnap = await db.ref(`users/${uid}`).once('value');
    if (!userSnap.exists()) return res.status(404).json({ success: false, message: 'Không tìm thấy user!' });
    
    await db.ref(`classes/${req.params.classId}/students/${uid}`).set({
      uid,
      joinedAt: Date.now(),
      groupId: null
    });
    
    // Cập nhật user biết mình thuộc lớp nào
    await db.ref(`users/${uid}/classId`).set(req.params.classId);
    
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa học sinh khỏi lớp
router.delete('/:classId/students/:uid', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}/students/${req.params.uid}`).remove();
    await db.ref(`users/${req.params.uid}/classId`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Quản lý tổ
router.post('/:classId/groups', requireStaff, async (req, res) => {
  const { name } = req.body;
  try {
    const db = getDB();
    const ref = db.ref(`classes/${req.params.classId}/groups`).push();
    await ref.set({ id: ref.key, name, members: {} });
    res.json({ success: true, id: ref.key });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/:classId/groups/:groupId', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}/groups/${req.params.groupId}`).update(req.body);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/:classId/groups/:groupId', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}/groups/${req.params.groupId}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thêm/xóa thành viên khỏi tổ
router.post('/:classId/groups/:groupId/members', requireStaff, async (req, res) => {
  const { uid } = req.body;
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}/groups/${req.params.groupId}/members/${uid}`).set(true);
    await db.ref(`classes/${req.params.classId}/students/${uid}/groupId`).set(req.params.groupId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/:classId/groups/:groupId/members/:uid', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}/groups/${req.params.groupId}/members/${req.params.uid}`).remove();
    await db.ref(`classes/${req.params.classId}/students/${req.params.uid}/groupId`).set(null);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Chia tổ tự động cho Giáo viên & Admin
router.post('/:classId/groups/auto-divide', requireStaff, async (req, res) => {
  const count = Math.min(12, Math.max(2, Number(req.body.groupCount) || 4));
  const shuffle = req.body.shuffle !== false;
  try {
    const db = getDB();
    const classId = req.params.classId;
    const stuSnap = await db.ref(`classes/${classId}/students`).once('value');
    const students = stuSnap.val() || {};
    let uids = Object.keys(students);

    if (uids.length === 0) {
      return res.status(400).json({ success: false, message: 'Lớp chưa có học sinh để chia tổ!' });
    }

    if (shuffle) {
      for (let i = uids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [uids[i], uids[j]] = [uids[j], uids[i]];
      }
    }

    const groupsObj = {};
    const groupKeys = [];
    for (let g = 1; g <= count; g++) {
      const ref = db.ref(`classes/${classId}/groups`).push();
      groupKeys.push(ref.key);
      groupsObj[ref.key] = { id: ref.key, name: `Tổ ${g}`, members: {} };
    }

    const stuUpdates = {};
    uids.forEach((uid, idx) => {
      const gKey = groupKeys[idx % count];
      groupsObj[gKey].members[uid] = true;
      stuUpdates[`${uid}/groupId`] = gKey;
    });

    await db.ref(`classes/${classId}/groups`).set(groupsObj);
    await db.ref(`classes/${classId}/students`).update(stuUpdates);

    res.json({ success: true, groups: groupsObj });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Sơ đồ lớp - cập nhật cấu hình hàng/cột cho 2 dãy
router.put('/:classId/seating-map', requireStaff, async (req, res) => {
  const { aisle1, aisle2, seats } = req.body;
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}/seatingMap`).set({
      aisle1: aisle1 || { rows: 5, cols: 3 },
      aisle2: aisle2 || { rows: 5, cols: 3 },
      seats: seats || {}
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Gán học sinh vào ghế trong sơ đồ (2 dãy)
router.put('/:classId/seating-map/seat', requireStaff, async (req, res) => {
  const { aisle, row, col, uid } = req.body;
  const a = Number(aisle) || 1;
  const seatKey = `d${a}_r${row}_c${col}`;
  try {
    const db = getDB();
    if (uid) {
      await db.ref(`classes/${req.params.classId}/seatingMap/seats/${seatKey}`).set({ uid, aisle: a, row, col });
    } else {
      await db.ref(`classes/${req.params.classId}/seatingMap/seats/${seatKey}`).remove();
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
