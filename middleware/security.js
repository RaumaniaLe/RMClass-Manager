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

// Làm sạch avatar URL để chống XSS (chỉ cho phép emoji, https:// hoặc ảnh base64 hợp lệ)
function sanitizeAvatar(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 12 && !/[<>'"`]/.test(trimmed)) return trimmed; // Emoji
  if (/^https:\/\/[^\s<>"'`]+$/i.test(trimmed) && trimmed.length <= 500) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 200000) {
    return trimmed;
  }
  return null; // Không hợp lệ
}

// Làm sạch ảnh đăng lên Forum (cho phép https:// hoặc base64 ảnh tối đa ~650KB)
function sanitizeForumImage(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^https:\/\/[^\s<>"'`]+$/i.test(trimmed) && trimmed.length <= 700) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 680000) {
    return trimmed;
  }
  return null;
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
  validateParams
};
