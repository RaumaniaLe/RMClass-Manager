const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { createRateLimiter, validateParams } = require('../middleware/security');

const lectureLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Bạn thao tác quá nhanh, vui lòng đợi chút!'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  next();
}

const VALID_SUBJECTS = new Set([
  'Toán học',
  'Ngữ văn',
  'Tiếng Anh',
  'Khoa học tự nhiên',
  'Lịch sử & Địa lý',
  'Tin học',
  'GDCD',
  'Công nghệ',
  'Kỹ năng học tập',
  'Khác'
]);

const VALID_GRADES = new Set(['Chung / THCS', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12']);

function parseYouTubeLectureUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  const u = new URL(s);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error('Link YouTube phải bắt đầu bằng https://');
  }
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
  let videoId = '';
  if (host === 'youtu.be') {
    videoId = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') {
      videoId = u.searchParams.get('v') || '';
    } else if (
      u.pathname.startsWith('/embed/') ||
      u.pathname.startsWith('/shorts/') ||
      u.pathname.startsWith('/live/')
    ) {
      videoId = u.pathname.split('/')[2] || '';
    }
  }
  if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    throw new Error('Không nhận diện được ID video YouTube hợp lệ! (VD: https://www.youtube.com/watch?v=... hoặc https://youtu.be/...)');
  }
  return {
    youtubeId: videoId,
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
  };
}

// Lấy danh sách Video Bài Giảng Hay
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const [vidSnap, likesSnap] = await Promise.all([
      db.ref('lectureVideos').limitToLast(150).once('value'),
      db.ref('lectureVideoLikes').once('value')
    ]);
    const raw = Object.values(vidSnap.val() || {}).filter(Boolean);
    const likesRaw = likesSnap.val() || {};
    const myUid = req.session?.user?.uid || '';

    const videos = raw
      .sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'vi', { numeric: true, sensitivity: 'base' }))
      .map(v => {
        const lMap = likesRaw[v.id] || {};
        return {
          ...v,
          likeCount: Object.keys(lMap).length,
          hasLiked: Boolean(myUid && lMap[myUid])
        };
      });

    res.json({ success: true, videos });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Admin và Người dùng tự thêm Video Bài Giảng từ YouTube
router.post('/', requireAuth, lectureLimiter, async (req, res) => {
  const title = (req.body?.title || '').toString().trim().slice(0, 140);
  const subject = VALID_SUBJECTS.has(req.body?.subject) ? req.body.subject : 'Khác';
  const gradeLevel = VALID_GRADES.has(req.body?.gradeLevel) ? req.body.gradeLevel : 'Chung / THCS';
  const teacherOrChannel = (req.body?.teacherOrChannel || '').toString().trim().slice(0, 80);
  const description = (req.body?.description || '').toString().trim().slice(0, 600);
  const rawUrl = (req.body?.youtubeUrl || '').toString().trim();

  if (!title || !rawUrl) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập Tiêu đề bài giảng và Link YouTube!' });
  }

  let parsed;
  try {
    parsed = parseYouTubeLectureUrl(rawUrl);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  try {
    const db = getDB();
    const uSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = uSnap.val() || {};
    const role = uData.role || req.session.user.role || 'student';
    const isRecommended = ['admin', 'modder', 'teacher'].includes(role);

    const ref = db.ref('lectureVideos').push();
    const item = {
      id: ref.key,
      title,
      subject,
      gradeLevel,
      teacherOrChannel: teacherOrChannel || 'YouTube Bài Giảng',
      description,
      youtubeId: parsed.youtubeId,
      youtubeUrl: parsed.youtubeUrl,
      thumbnailUrl: parsed.thumbnailUrl,
      addedByUid: req.session.user.uid,
      addedByName: uData.nickname || uData.fullName || req.session.user.fullName || req.session.user.email,
      addedByRole: role,
      isRecommended,
      createdAt: Date.now()
    };

    await ref.set(item);
    res.json({ success: true, video: { ...item, likeCount: 0, hasLiked: false } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thả tim / đánh dấu hữu ích cho video bài giảng
router.post('/:id/like', requireAuth, lectureLimiter, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const ref = db.ref(`lectureVideoLikes/${req.params.id}/${uid}`);
    const snap = await ref.once('value');
    if (snap.exists()) {
      await ref.remove();
      return res.json({ success: true, liked: false });
    }
    await ref.set(true);
    res.json({ success: true, liked: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa video (tác giả hoặc Staff)
router.delete('/:id', requireAuth, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`lectureVideos/${req.params.id}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy video bài giảng này!' });
    }
    const item = snap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && item.addedByUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa video này!' });
    }
    await ref.remove();
    await db.ref(`lectureVideoLikes/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
