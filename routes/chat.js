const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { createRateLimiter, validateParams } = require('../middleware/security');

const chatLimiter = createRateLimiter({
  windowMs: 15 * 1000,
  max: 15,
  message: 'Bạn nhắn quá nhanh, vui lòng chậm lại một chút!'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

async function canAccessClassChat(db, sessionUser, classId) {
  if (!sessionUser) return false;
  if (['admin', 'modder', 'teacher'].includes(sessionUser.role)) return true;
  const [stuSnap, uClassSnap] = await Promise.all([
    db.ref(`classes/${classId}/students/${sessionUser.uid}`).once('value'),
    db.ref(`users/${sessionUser.uid}/classId`).once('value')
  ]);
  return stuSnap.exists() || uClassSnap.val() === classId;
}

// Lấy tin nhắn của lớp
router.get('/:classId', requireAuth, validateParams('classId'), async (req, res) => {
  try {
    const db = getDB();
    const allowed = await canAccessClassChat(db, req.session.user, req.params.classId);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Bạn không thuộc lớp học này!' });
    }
    const [snap, lockSnap] = await Promise.all([
      db.ref(`chat/${req.params.classId}`).limitToLast(100).once('value'),
      db.ref('settings/lockChat').once('value')
    ]);
    const messages = Object.values(snap.val() || {}).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    res.json({ success: true, messages, lockChat: lockSnap.val() === true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Gửi tin nhắn vào khung chat chung của lớp
router.post('/:classId', requireAuth, chatLimiter, validateParams('classId'), async (req, res) => {
  const { text } = req.body;
  const cleanText = (text || '').trim();
  if (!cleanText) {
    return res.status(400).json({ success: false, message: 'Tin nhắn không được để trống!' });
  }
  try {
    const db = getDB();
    const allowed = await canAccessClassChat(db, req.session.user, req.params.classId);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Bạn không thuộc lớp học này!' });
    }

    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff) {
      const lockSnap = await db.ref('settings/lockChat').once('value');
      if (lockSnap.val() === true) {
        return res.status(403).json({ success: false, message: 'Khung Chat lớp hiện đang được Admin tạm khóa!' });
      }
    }

    const userSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = userSnap.val() || {};

    const ref = db.ref(`chat/${req.params.classId}`).push();
    const msg = {
      id: ref.key,
      text: cleanText.slice(0, 1000),
      senderUid: req.session.user.uid,
      senderName: uData.fullName || req.session.user.fullName || req.session.user.email,
      senderRole: uData.role || req.session.user.role,
      senderClassRole: uData.classRole || '',
      senderAvatar: uData.avatar || '',
      timestamp: Date.now()
    };

    await ref.set(msg);
    res.json({ success: true, message: msg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa tin nhắn (Admin/GV hoặc chính người gửi)
router.delete('/:classId/:msgId', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const { classId, msgId } = req.params;
    const msgSnap = await db.ref(`chat/${classId}/${msgId}`).once('value');
    if (!msgSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tin nhắn!' });
    }
    const msgData = msgSnap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && msgData.senderUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa tin nhắn này!' });
    }
    await db.ref(`chat/${classId}/${msgId}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
