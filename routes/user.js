const express = require('express');
const router = express.Router();
const { getDB, getAuth } = require('../middleware/firebase');
const { sanitizeAvatar, sanitizeBanner, sanitizeWallpaper, sanitizeThemeSong } = require('../middleware/security');

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  next();
}

// Lấy danh sách thành viên cơ bản cho mọi user đã đăng nhập (hiển thị sơ đồ lớp, bảng điểm)
router.get('/directory', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('users').once('value');
    const raw = snap.val() || {};
    const directory = {};
    const myUid = req.session.user.uid;
    for (const [uid, u] of Object.entries(raw)) {
      const entry = {
        uid: u.uid || uid,
        fullName: u.fullName || '',
        studentCode: u.studentCode || '',
        nickname: u.nickname || '',
        role: u.role || 'student',
        classRole: u.classRole || '',
        classId: u.classId || '',
        avatar: u.avatar || '',
        banner: u.banner || '',
        bio: u.bio || '',
        themeColor: u.themeColor || '',
        themeSong: u.themeSong && u.themeSong.url ? u.themeSong : null
      };
      if (uid === myUid) {
        entry.wallpaper = u.wallpaper || '';
        entry.wallpaperDim = typeof u.wallpaperDim === 'number' ? u.wallpaperDim : 28;
      }
      directory[uid] = entry;
    }
    res.json({ success: true, users: directory });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy thông tin profile của user đang đăng nhập
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref(`users/${req.session.user.uid}`).once('value');
    res.json({ success: true, user: snap.val() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật cài đặt tài khoản cá nhân (avatar, banner, wallpaper, nhạc chủ đề, họ tên, biệt danh, bio)
router.put('/profile', requireAuth, async (req, res) => {
  const { fullName, nickname, avatar, banner, wallpaper, wallpaperDim, themeSong, bio, themeColor } = req.body;
  const uid = req.session.user.uid;
  const updates = {};

  if (typeof fullName === 'string' && fullName.trim()) {
    updates.fullName = fullName.trim().slice(0, 80);
    req.session.user.fullName = updates.fullName;
  }
  if (typeof nickname === 'string') {
    updates.nickname = nickname.trim().slice(0, 50);
    req.session.user.nickname = updates.nickname;
  }
  if (typeof avatar === 'string') {
    const safeAvatar = sanitizeAvatar(avatar);
    if (safeAvatar === null) {
      return res.status(400).json({ success: false, message: 'Định dạng avatar không hợp lệ hoặc không an toàn (chỉ nhận emoji, link HTTPS hoặc ảnh PNG/JPEG/WEBP)!' });
    }
    updates.avatar = safeAvatar;
    req.session.user.avatar = safeAvatar;
  }
  if (typeof banner === 'string') {
    const safeBanner = sanitizeBanner(banner);
    if (safeBanner === null) {
      return res.status(400).json({ success: false, message: 'Ảnh banner không hợp lệ hoặc vượt quá kích thước cho phép!' });
    }
    updates.banner = safeBanner;
    req.session.user.banner = safeBanner;
  }
  if (typeof wallpaper === 'string') {
    const safeWp = sanitizeWallpaper(wallpaper);
    if (safeWp === null) {
      return res.status(400).json({ success: false, message: 'Hình nền wallpaper không hợp lệ hoặc vượt quá kích thước cho phép!' });
    }
    updates.wallpaper = safeWp;
    req.session.user.wallpaper = safeWp;
  }
  if (wallpaperDim !== undefined && wallpaperDim !== null) {
    const dimNum = Number(wallpaperDim);
    if (!Number.isNaN(dimNum)) {
      const clampedDim = Math.max(0, Math.min(75, Math.round(dimNum)));
      updates.wallpaperDim = clampedDim;
      req.session.user.wallpaperDim = clampedDim;
    }
  }
  if (themeSong !== undefined) {
    const checkedSong = sanitizeThemeSong(themeSong);
    if (checkedSong.error) {
      return res.status(400).json({ success: false, message: checkedSong.error });
    }
    updates.themeSong = checkedSong.value;
    req.session.user.themeSong = checkedSong.value;
  }
  if (typeof bio === 'string') {
    updates.bio = bio.trim().slice(0, 160);
    req.session.user.bio = updates.bio;
  }
  if (typeof themeColor === 'string') {
    updates.themeColor = themeColor.slice(0, 30);
    req.session.user.themeColor = updates.themeColor;
  }

  try {
    const db = getDB();
    if (updates.fullName) {
      try {
        await getAuth().updateUser(uid, { displayName: updates.fullName });
      } catch (authErr) {
        if (authErr?.code !== 'auth/user-not-found') throw authErr;
      }
    }
    if (Object.keys(updates).length > 0) {
      await db.ref(`users/${uid}`).update(updates);
    }
    res.json({ success: true, updates, user: req.session.user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy lịch sử bảo mật & trạng thái xác thực tài khoản cá nhân (1.3.0)
router.get('/security-activity', requireAuth, async (req, res) => {
  const uid = req.session.user.uid;
  try {
    const db = getDB();
    const auth = getAuth();
    const [uSnap, fbUser] = await Promise.all([
      db.ref(`users/${uid}`).once('value'),
      auth.getUser(uid).catch(() => null)
    ]);
    const uData = uSnap.val() || {};
    const history = Object.values(uData.securityHistory || {})
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 15);
    res.json({
      success: true,
      security: {
        emailVerified: Boolean(fbUser?.emailVerified),
        lastLoginAt: uData.lastLoginAt || null,
        createdAt: uData.createdAt || null,
        tokensValidAfter: uData.tokensValidAfter || null,
        history
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy thông tin user bất kỳ theo uid
router.get('/:uid', requireAuth, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref(`users/${req.params.uid}`).once('value');
    if (!snap.exists()) return res.status(404).json({ success: false, message: 'Không tìm thấy user!' });
    res.json({ success: true, user: snap.val() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
