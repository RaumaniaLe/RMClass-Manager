const express = require('express');
const router = express.Router();
const { getDB, getAuth } = require('../middleware/firebase');

// Middleware kiểm tra admin
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Chỉ Admin mới có quyền thực hiện thao tác này!' });
  }
  next();
}

// Middleware kiểm tra admin hoặc giáo viên
function requireStaff(req, res, next) {
  if (!req.session.user || !['admin', 'teacher'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Bạn không có quyền truy cập!' });
  }
  next();
}

// Lấy danh sách tất cả users (Admin & Giáo viên - lọc thông tin nhạy cảm)
router.get('/users', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('users').once('value');
    const raw = snap.val() || {};
    const isCurrentAdmin = req.session.user.role === 'admin';
    const sanitized = {};

    for (const [uid, u] of Object.entries(raw)) {
      sanitized[uid] = {
        uid: u.uid || uid,
        fullName: u.fullName || '',
        studentCode: u.studentCode || '',
        role: u.role || 'student',
        classRole: u.classRole || '',
        classId: u.classId || '',
        nickname: u.nickname || '',
        avatar: u.avatar || '',
        bio: u.bio || '',
        disabled: Boolean(u.disabled),
        createdAt: u.createdAt || null,
        // Giáo viên không cần thấy email riêng tư của Admin khác
        email: isCurrentAdmin ? (u.email || '') : (u.role === 'admin' ? '***' : (u.email || ''))
      };
    }

    res.json({ success: true, users: sanitized });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật thông tin user (nickname, tên, mã HS; riêng classRole/role chỉ Admin)
router.put('/users/:uid', requireStaff, async (req, res) => {
  const { uid } = req.params;
  const updates = { ...req.body };
  if (req.session.user.role !== 'admin') {
    delete updates.role;
    delete updates.classRole;
  }
  try {
    const db = getDB();
    await db.ref(`users/${uid}`).update(updates);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa user (chỉ Admin)
router.delete('/users/:uid', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  if (uid === req.session.user.uid) {
    return res.status(400).json({ success: false, message: 'Không thể tự xóa tài khoản của chính mình!' });
  }
  try {
    const db = getDB();
    const auth = getAuth();
    await auth.deleteUser(uid);
    await db.ref(`users/${uid}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đặt lại mật khẩu tài khoản (chỉ Admin)
router.put('/users/:uid/password', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự!' });
  }
  try {
    const auth = getAuth();
    await auth.updateUser(uid, { password: newPassword });
    res.json({ success: true, message: 'Đã đặt lại mật khẩu thành công!' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Khóa / Mở khóa tài khoản (chỉ Admin)
router.put('/users/:uid/status', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const { disabled } = req.body;
  if (uid === req.session.user.uid) {
    return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản của chính mình!' });
  }
  try {
    const auth = getAuth();
    const db = getDB();
    await auth.updateUser(uid, { disabled: Boolean(disabled) });
    await db.ref(`users/${uid}/disabled`).set(Boolean(disabled));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thay đổi vai trò tài khoản (chỉ Admin)
router.put('/users/:uid/role', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const { role } = req.body;
  if (!['student', 'teacher', 'admin'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Vai trò không hợp lệ!' });
  }
  if (uid === req.session.user.uid) {
    return res.status(400).json({ success: false, message: 'Không thể tự hạ quyền của chính mình!' });
  }
  try {
    const auth = getAuth();
    const db = getDB();
    await auth.setCustomUserClaims(uid, { role });
    await db.ref(`users/${uid}/role`).set(role);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tạo môn học
router.post('/subjects', requireAdmin, async (req, res) => {
  const { name, type, columns } = req.body;
  try {
    const db = getDB();
    const ref = db.ref('subjects').push();
    await ref.set({ id: ref.key, name, type, columns, createdAt: Date.now() });
    res.json({ success: true, id: ref.key });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy danh sách môn học
router.get('/subjects', async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('subjects').once('value');
    res.json({ success: true, subjects: snap.val() || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa môn học
router.delete('/subjects/:id', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`subjects/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Khởi tạo môn học mặc định (chạy 1 lần)
router.post('/init-subjects', requireAdmin, async (req, res) => {
  const db = getDB();
  const defaultSubjects = [
    {
      name: 'Toán', type: 'score',
      semester1: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'Ngữ Văn', type: 'score',
      semester1: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'Tiếng Anh', type: 'score',
      semester1: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'KHTN', type: 'score',
      semester1: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'Lịch Sử và Địa Lí', type: 'score',
      semester1: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 4, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'GDCD', type: 'score',
      semester1: { thuongXuyen: 2, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 2, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'Tin học', type: 'score',
      semester1: { thuongXuyen: 2, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 2, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'Công nghệ', type: 'score',
      semester1: { thuongXuyen: 2, giuaKy: 1, cuoiKy: 1 },
      semester2: { thuongXuyen: 2, giuaKy: 1, cuoiKy: 1 }
    },
    {
      name: 'GDTC', type: 'pass_fail',
      semester1: { thuongXuyen: 2, cuoiKy: 1 },
      semester2: { thuongXuyen: 2, cuoiKy: 1 }
    },
    {
      name: 'Âm nhạc và Mĩ thuật', type: 'pass_fail',
      semester1: { thuongXuyen: 2, cuoiKy: 1 },
      semester2: { thuongXuyen: 2, cuoiKy: 1 }
    },
    {
      name: 'HDTN-HN', type: 'pass_fail',
      semester1: { thuongXuyen: 2, cuoiKy: 1 },
      semester2: { thuongXuyen: 2, cuoiKy: 1 }
    }
  ];

  try {
    for (const subject of defaultSubjects) {
      const ref = db.ref('subjects').push();
      await ref.set({ id: ref.key, ...subject, createdAt: Date.now() });
    }
    res.json({ success: true, message: 'Khởi tạo môn học thành công!' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
