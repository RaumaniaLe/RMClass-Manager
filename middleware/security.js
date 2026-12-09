// middleware/security.js — Tăng cường bảo mật: Rate limit, sanitize, path-injection guard

const rateBuckets = new Map();

// Dọn bộ nhớ rate limit định kỳ mỗi 10 phút
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateBuckets.entries()) {
    if (entry.resetAt <= now) rateBuckets.delete(key);
  }
}, 10 * 60 * 1000).unref();

function createRateLimiter({ windowMs = 60000, max = 60, message = 'Thao tác quá nhanh, vui lòng thử lại sau!' } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const key = `${req.baseUrl || ''}:${ip}`;
    const now = Date.now();
    let entry = rateBuckets.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 1, resetAt: now + windowMs };
      rateBuckets.set(key, entry);
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ success: false, message });
    }
    next();
  };
}

// Chặn ký tự nguy hiểm trong key Firebase Realtime Database (., $, #, [, ], /)
function isValidKey(val) {
  if (typeof val !== 'string' || !val.trim()) return false;
  if (val.length > 128) return false;
  return !/[.$#\[\]\/\\]/.test(val);
}

function sanitizeMediaValue(val, { allowEmoji = false, presetRe = null, maxUrlLen = 700, maxDataLen = 680000 } = {}) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (allowEmoji && trimmed.length <= 12 && !/[<>'"`]/.test(trimmed)) return trimmed;
  if (presetRe && presetRe.test(trimmed)) return trimmed;
  if (/^https:\/\/[^\s<>"'`]+$/i.test(trimmed) && trimmed.length <= maxUrlLen) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= maxDataLen) {
    return trimmed;
  }
  return null;
}

// Làm sạch avatar URL để chống XSS (chỉ cho phép emoji, https:// hoặc ảnh base64 hợp lệ)
function sanitizeAvatar(val) {
  return sanitizeMediaValue(val, { allowEmoji: true, maxUrlLen: 500, maxDataLen: 200000 });
}

// Làm sạch ảnh đăng lên Forum (cho phép https:// hoặc base64 ảnh tối đa ~650KB)
function sanitizeForumImage(val) {
  return sanitizeMediaValue(val, { maxUrlLen: 700, maxDataLen: 680000 });
}

// Làm sạch ảnh banner tài khoản (cho phép preset, https:// hoặc base64 tối đa ~650KB)
function sanitizeBanner(val) {
  return sanitizeMediaValue(val, {
    presetRe: /^preset:banner-[a-z0-9-]{2,30}$/,
    maxUrlLen: 700,
    maxDataLen: 680000
  });
}

// Làm sạch wallpaper app cá nhân (cho phép preset, https:// hoặc base64 tối đa ~900KB)
function sanitizeWallpaper(val) {
  return sanitizeMediaValue(val, {
    presetRe: /^preset:wp-[a-z0-9-]{2,30}$/,
    maxUrlLen: 700,
    maxDataLen: 950000
  });
}

// Chuẩn hóa & xác thực link nhạc HTTPS (YouTube hoặc audio trực tiếp)
function parseMusicSourceUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  const u = new URL(s);
  if (u.protocol !== 'https:') {
    throw new Error('Link nhạc phải bắt đầu bằng https:// an toàn!');
  }
  let youtubeId = '';
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    youtubeId = u.pathname.replace('/', '').split('/')[0];
  } else if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (u.pathname === '/watch') youtubeId = u.searchParams.get('v') || '';
    else if (u.pathname.startsWith('/embed/') || u.pathname.startsWith('/shorts/')) {
      youtubeId = u.pathname.split('/')[2] || '';
    }
  }
  if (youtubeId && /^[a-zA-Z0-9_-]{6,20}$/.test(youtubeId)) {
    return { url: u.toString(), kind: 'youtube', youtubeId };
  }
  return { url: u.toString(), kind: 'audio', youtubeId: '' };
}

// Làm sạch cấu hình nhạc chủ đề cá nhân cho mỗi tài khoản
function sanitizeThemeSong(raw) {
  if (!raw || (typeof raw === 'object' && !String(raw.url || '').trim())) {
    return { cleared: true, value: null };
  }
  if (typeof raw !== 'object') {
    return { error: 'Dữ liệu nhạc chủ đề không hợp lệ!' };
  }
  try {
    const parsed = parseMusicSourceUrl(raw.url);
    const title = String(raw.title || '').trim().slice(0, 120) || 'Nhạc chủ đề cá nhân';
    const artist = String(raw.artist || '').trim().slice(0, 80);
    return {
      cleared: false,
      value: {
        title,
        artist,
        url: parsed.url,
        kind: parsed.kind,
        youtubeId: parsed.youtubeId
      }
    };
  } catch (err) {
    return { error: err?.message || 'Link nhạc chủ đề phải là URL https:// (YouTube hoặc file âm thanh) hợp lệ!' };
  }
}

// Middleware kiểm tra các params :classId, :uid, :groupId, :subjectId...
function validateParams(...paramNames) {
  return (req, res, next) => {
    for (const name of paramNames) {
      if (req.params[name] !== undefined && !isValidKey(req.params[name])) {
        return res.status(400).json({ success: false, message: `Tham số ${name} không hợp lệ!` });
      }
    }
    next();
  };
}

module.exports = {
  createRateLimiter,
  isValidKey,
  sanitizeAvatar,
  sanitizeForumImage,
  sanitizeBanner,
  sanitizeWallpaper,
  parseMusicSourceUrl,
  sanitizeThemeSong,
  validateParams
};
