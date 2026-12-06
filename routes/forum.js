const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { createRateLimiter, sanitizeForumImage, validateParams } = require('../middleware/security');

const postLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Bạn đăng bài/bình luận quá nhanh, vui lòng đợi chút!'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

const VALID_CATEGORIES = new Set(['Hỏi bài', 'Thảo luận', 'Chia sẻ', 'Góp ý', 'Báo lỗi']);

// Lấy danh sách bài đăng Forum
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('forum').limitToLast(100).once('value');
    const posts = Object.values(snap.val() || {})
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ success: true, posts });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Học sinh / Thành viên đăng bài Forum (hỗ trợ đính kèm hình ảnh)
router.post('/', requireAuth, postLimiter, async (req, res) => {
  const { title, content, category, classId, image } = req.body;
  const cleanTitle = (title || '').trim();
  const cleanContent = (content || '').trim();
  if (!cleanTitle || !cleanContent) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập tiêu đề và nội dung bài viết!' });
  }

  let safeImage = '';
  if (typeof image === 'string' && image.trim()) {
    safeImage = sanitizeForumImage(image);
    if (safeImage === null) {
      return res.status(400).json({ success: false, message: 'Ảnh đính kèm không hợp lệ hoặc vượt quá dung lượng cho phép!' });
    }
  }

  try {
    const db = getDB();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff) {
      const lockSnap = await db.ref('settings/lockForum').once('value');
      if (lockSnap.val() === true) {
        return res.status(403).json({ success: false, message: 'Diễn đàn (Forum) hiện đang được Admin tạm khóa đăng bài!' });
      }
    }
    const uSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = uSnap.val() || {};

    const ref = db.ref('forum').push();
    const post = {
      id: ref.key,
      title: cleanTitle.slice(0, 140),
      content: cleanContent.slice(0, 3000),
      category: VALID_CATEGORIES.has(category) ? category : 'Thảo luận',
      classId: classId || '',
      image: safeImage,
      authorUid: req.session.user.uid,
      authorName: uData.fullName || req.session.user.fullName || req.session.user.email,
      authorRole: uData.role || req.session.user.role,
      authorClassRole: uData.classRole || '',
      authorAvatar: uData.avatar || '',
      likes: {},
      comments: {},
      createdAt: Date.now()
    };

    await ref.set(post);
    res.json({ success: true, post });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thích / bỏ thích bài viết
router.post('/:postId/like', requireAuth, validateParams('postId'), async (req, res) => {
  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const likeRef = db.ref(`forum/${req.params.postId}/likes/${uid}`);
    const snap = await likeRef.once('value');
    if (snap.exists()) {
      await likeRef.remove();
      res.json({ success: true, liked: false });
    } else {
      await likeRef.set(true);
      res.json({ success: true, liked: true });
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Bình luận bài viết
router.post('/:postId/comments', requireAuth, postLimiter, validateParams('postId'), async (req, res) => {
  const cleanText = (req.body.text || '').trim();
  if (!cleanText) {
    return res.status(400).json({ success: false, message: 'Nội dung bình luận không được trống!' });
  }

  try {
    const db = getDB();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff) {
      const lockSnap = await db.ref('settings/lockForum').once('value');
      if (lockSnap.val() === true) {
        return res.status(403).json({ success: false, message: 'Diễn đàn (Forum) hiện đang được Admin tạm khóa bình luận!' });
      }
    }
    const postSnap = await db.ref(`forum/${req.params.postId}`).once('value');
    if (!postSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Bài viết không tồn tại!' });
    }

    const uSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = uSnap.val() || {};

    const cRef = db.ref(`forum/${req.params.postId}/comments`).push();
    const comment = {
      id: cRef.key,
      text: cleanText.slice(0, 1000),
      authorUid: req.session.user.uid,
      authorName: uData.fullName || req.session.user.fullName || req.session.user.email,
      authorRole: uData.role || req.session.user.role,
      authorClassRole: uData.classRole || '',
      authorAvatar: uData.avatar || '',
      createdAt: Date.now()
    };

    await cRef.set(comment);
    res.json({ success: true, comment });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa bài viết (tác giả hoặc Admin/Giáo viên)
router.delete('/:postId', requireAuth, validateParams('postId'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`forum/${req.params.postId}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết!' });
    }
    const post = snap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && post.authorUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa bài viết này!' });
    }
    await ref.remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa bình luận
router.delete('/:postId/comments/:commentId', requireAuth, validateParams('postId', 'commentId'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`forum/${req.params.postId}/comments/${req.params.commentId}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bình luận!' });
    }
    const cmt = snap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && cmt.authorUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa bình luận này!' });
    }
    await ref.remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
