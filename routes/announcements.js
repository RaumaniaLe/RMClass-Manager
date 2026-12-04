const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

function requireStaff(req, res, next) {
  if (!req.session.user || !['admin', 'modder', 'teacher'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Chỉ Admin, Modder và Giáo viên mới có quyền thực hiện!' });
  }
  next();
}

// Lấy danh sách thông báo & học sinh được ghim vinh danh
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const [annSnap, honorSnap] = await Promise.all([
      db.ref('announcements').once('value'),
      db.ref('pinnedHonors').once('value')
    ]);

    const announcements = Object.values(annSnap.val() || {})
      .sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

    const pinnedHonors = Object.values(honorSnap.val() || {})
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    res.json({ success: true, announcements, pinnedHonors });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đăng thông báo mới (Admin & Giáo viên)
router.post('/', requireStaff, async (req, res) => {
  const { title, content, priority, pinned, classId } = req.body;
  if (!title || !content) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập tiêu đề và nội dung thông báo!' });
  }
  try {
    const db = getDB();
    const ref = db.ref('announcements').push();
    const item = {
      id: ref.key,
      title: title.trim().slice(0, 120),
      content: content.trim().slice(0, 2000),
      priority: ['normal', 'important', 'urgent'].includes(priority) ? priority : 'normal',
      pinned: Boolean(pinned),
      classId: classId || '',
      authorUid: req.session.user.uid,
      authorName: req.session.user.fullName || req.session.user.email,
      authorRole: req.session.user.role,
      createdAt: Date.now()
    };
    await ref.set(item);
    res.json({ success: true, announcement: item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa thông báo
router.delete('/:id', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`announcements/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Ghim vinh danh học sinh (Admin & Giáo viên)
router.post('/honors', requireStaff, async (req, res) => {
  const { uid, classId, title, reason } = req.body;
  if (!uid) {
    return res.status(400).json({ success: false, message: 'Vui lòng chọn học sinh để vinh danh!' });
  }
  try {
    const db = getDB();
    const ref = db.ref('pinnedHonors').push();
    const item = {
      id: ref.key,
      uid,
      classId: classId || '',
      title: (title || 'Học sinh tiêu biểu').trim().slice(0, 80),
      reason: (reason || '').trim().slice(0, 240),
      byUid: req.session.user.uid,
      byName: req.session.user.fullName || req.session.user.email,
      createdAt: Date.now()
    };
    await ref.set(item);
    res.json({ success: true, honor: item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Bỏ ghim vinh danh học sinh
router.delete('/honors/:id', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`pinnedHonors/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
