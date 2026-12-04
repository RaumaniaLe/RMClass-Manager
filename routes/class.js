const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { v4: uuidv4 } = require('uuid');

function requireModOrAdmin(req, res, next) {
  if (!req.session.user || !['admin', 'modder'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Chỉ Modder hoặc Admin mới có quyền thực hiện thao tác này!' });
  }
  next();
}

function requireStaff(req, res, next) {
  if (!req.session.user || !['admin', 'modder', 'teacher'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Yêu cầu quyền Admin, Modder hoặc Giáo viên!' });
  }
  next();
}

// Tạo lớp học mới (Admin & Giáo viên)
router.post('/', requireStaff, async (req, res) => {
  const { name, year, description } = req.body;
  try {
    const db = getDB();
    const ref = db.ref('classes').push();
    const classData = {
      id: ref.key,
      name, year: year || new Date().getFullYear(),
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
    res.json({ success: true, id: ref.key, class: classData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy tất cả lớp học
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('classes').once('value');
    res.json({ success: true, classes: snap.val() || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy thông tin 1 lớp
router.get('/:classId', async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref(`classes/${req.params.classId}`).once('value');
    if (!snap.exists()) return res.status(404).json({ success: false, message: 'Không tìm thấy lớp!' });
    res.json({ success: true, class: snap.val() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật thông tin lớp
router.put('/:classId', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}`).update(req.body);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa lớp (Modder & Admin)
router.delete('/:classId', requireModOrAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`classes/${req.params.classId}`).remove();
    res.json({ success: true });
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
