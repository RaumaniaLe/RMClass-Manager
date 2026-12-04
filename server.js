require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const bodyParser = require('body-parser');
const { getDB } = require('./middleware/firebase');
const { createRateLimiter } = require('./middleware/security');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers nâng cao
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Rate limit tổng cho toàn bộ API
app.use('/api', createRateLimiter({
  windowMs: 60 * 1000,
  max: 240,
  message: 'Hệ thống đang nhận quá nhiều yêu cầu từ địa chỉ của bạn. Vui lòng thử lại sau!'
}));

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '1mb' }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'diem-lop-hoc-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000 // Mặc định tối đa 30 ngày
  }
}));

// Kiểm tra tài khoản bị Admin khóa ngay cả khi vẫn còn session cookie
app.use('/api', async (req, res, next) => {
  if (req.session?.user?.uid && !req.path.startsWith('/auth/logout') && !req.path.startsWith('/firebase-config')) {
    try {
      const snap = await getDB().ref(`users/${req.session.user.uid}/disabled`).once('value');
      if (snap.val() === true) {
        req.session.destroy(() => {});
        return res.status(403).json({ success: false, message: 'Tài khoản của bạn đã bị Admin tạm khóa!' });
      }
    } catch {}
  }
  next();
});

// Routes
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const classRoutes = require('./routes/class');
const gradeRoutes = require('./routes/grades');
const userRoutes = require('./routes/user');
const conductRoutes = require('./routes/conduct');
const announcementRoutes = require('./routes/announcements');
const chatRoutes = require('./routes/chat');
const forumRoutes = require('./routes/forum');

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/class', classRoutes);
app.use('/api/grades', gradeRoutes);
app.use('/api/user', userRoutes);
app.use('/api/conduct', conductRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/forum', forumRoutes);

// Health check endpoint (dùng cho công cụ Sửa lỗi nhanh)
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    version: 'Pre-release 1.1.0',
    timestamp: Date.now()
  });
});

// Firebase config endpoint (public)
app.get('/api/firebase-config', (req, res) => {
  res.json({
    apiKey: process.env.FIREBASE_API_KEY,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    databaseURL: process.env.FIREBASE_DATABASE_URL,
    projectId: process.env.FIREBASE_PROJECT_ID,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.FIREBASE_APP_ID
  });
});

// 404 cho các API không tồn tại
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'Không tìm thấy API endpoint (404)!' });
});

// Trang chính
app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Trang 404 khi truy cập sai đường dẫn
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

app.listen(PORT, () => {
  console.log(`🏫 Server đang chạy tại http://localhost:${PORT}`);
});
