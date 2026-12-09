const express = require('express');
const router = express.Router();
const { getDB, getAuth } = require('../middleware/firebase');
const { verifyPrivilegedSecret } = require('../middleware/secretGuard');
const { validateParams } = require('../middleware/security');

// Middleware kiểm tra admin tối cao
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Chỉ Admin mới có quyền thực hiện thao tác này!' });
  }
  next();
}

// Middleware kiểm tra Modder hoặc Admin (Modder có nhiều quyền hơn Giáo viên nhưng dưới Admin)
function requireModOrAdmin(req, res, next) {
  if (!req.session.user || !['admin', 'modder'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Yêu cầu quyền Modder hoặc Admin!' });
  }
  next();
}

async function logAdminAudit(db, sessionUser, action, targetUid = '', detail = '') {
  try {
    if (!db || !sessionUser) return;
    const ref = db.ref('adminAuditLogs').push();
    await ref.set({
      id: ref.key,
      actorUid: sessionUser.uid,
      actorName: sessionUser.fullName || sessionUser.email || 'Admin',
      actorRole: sessionUser.role,
      action,
      targetUid: targetUid || '',
      detail: String(detail || '').slice(0, 300),
      timestamp: Date.now()
    });
  } catch {}
}

// Middleware kiểm tra admin, modder hoặc giáo viên
function requireStaff(req, res, next) {
  if (!req.session.user || !['admin', 'modder', 'teacher'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, message: 'Bạn không có quyền truy cập!' });
  }
  next();
}

