const { getAuth, getDB } = require('../middleware/firebase');
const express = require('express');
const router = express.Router();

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
      createdAt: Date.now()
    });

    res.json({ success: true, uid: userRecord.uid });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Đăng ký tài khoản Admin (cần mật khẩu đặc biệt)
router.post('/register-admin', async (req, res) => {
  const { email, password, fullName, adminSecret } = req.body;
  
  if (adminSecret !== 'VuBinhDepTrai') {
    return res.status(403).json({ success: false, message: 'Mật khẩu xác thực admin không đúng!' });
  }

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
      role: 'admin',
      nickname: '',
      createdAt: Date.now()
    });

    // Set custom claim cho admin
    await auth.setCustomUserClaims(userRecord.uid, { role: 'admin' });

    res.json({ success: true, uid: userRecord.uid, message: 'Tạo tài khoản admin thành công!' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Đăng ký tài khoản Giáo viên (cần mật khẩu đặc biệt)
router.post('/register-teacher', async (req, res) => {
  const { email, password, fullName, teacherSecret } = req.body;

  if (teacherSecret !== 'TKGiaovien@') {
    return res.status(403).json({ success: false, message: 'Mật khẩu xác thực giáo viên không đúng!' });
  }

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
      role: 'teacher',
      nickname: '',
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

    req.session.user = {
      uid: decoded.uid,
      email: decoded.email,
      role: userData.role,
      fullName: userData.fullName,
      classRole: userData.classRole || '',
      classId: userData.classId || '',
      avatar: userData.avatar || '',
      bio: userData.bio || '',
      themeColor: userData.themeColor || ''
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
router.get('/me', (req, res) => {
  if (req.session.user) {
    res.json({ success: true, user: req.session.user });
  } else {
    res.status(401).json({ success: false, message: 'Chưa đăng nhập' });
  }
});

// Đăng xuất
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

module.exports = router;
