const { getAuth, getDB } = require('../middleware/firebase');
const { createRateLimiter } = require('../middleware/security');
const { verifyPrivilegedSecret } = require('../middleware/secretGuard');
const express = require('express');
const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 25,
  message: 'Quá nhiều yêu cầu xác thực. Vui lòng đợi 1 phút rồi thử lại!'
});
router.use(authLimiter);

// Đăng ký tài khoản thường (học sinh)
router.post('/register', async (req, res) => {
  const { email, password, fullName, studentCode } = req.body;
  try {
    const auth = getAuth();
    const db = getDB();

    const userRecord = await auth.createUser({
      email,
      password,
      displayName: fullName
    });

    await db.ref(`users/${userRecord.uid}`).set({
      uid: userRecord.uid,
      email,
      fullName,
      studentCode: studentCode || '',
      role: 'student',
      nickname: '',
      emailVerified: false,
      createdAt: Date.now()
    });

    res.json({ success: true, uid: userRecord.uid });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Đăng ký tài khoản Admin (bảo vệ 3 lớp qua secretGuard)
router.post('/register-admin', async (req, res) => {
  const { email, password, fullName, adminSecret } = req.body;

  try {
    const auth = getAuth();
    const db = getDB();

    const check = await verifyPrivilegedSecret({
      db,
      req,
      scope: 'admin',
      candidateSecret: adminSecret,
      email
    });
    if (!check.ok) {
      return res.status(check.status || 403).json({ success: false, message: check.message });
    }

    const userRecord = await auth.createUser({
      email,
      password,
      displayName: fullName
    });

    await db.ref(`users/${userRecord.uid}`).set({
      uid: userRecord.uid,
      email,
      fullName,
      role: 'admin',
      nickname: '',
      emailVerified: false,
      createdAt: Date.now()
    });

    // Set custom claim cho admin
    await auth.setCustomUserClaims(userRecord.uid, { role: 'admin' });

    res.json({ success: true, uid: userRecord.uid, message: 'Tạo tài khoản admin thành công!' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Đăng ký tài khoản Giáo viên (bảo vệ 3 lớp qua secretGuard)
router.post('/register-teacher', async (req, res) => {
  const { email, password, fullName, teacherSecret } = req.body;

  try {
    const auth = getAuth();
    const db = getDB();

    const check = await verifyPrivilegedSecret({
      db,
      req,
      scope: 'teacher',
      candidateSecret: teacherSecret,
      email
    });
    if (!check.ok) {
      return res.status(check.status || 403).json({ success: false, message: check.message });
    }

    const userRecord = await auth.createUser({
      email,
      password,
      displayName: fullName
    });

    await db.ref(`users/${userRecord.uid}`).set({
      uid: userRecord.uid,
      email,
      fullName,
      role: 'teacher',
      nickname: '',
      emailVerified: false,
      createdAt: Date.now()
    });

    await auth.setCustomUserClaims(userRecord.uid, { role: 'teacher' });

    res.json({ success: true, uid: userRecord.uid, message: 'Tạo tài khoản giáo viên thành công!' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Xác thực token từ Firebase Client SDK
router.post('/verify-token', async (req, res) => {
  const { idToken, rememberMe } = req.body;
  try {
    const auth = getAuth();
    const db = getDB();
    
    const decoded = await auth.verifyIdToken(idToken);
    const userSnap = await db.ref(`users/${decoded.uid}`).once('value');
    const userData = userSnap.val();
    
    if (!userData) {
      return res.status(404).json({ success: false, message: 'Người dùng không tồn tại trong hệ thống' });
    }
    if (userData.disabled) {
      const reasonStr = userData.lockReason ? ` (Lý do: ${userData.lockReason})` : '';
      return res.status(403).json({ success: false, message: `Tài khoản này đã bị Admin tạm khóa!${reasonStr}` });
    }

    const settingsSnap = await db.ref('settings').once('value');
    const settingsVal = settingsSnap.val() || {};
    const isMaint = settingsVal.maintenanceMode === true &&
      !(settingsVal.maintenanceAutoDisable === true && settingsVal.maintenanceEndAt && Date.now() >= Number(settingsVal.maintenanceEndAt));
    if (isMaint && userData.role !== 'admin') {
      return res.status(503).json({
        success: false,
        code: 'MAINTENANCE',
        maintenanceEndAt: settingsVal.maintenanceEndAt || null,
        message: 'Hệ thống đang bảo trì bởi Admin. Vui lòng thử đăng nhập lại sau!'
      });
    }

    const emailVerified = Boolean(decoded.email_verified);
    if (settingsVal.requireEmailVerification === true && userData.role !== 'admin' && !emailVerified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        email: decoded.email || userData.email || '',
        message: 'Admin đang bật yêu cầu xác minh email! Vui lòng mở hộp thư hoặc bấm "Gửi lại email xác minh" rồi thử đăng nhập lại.'
      });
    }

    const nowTs = Date.now();
    const userAgent = (req.headers['user-agent'] || 'Unknown').toString().slice(0, 120);
    const ip = req.ip || req.connection?.remoteAddress || '';

    // Ghi nhật ký đăng nhập vào hồ sơ bảo mật cá nhân (giữ 15 lần gần nhất) & đồng bộ emailVerified
    try {
      const histSnap = await db.ref(`users/${decoded.uid}/securityHistory`).once('value');
      const existing = Object.entries(histSnap.val() || {})
        .map(([k, v]) => ({ k, ...v }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      if (existing.length >= 14) {
        const toDel = existing.slice(14);
        await Promise.all(toDel.map(x => db.ref(`users/${decoded.uid}/securityHistory/${x.k}`).remove()));
      }
      await db.ref(`users/${decoded.uid}/securityHistory`).push({
        action: 'Đăng nhập thành công',
        ip,
        device: userAgent,
        timestamp: nowTs
      });
      await db.ref(`users/${decoded.uid}`).update({ lastLoginAt: nowTs, emailVerified });
    } catch {}

    req.session.user = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified,
      role: userData.role,
      fullName: userData.fullName,
      nickname: userData.nickname || '',
      classRole: userData.classRole || '',
      classId: userData.classId || '',
      avatar: userData.avatar || '',
      banner: userData.banner || '',
      wallpaper: userData.wallpaper || '',
      wallpaperDim: typeof userData.wallpaperDim === 'number' ? userData.wallpaperDim : 28,
      bio: userData.bio || '',
      themeColor: userData.themeColor || '',
      themeSong: userData.themeSong && userData.themeSong.url ? userData.themeSong : null,
      sessionIssuedAt: nowTs
    };

    if (rememberMe) {
      req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 ngày
    } else {
      req.session.cookie.maxAge = 24 * 60 * 60 * 1000; // 1 ngày
    }

    res.json({ success: true, user: req.session.user });
  } catch (err) {
    res.status(401).json({ success: false, message: 'Token không hợp lệ: ' + err.message });
  }
});

// Lấy thông tin session hiện tại
router.get('/me', async (req, res) => {
  if (req.session.user) {
    try {
      const fbUser = await getAuth().getUser(req.session.user.uid).catch(() => null);
      if (fbUser) {
        const verified = Boolean(fbUser.emailVerified);
        if (req.session.user.emailVerified !== verified) {
          req.session.user.emailVerified = verified;
          await getDB().ref(`users/${req.session.user.uid}/emailVerified`).set(verified).catch(() => {});
        }
      }
    } catch {}
    res.json({ success: true, user: req.session.user });
  } else {
    res.status(401).json({ success: false, message: 'Chưa đăng nhập' });
  }
});

// Đồng bộ trạng thái xác minh email sau khi người dùng xác nhận trong hộp thư
router.post('/sync-email-verified', async (req, res) => {
  try {
    const auth = getAuth();
    const db = getDB();
    let uid = req.session?.user?.uid || '';
    let emailVerified = false;

    if (req.body?.idToken) {
      const decoded = await auth.verifyIdToken(req.body.idToken);
      uid = decoded.uid;
      emailVerified = Boolean(decoded.email_verified);
    } else if (uid) {
      const fbUser = await auth.getUser(uid);
      emailVerified = Boolean(fbUser.emailVerified);
    } else {
      return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
    }

    await db.ref(`users/${uid}/emailVerified`).set(emailVerified);
    if (emailVerified) {
      await db.ref(`users/${uid}/securityHistory`).push({
        action: 'Xác minh địa chỉ email thành công',
        ip: req.ip || '',
        device: (req.headers['user-agent'] || '').toString().slice(0, 120),
        timestamp: Date.now()
      }).catch(() => {});
    }
    if (req.session?.user && req.session.user.uid === uid) {
      req.session.user.emailVerified = emailVerified;
    }
    res.json({ success: true, emailVerified });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Đăng xuất
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị (Bảo mật tài khoản 1.3.0)
router.post('/revoke-sessions', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  const uid = req.session.user.uid;
  try {
    const auth = getAuth();
    const db = getDB();
    const nowTs = Date.now();
    await auth.revokeRefreshTokens(uid);
    await db.ref(`users/${uid}/tokensValidAfter`).set(nowTs);
    await db.ref(`users/${uid}/securityHistory`).push({
      action: 'Đăng xuất khỏi tất cả thiết bị',
      ip: req.ip || '',
      device: (req.headers['user-agent'] || '').toString().slice(0, 120),
      timestamp: nowTs
    });
    req.session.destroy(() => {});
    res.json({ success: true, message: 'Đã thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị!' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