// Lấy danh sách tất cả users (Admin, Modder & Giáo viên - lọc thông tin nhạy cảm)
router.get('/users', requireStaff, async (req, res) => {
  try {
    const db = getDB();
    const auth = getAuth();
    const [snap, authRes] = await Promise.all([
      db.ref('users').once('value'),
      (async () => {
        const map = {};
        try {
          let token = undefined;
          do {
            const page = await auth.listUsers(1000, token);
            for (const fb of page.users || []) {
              map[fb.uid] = Boolean(fb.emailVerified);
            }
            token = page.pageToken;
          } while (token);
        } catch {}
        return map;
      })()
    ]);
    const raw = snap.val() || {};
    const isCurrentAdmin = req.session.user.role === 'admin';
    const sanitized = {};

    for (const [uid, u] of Object.entries(raw)) {
      const verified = Object.prototype.hasOwnProperty.call(authRes, uid)
        ? authRes[uid]
        : Boolean(u.emailVerified);
      sanitized[uid] = {
        uid: u.uid || uid,
        fullName: u.fullName || '',
        studentCode: u.studentCode || '',
        role: u.role || 'student',
        classRole: u.classRole || '',
        classId: u.classId || '',
        nickname: u.nickname || '',
        avatar: u.avatar || '',
        banner: u.banner || '',
        bio: u.bio || '',
        themeSong: u.themeSong && u.themeSong.url ? u.themeSong : null,
        ...(uid === req.session.user.uid ? {
          wallpaper: u.wallpaper || '',
          wallpaperDim: typeof u.wallpaperDim === 'number' ? u.wallpaperDim : 28
        } : {}),
        disabled: Boolean(u.disabled),
        lockReason: u.lockReason || '',
        emailVerified: verified,
        lastLoginAt: u.lastLoginAt || null,
        tokensValidAfter: u.tokensValidAfter || null,
        createdAt: u.createdAt || null,
        // Chỉ Admin thấy email của các Admin; Modder/Giáo viên không thấy email Admin
        email: isCurrentAdmin ? (u.email || '') : (u.role === 'admin' ? '***' : (u.email || ''))
      };
    }

    res.json({ success: true, users: sanitized });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật thông tin học sinh theo lớp (Modder không được phép chỉnh trong mục Tài khoản; chỉ Admin toàn quyền)
router.put('/users/:uid', requireStaff, validateParams('uid'), async (req, res) => {
  const { uid } = req.params;
  const raw = req.body || {};
  const updates = {};

  if (typeof raw.fullName === 'string' && raw.fullName.trim()) {
    updates.fullName = raw.fullName.trim().slice(0, 80);
  }
  if (typeof raw.nickname === 'string') {
    updates.nickname = raw.nickname.trim().slice(0, 50);
  }
  if (typeof raw.studentCode === 'string') {
    updates.studentCode = raw.studentCode.trim().slice(0, 30);
  }
  if (['admin', 'modder'].includes(req.session.user.role) && typeof raw.classRole === 'string') {
    updates.classRole = raw.classRole.trim().slice(0, 40);
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: 'Không có thông tin hợp lệ để cập nhật!' });
  }

  try {
    const db = getDB();
    const auth = getAuth();
    const targetSnap = await db.ref(`users/${uid}/role`).once('value');
    const targetRole = targetSnap.val() || 'student';
    if (req.session.user.role !== 'admin' && targetRole !== 'student') {
      return res.status(403).json({ success: false, message: 'Chỉ Admin mới có quyền chỉnh sửa tài khoản ngoài phạm vi học sinh!' });
    }
    if (req.session.user.role === 'modder' && raw._fromAccountsTab) {
      return res.status(403).json({ success: false, message: 'Modder không được phép chỉnh sửa trong mục Tài khoản!' });
    }

    if (updates.fullName) {
      try {
        await auth.updateUser(uid, { displayName: updates.fullName });
      } catch (authErr) {
        if (authErr?.code !== 'auth/user-not-found') throw authErr;
      }
    }

    await db.ref(`users/${uid}`).update(updates);

    if (req.session.user.uid === uid) {
      if (updates.fullName !== undefined) req.session.user.fullName = updates.fullName;
      if (updates.nickname !== undefined) req.session.user.nickname = updates.nickname;
      if (updates.classRole !== undefined) req.session.user.classRole = updates.classRole;
    }

    res.json({ success: true, updates });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đổi tên tài khoản bất kỳ (CHỈ ADMIN — Account patch 1.1.1)
router.put('/users/:uid/name', requireAdmin, validateParams('uid'), async (req, res) => {
  const { uid } = req.params;
  const rawName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
  if (!rawName) {
    return res.status(400).json({ success: false, message: 'Tên tài khoản mới không được để trống!' });
  }
  const cleanName = rawName.slice(0, 80);

  try {
    const db = getDB();
    const auth = getAuth();
    const userSnap = await db.ref(`users/${uid}`).once('value');
    if (!userSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản!' });
    }

    try {
      await auth.updateUser(uid, { displayName: cleanName });
    } catch (authErr) {
      if (authErr?.code !== 'auth/user-not-found') throw authErr;
    }

    await db.ref(`users/${uid}/fullName`).set(cleanName);
    if (req.session.user.uid === uid) {
      req.session.user.fullName = cleanName;
    }
    await logAdminAudit(db, req.session.user, 'RENAME_USER', uid, `Đổi tên thành "${cleanName}"`);

    res.json({ success: true, fullName: cleanName });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tạo nhanh tài khoản từ trang Quản lý Admin (CHỈ ADMIN — 1.3.0)
router.post('/users/create', requireAdmin, async (req, res) => {
  const { email, password, fullName, studentCode, role, classId } = req.body || {};
  const cleanEmail = (email || '').toString().trim();
  const cleanName = (fullName || '').toString().trim().slice(0, 80);
  const targetRole = ['student', 'teacher', 'modder'].includes(role) ? role : 'student';

  if (!cleanEmail || !cleanName || !password || String(password).length < 6) {
    return res.status(400).json({ success: false, message: 'Nhập đầy đủ Họ tên, Email và Mật khẩu (>= 6 ký tự)!' });
  }

  try {
    const auth = getAuth();
    const db = getDB();
    const userRecord = await auth.createUser({
      email: cleanEmail,
      password: String(password),
      displayName: cleanName
    });
    if (targetRole !== 'student') {
      await auth.setCustomUserClaims(userRecord.uid, { role: targetRole });
    }

    const userObj = {
      uid: userRecord.uid,
      email: cleanEmail,
      fullName: cleanName,
      studentCode: (studentCode || '').toString().trim().slice(0, 30),
      role: targetRole,
      nickname: '',
      classId: '',
      createdAt: Date.now()
    };

    if (classId && typeof classId === 'string') {
      const clsSnap = await db.ref(`classes/${classId}/id`).once('value');
      if (clsSnap.exists()) {
        userObj.classId = classId;
        await db.ref(`classes/${classId}/students/${userRecord.uid}`).set({
          uid: userRecord.uid,
          joinedAt: Date.now(),
          groupId: null
        });
      }
    }

    await db.ref(`users/${userRecord.uid}`).set(userObj);
    await logAdminAudit(db, req.session.user, 'CREATE_USER', userRecord.uid, `Tạo TK ${targetRole}: ${cleanName} (${cleanEmail})`);

    res.json({ success: true, user: userObj });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Xem thông tin bảo mật & nhật ký đăng nhập của 1 tài khoản (Admin/Modder)
router.get('/users/:uid/security', requireModOrAdmin, validateParams('uid'), async (req, res) => {
  const { uid } = req.params;
  try {
    const db = getDB();
    const auth = getAuth();
    const uSnap = await db.ref(`users/${uid}`).once('value');
    if (!uSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản!' });
    }
    const uData = uSnap.val();
    if (req.session.user.role !== 'admin' && ['admin', 'modder'].includes(uData.role)) {
      return res.status(403).json({ success: false, message: 'Modder không được xem chi tiết bảo mật của Admin hoặc Modder!' });
    }
    const fbUser = await auth.getUser(uid).catch(() => null);
    const history = Object.values(uData.securityHistory || {})
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 15);
    res.json({
      success: true,
      security: {
        emailVerified: Boolean(fbUser?.emailVerified),
        lastLoginAt: uData.lastLoginAt || null,
        tokensValidAfter: uData.tokensValidAfter || null,
        lockReason: uData.lockReason || '',
        history
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thu hồi phiên đăng nhập / ép đăng xuất mọi thiết bị của 1 user (CHỈ ADMIN)
router.post('/users/:uid/revoke-sessions', requireAdmin, validateParams('uid'), async (req, res) => {
  const { uid } = req.params;
  try {
    const db = getDB();
    const auth = getAuth();
    const nowTs = Date.now();
    await auth.revokeRefreshTokens(uid);
    await db.ref(`users/${uid}/tokensValidAfter`).set(nowTs);
    await db.ref(`users/${uid}/securityHistory`).push({
      action: `Quản trị viên (${req.session.user.fullName || 'Admin'}) thu hồi phiên đăng nhập`,
      timestamp: nowTs
    });
    await logAdminAudit(db, req.session.user, 'REVOKE_SESSIONS', uid, 'Ép đăng xuất toàn bộ thiết bị');
    res.json({ success: true, tokensValidAfter: nowTs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Bật/Tắt xác minh Email thủ công cho tài khoản (CHỈ ADMIN)
router.put('/users/:uid/email-verified', requireAdmin, validateParams('uid'), async (req, res) => {
  const { uid } = req.params;
  const verified = Boolean(req.body?.verified);
  try {
    const db = getDB();
    const auth = getAuth();
    const uSnap = await db.ref(`users/${uid}`).once('value');
    if (!uSnap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản!' });
    }
    await auth.updateUser(uid, { emailVerified: verified });
    await db.ref(`users/${uid}/emailVerified`).set(verified);
    await logAdminAudit(db, req.session.user, verified ? 'VERIFY_EMAIL' : 'UNVERIFY_EMAIL', uid, verified ? 'Xác minh email tài khoản' : 'Gỡ xác minh email tài khoản');
    res.json({ success: true, emailVerified: verified });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tạo liên kết xác minh Email gửi trực tiếp cho người dùng (CHỈ ADMIN)
router.post('/users/:uid/verification-link', requireAdmin, validateParams('uid'), async (req, res) => {
  const { uid } = req.params;
  try {
    const db = getDB();
    const auth = getAuth();
    const uSnap = await db.ref(`users/${uid}`).once('value');
    const uData = uSnap.val();
    if (!uData?.email) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy email của tài khoản!' });
    }
    const link = await auth.generateEmailVerificationLink(uData.email);
    await logAdminAudit(db, req.session.user, 'GENERATE_VERIFY_LINK', uid, `Tạo link xác minh cho ${uData.email}`);
    res.json({ success: true, link, email: uData.email });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

async function cleanupUserReferences(db, uid) {
  try {
    const [clsSnap, logsSnap, pinSnap] = await Promise.all([
      db.ref('classes').once('value'),
      db.ref('weeklyGradeLogs').once('value'),
      db.ref('pinnedHonors').once('value')
    ]);
    const tasks = [];
    for (const [cid, cls] of Object.entries(clsSnap.val() || {})) {
      if (cls?.students?.[uid]) {
        tasks.push(db.ref(`classes/${cid}/students/${uid}`).remove());
      }
      for (const [gid, grp] of Object.entries(cls?.groups || {})) {
        if (grp?.members?.[uid]) {
          tasks.push(db.ref(`classes/${cid}/groups/${gid}/members/${uid}`).remove());
        }
      }
      if (cls?.seating && typeof cls.seating === 'object') {
        for (const [slotKey, slotVal] of Object.entries(cls.seating)) {
          const assignedUid = typeof slotVal === 'string' ? slotVal : slotVal?.uid;
          if (assignedUid === uid) {
            tasks.push(db.ref(`classes/${cid}/seating/${slotKey}`).remove());
          }
        }
      }
    }
    for (const [cid, weeks] of Object.entries(logsSnap.val() || {})) {
      for (const [wk, stuLogs] of Object.entries(weeks || {})) {
        if (stuLogs?.[uid]) {
          tasks.push(db.ref(`weeklyGradeLogs/${cid}/${wk}/${uid}`).remove());
        }
      }
    }
    for (const [pid, pin] of Object.entries(pinSnap.val() || {})) {
      if (pin?.uid === uid) {
        tasks.push(db.ref(`pinnedHonors/${pid}`).remove());
      }
    }
    if (tasks.length > 0) await Promise.all(tasks);
  } catch {}
}

// Xóa user (CHỈ ADMIN — trừ chính mình; Modder không được phép chỉnh trong mục Tài khoản)
router.delete('/users/:uid', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  if (uid === req.session.user.uid) {
    return res.status(400).json({ success: false, message: 'Không thể tự xóa tài khoản của chính mình!' });
  }
  try {
    const db = getDB();
    const auth = getAuth();
    const targetSnap = await db.ref(`users/${uid}/role`).once('value');
    const targetRole = targetSnap.val() || 'student';
    await auth.deleteUser(uid).catch(err => {
      if (err?.code !== 'auth/user-not-found') throw err;
    });
    await db.ref(`users/${uid}`).remove();
    await cleanupUserReferences(db, uid);
    await logAdminAudit(db, req.session.user, 'DELETE_USER', uid, `Xóa tài khoản (role: ${targetRole})`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đặt lại mật khẩu tài khoản (CHỈ ADMIN)
router.put('/users/:uid/password', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự!' });
  }
  try {
    const db = getDB();
    const auth = getAuth();
    await auth.updateUser(uid, { password: newPassword });
    await logAdminAudit(db, req.session.user, 'RESET_PASSWORD', uid, 'Đặt lại mật khẩu tài khoản');
    res.json({ success: true, message: 'Đã đặt lại mật khẩu thành công!' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Khóa / Mở khóa tài khoản (CHỈ ADMIN)
router.put('/users/:uid/status', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const { disabled, lockReason } = req.body;
  if (uid === req.session.user.uid) {
    return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản của chính mình!' });
  }
  try {
    const auth = getAuth();
    const db = getDB();
    const isDisabled = Boolean(disabled);
    const reason = isDisabled && typeof lockReason === 'string' ? lockReason.trim().slice(0, 160) : '';
    await auth.updateUser(uid, { disabled: isDisabled });
    await db.ref(`users/${uid}`).update({ disabled: isDisabled, lockReason: reason });
    await logAdminAudit(db, req.session.user, isDisabled ? 'LOCK_USER' : 'UNLOCK_USER', uid, reason || (isDisabled ? 'Khóa tài khoản' : 'Mở khóa tài khoản'));
    res.json({ success: true, lockReason: reason });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Gán vai trò tài khoản (CHỈ ADMIN trong Tools Admin - bỏ vai trò admin, thay bằng modder/teacher/student)
router.put('/users/:uid/role', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const { role } = req.body;
  if (!['student', 'teacher', 'modder'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Vai trò gán quyền chỉ hỗ trợ: Học sinh, Giáo viên hoặc Modder!' });
  }
  if (uid === req.session.user.uid) {
    return res.status(400).json({ success: false, message: 'Không thể tự thay đổi quyền của chính mình!' });
  }
  try {
    const auth = getAuth();
    const db = getDB();
    const targetSnap = await db.ref(`users/${uid}/role`).once('value');
    if (targetSnap.val() === 'admin') {
      return res.status(403).json({ success: false, message: 'Không thể thay đổi vai trò của tài khoản Admin gốc!' });
    }
    await auth.setCustomUserClaims(uid, { role });
    await db.ref(`users/${uid}/role`).set(role);
    await logAdminAudit(db, req.session.user, 'ASSIGN_ROLE', uid, `Gán vai trò: ${role}`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tạo môn học (Modder & Admin)
router.post('/subjects', requireModOrAdmin, async (req, res) => {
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

// Xóa môn học (Modder & Admin)
router.delete('/subjects/:id', requireModOrAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`subjects/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Khởi tạo môn học mặc định (chạy 1 lần - Modder & Admin)
router.post('/init-subjects', requireModOrAdmin, async (req, res) => {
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

// ===== TOOLS TOÀN QUYỀN CHO ADMIN =====

// Đọc cấu hình hệ thống
router.get('/settings', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  try {
    const db = getDB();
    const snap = await db.ref('settings').once('value');
    const raw = snap.val() || {};
    let maintenanceMode = raw.maintenanceMode === true;
    let maintenanceEndAt = Number(raw.maintenanceEndAt || 0) || null;
    if (maintenanceMode && raw.maintenanceAutoDisable === true && maintenanceEndAt && Date.now() >= maintenanceEndAt) {
      maintenanceMode = false;
      maintenanceEndAt = null;
      await db.ref('settings').update({ maintenanceMode: false, maintenanceEndAt: null }).catch(() => {});
    }
    const settings = {
      allowStudentGradeInput: true,
      lockChat: false,
      lockForum: false,
      lockPrivilegedRegister: false,
      requireEmailVerification: false,
      maintenanceMode,
      maintenanceEndAt,
      maintenanceAutoDisable: raw.maintenanceAutoDisable === true,
      maintenanceMessage: raw.maintenanceMessage || '',
      ...raw,
      maintenanceMode,
      maintenanceEndAt
    };
    res.json({ success: true, settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Cập nhật cấu hình hệ thống + bộ đếm thời gian bảo trì (chỉ Admin)
router.put('/settings', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    const payload = { ...(req.body || {}) };
    if (typeof payload.maintenanceDurationMinutes === 'number' && !Number.isNaN(payload.maintenanceDurationMinutes)) {
      const mins = Math.max(1, Math.min(10080, Math.round(payload.maintenanceDurationMinutes)));
      payload.maintenanceMode = true;
      payload.maintenanceEndAt = Date.now() + mins * 60000;
      delete payload.maintenanceDurationMinutes;
    } else if (payload.extendMaintenanceMinutes && !Number.isNaN(Number(payload.extendMaintenanceMinutes))) {
      const addMs = Math.max(1, Math.min(1440, Math.round(Number(payload.extendMaintenanceMinutes)))) * 60000;
      const curEndSnap = await db.ref('settings/maintenanceEndAt').once('value');
      const baseTs = Math.max(Date.now(), Number(curEndSnap.val() || 0));
      payload.maintenanceMode = true;
      payload.maintenanceEndAt = baseTs + addMs;
      delete payload.extendMaintenanceMinutes;
    } else if (payload.maintenanceMode === false && payload.maintenanceEndAt === undefined) {
      payload.maintenanceEndAt = null;
    }
    if (typeof payload.maintenanceMessage === 'string') {
      payload.maintenanceMessage = payload.maintenanceMessage.trim().slice(0, 260);
    }

    await db.ref('settings').update(payload);
    const snap = await db.ref('settings').once('value');
    await logAdminAudit(db, req.session.user, 'UPDATE_SETTINGS', '', JSON.stringify(payload));
    res.json({ success: true, settings: snap.val() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thống kê tổng quan & quét dữ liệu mồ côi (CHỈ ADMIN)
router.get('/system-stats', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    const [uSnap, cSnap, gSnap, wgSnap, pinSnap] = await Promise.all([
      db.ref('users').once('value'),
      db.ref('classes').once('value'),
      db.ref('grades').once('value'),
      db.ref('weeklyGradeLogs').once('value'),
      db.ref('pinnedHonors').once('value')
    ]);
    const users = uSnap.val() || {};
    const validUids = new Set(Object.keys(users));
    const userList = Object.values(users);
    let orphanCount = 0;

    for (const cls of Object.values(cSnap.val() || {})) {
      for (const uid of Object.keys(cls?.students || {})) if (!validUids.has(uid)) orphanCount++;
      for (const grp of Object.values(cls?.groups || {})) {
        for (const uid of Object.keys(grp?.members || {})) if (!validUids.has(uid)) orphanCount++;
      }
      for (const slotVal of Object.values(cls?.seating || {})) {
        const uid = typeof slotVal === 'string' ? slotVal : slotVal?.uid;
        if (uid && !validUids.has(uid)) orphanCount++;
      }
    }
    for (const stuMap of Object.values(gSnap.val() || {})) {
      for (const uid of Object.keys(stuMap || {})) if (!validUids.has(uid)) orphanCount++;
    }
    for (const wks of Object.values(wgSnap.val() || {})) {
      for (const stuMap of Object.values(wks || {})) {
        for (const uid of Object.keys(stuMap || {})) if (!validUids.has(uid)) orphanCount++;
      }
    }
    for (const pin of Object.values(pinSnap.val() || {})) {
      if (pin?.uid && !validUids.has(pin.uid)) orphanCount++;
    }

    res.json({
      success: true,
      stats: {
        totalUsers: userList.length,
        verifiedUsers: userList.filter(u => u.emailVerified).length,
        unverifiedUsers: userList.filter(u => !u.emailVerified).length,
        lockedUsers: userList.filter(u => u.disabled).length,
        totalClasses: Object.keys(cSnap.val() || {}).length,
        orphanReferences: orphanCount
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Dọn sạch tham chiếu UID mồ côi toàn hệ thống (CHỈ ADMIN)
router.post('/cleanup-orphans', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    const [uSnap, cSnap, gSnap, wgSnap, pinSnap] = await Promise.all([
      db.ref('users').once('value'),
      db.ref('classes').once('value'),
      db.ref('grades').once('value'),
      db.ref('weeklyGradeLogs').once('value'),
      db.ref('pinnedHonors').once('value')
    ]);
    const validUids = new Set(Object.keys(uSnap.val() || {}));
    const removals = [];

    for (const [cid, cls] of Object.entries(cSnap.val() || {})) {
      for (const uid of Object.keys(cls?.students || {})) {
        if (!validUids.has(uid)) removals.push(db.ref(`classes/${cid}/students/${uid}`).remove());
      }
      for (const [gid, grp] of Object.entries(cls?.groups || {})) {
        for (const uid of Object.keys(grp?.members || {})) {
          if (!validUids.has(uid)) removals.push(db.ref(`classes/${cid}/groups/${gid}/members/${uid}`).remove());
        }
      }
      for (const [slotKey, slotVal] of Object.entries(cls?.seating || {})) {
        const uid = typeof slotVal === 'string' ? slotVal : slotVal?.uid;
        if (uid && !validUids.has(uid)) removals.push(db.ref(`classes/${cid}/seating/${slotKey}`).remove());
      }
    }
    for (const [cid, stuMap] of Object.entries(gSnap.val() || {})) {
      for (const uid of Object.keys(stuMap || {})) {
        if (!validUids.has(uid)) removals.push(db.ref(`grades/${cid}/${uid}`).remove());
      }
    }
    for (const [cid, wks] of Object.entries(wgSnap.val() || {})) {
      for (const [wk, stuMap] of Object.entries(wks || {})) {
        for (const uid of Object.keys(stuMap || {})) {
          if (!validUids.has(uid)) removals.push(db.ref(`weeklyGradeLogs/${cid}/${wk}/${uid}`).remove());
        }
      }
    }
    for (const [pid, pin] of Object.entries(pinSnap.val() || {})) {
      if (pin?.uid && !validUids.has(pin.uid)) removals.push(db.ref(`pinnedHonors/${pid}`).remove());
    }

    if (removals.length > 0) await Promise.all(removals);
    await logAdminAudit(db, req.session.user, 'CLEANUP_ORPHANS', '', `Dọn ${removals.length} tham chiếu UID mồ côi`);
    res.json({ success: true, cleaned: removals.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Sao lưu toàn bộ dữ liệu (chỉ Admin)
router.get('/backup', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('/').once('value');
    res.json({ success: true, exportedAt: Date.now(), data: snap.val() || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa toàn bộ điểm của 1 lớp (chỉ Admin)
router.delete('/class-grades/:classId', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`grades/${req.params.classId}`).remove();
    await db.ref(`weeklyGradeLogs/${req.params.classId}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Reset điểm trật tự của 1 tuần (Modder & Admin)
router.delete('/conduct/:classId/:weekKey', requireModOrAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`conduct/${req.params.classId}/${req.params.weekKey}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa toàn bộ tin nhắn chat của lớp (Modder & Admin)
router.delete('/chat/:classId', requireModOrAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`chat/${req.params.classId}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Lấy danh sách Update Log (tất cả user đã đăng nhập)
router.get('/update-logs', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập!' });
  }
  try {
    const db = getDB();
    const snap = await db.ref('updateLogs').once('value');
    const customLogs = Object.values(snap.val() || {})
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ success: true, logs: customLogs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xem nhật ký cảnh báo bảo mật (Modder & Admin)
router.get('/security-logs', requireModOrAdmin, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('securityLogs').limitToLast(60).once('value');
    const logs = Object.values(snap.val() || {}).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa nhật ký cảnh báo bảo mật cũ (chỉ Admin)
router.delete('/security-logs', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    await db.ref('securityLogs').remove();
    await logAdminAudit(db, req.session.user, 'CLEAR_SECURITY_LOGS', '', 'Dọn nhật ký cảnh báo bảo mật');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xử lý hàng loạt tài khoản (CHỈ ADMIN: khóa/mở khóa/thu hồi phiên/xác minh email/gán lớp/gán vai trò)
router.post('/users/bulk-action', requireAdmin, async (req, res) => {
  const { uids, action, lockReason, classId, role } = req.body || {};
  const validActions = ['lock', 'unlock', 'revoke', 'verify', 'unverify', 'assign-class', 'assign-role'];
  if (!Array.isArray(uids) || uids.length === 0 || !validActions.includes(action)) {
    return res.status(400).json({ success: false, message: 'Danh sách tài khoản hoặc thao tác hàng loạt không hợp lệ!' });
  }
  if (action === 'assign-role' && !['student', 'teacher', 'modder'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Vai trò hàng loạt không hợp lệ!' });
  }

  const targetUids = [...new Set(uids.map(String))].slice(0, 100);
  const myUid = req.session.user.uid;
  const reason = typeof lockReason === 'string' ? lockReason.trim().slice(0, 160) : '';

  try {
    const db = getDB();
    const auth = getAuth();
    const [snap, clsExistsSnap] = await Promise.all([
      db.ref('users').once('value'),
      action === 'assign-class' && classId ? db.ref(`classes/${classId}/id`).once('value') : Promise.resolve(null)
    ]);
    if (action === 'assign-class' && classId && !clsExistsSnap?.exists()) {
      return res.status(404).json({ success: false, message: 'Lớp được chọn không tồn tại!' });
    }
    const allUsers = snap.val() || {};

    let affected = 0;
    let skipped = 0;
    const nowTs = Date.now();

    for (const uid of targetUids) {
      const target = allUsers[uid];
      if (!target || uid === myUid) {
        skipped++;
        continue;
      }
      if (action === 'assign-role' && target.role === 'admin') {
        skipped++;
        continue;
      }

      try {
        if (action === 'lock' || action === 'unlock') {
          const disabled = action === 'lock';
          await auth.updateUser(uid, { disabled });
          await db.ref(`users/${uid}`).update({ disabled, lockReason: disabled ? reason : '' });
        } else if (action === 'revoke') {
          await auth.revokeRefreshTokens(uid);
          await db.ref(`users/${uid}/tokensValidAfter`).set(nowTs);
          await db.ref(`users/${uid}/securityHistory`).push({
            action: `Quản trị viên (${req.session.user.fullName || 'Admin'}) thu hồi phiên hàng loạt`,
            timestamp: nowTs
          });
        } else if (action === 'verify' || action === 'unverify') {
          const verified = action === 'verify';
          await auth.updateUser(uid, { emailVerified: verified });
          await db.ref(`users/${uid}/emailVerified`).set(verified);
        } else if (action === 'assign-class') {
          const oldCid = target.classId;
          if (oldCid && oldCid !== classId) {
            await db.ref(`classes/${oldCid}/students/${uid}`).remove();
          }
          if (classId) {
            await db.ref(`classes/${classId}/students/${uid}`).set({ uid, joinedAt: nowTs, groupId: null });
          }
          await db.ref(`users/${uid}/classId`).set(classId || '');
        } else if (action === 'assign-role') {
          await auth.setCustomUserClaims(uid, { role });
          await db.ref(`users/${uid}/role`).set(role);
        }
        affected++;
      } catch {
        skipped++;
      }
    }

    const actionMap = {
      lock: 'BULK_LOCK',
      unlock: 'BULK_UNLOCK',
      revoke: 'BULK_REVOKE',
      verify: 'BULK_VERIFY',
      unverify: 'BULK_UNVERIFY',
      'assign-class': 'BULK_ASSIGN_CLASS',
      'assign-role': 'BULK_ASSIGN_ROLE'
    };
    await logAdminAudit(db, req.session.user, actionMap[action], '', `Thao tác hàng loạt trên ${affected} tài khoản (bỏ qua ${skipped})${reason ? ` — ${reason}` : ''}`);
    res.json({ success: true, affected, skipped });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xem nhật ký thao tác quản trị (chỉ Admin - 1.3.0)
router.get('/audit-logs', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    const snap = await db.ref('adminAuditLogs').limitToLast(80).once('value');
    const logs = Object.values(snap.val() || {}).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xác thực mã Master cấp 3 cho thao tác nhạy cảm (chỉ Admin)
router.post('/verify-master', requireAdmin, async (req, res) => {
  const { masterSecret } = req.body;
  const db = getDB();
  const check = await verifyPrivilegedSecret({
    db,
    req,
    scope: 'master',
    candidateSecret: masterSecret,
    email: req.session.user.email
  });
  if (!check.ok) {
    return res.status(check.status || 403).json({ success: false, message: check.message });
  }
  res.json({ success: true });
});

// Thêm Update Log mới kèm chủ đề (chỉ Admin)
router.post('/update-logs', requireAdmin, async (req, res) => {
  const { version, topic, changes } = req.body;
  if (!version || !topic || !changes) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ phiên bản, chủ đề và nội dung cập nhật!' });
  }
  try {
    const db = getDB();
    const ref = db.ref('updateLogs').push();
    const item = {
      id: ref.key,
      version: version.trim().slice(0, 40),
      topic: topic.trim().slice(0, 120),
      changes: changes.trim().slice(0, 2000),
      authorName: req.session.user.fullName || 'Admin',
      createdAt: Date.now()
    };
    await ref.set(item);
    res.json({ success: true, log: item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
