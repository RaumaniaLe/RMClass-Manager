// middleware/secretGuard.js — Bảo mật 3 lớp cho các mã đặc quyền (Admin, Giáo viên, Master)
// Lớp 1: HMAC-SHA256 (Pepper) + PBKDF2-SHA512 (120.000 vòng + Salt) + crypto.timingSafeEqual (không lưu mã gốc)
// Lớp 2: Anti-Brute-Force Lockout (khóa 15 phút nếu sai >= 5 lần) + Độ trễ chống dò (jitter delay)
// Lớp 3: Privilege Gate (khóa/mở cổng tạo TK đặc quyền từ Admin) + Security Audit Log lên Firebase

const crypto = require('crypto');

const DEFAULT_PEPPER = 'RMClass::RaumaniaLe^::Layer3::2026';

// Chỉ lưu mã băm một chiều (Salt:PBKDF2-HMAC), tuyệt đối không lưu mã gốc dạng chữ rõ
const SEALED_HASHES = Object.freeze({
  admin: '62915957f8373adc6e6e78653caf457b:7dea7bcfd63a528444a9d134519179b2e0ee8346bab54cf40c26658757cd123d80e506ead790b153dcff66faadac3b80d45b73085d029c80e53fab6804631025',
  teacher: '71b566953c83852925ab3a02cb50fdce:120a4a20eb60b3773ebe6f86d0b0035d673cc8dcc49f0ce6848a2d128e6ba0a865ccfcc9dec47658dc37e9584a21312f3e514bfe9fdeea58623df2273707e1f1',
  master: '22f04df2a8387d80198cf1ee4792d327:a160b818f9e84eab34d4b97aae3697f9826dfebdb70445072d4d203a3112bdc2b19e36b73b4d35b63e8e5b406a43301e827980ad27b256e1f9e5d0ec17d52233'
});

const failedAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 phút

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of failedAttempts.entries()) {
    if (v.resetAt <= now && (!v.lockedUntil || v.lockedUntil <= now)) {
      failedAttempts.delete(k);
    }
  }
}, 10 * 60 * 1000).unref();

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function deriveSecretHash(rawSecret, salt, pepper = DEFAULT_PEPPER) {
  const hmac = crypto.createHmac('sha256', pepper).update(String(rawSecret)).digest('hex');
  return crypto.pbkdf2Sync(hmac, salt, 120000, 64, 'sha512').toString('hex');
}

function safeCompareHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function verifyAgainstEnvOrSealed(scope, candidate) {
  if (typeof candidate !== 'string' || !candidate) return false;

  const upper = scope.toUpperCase();
  const envPlain = process.env[`${upper}_SECRET`];
  const envHash = process.env[`${upper}_SECRET_HASH`];
  const customPepper = process.env.SECURITY_PEPPER || DEFAULT_PEPPER;

  // Nếu cấu hình biến môi trường dạng plain trên server riêng -> băm tạm thời và so sánh hằng thời gian
  if (envPlain) {
    const tmpSalt = 'env-salt';
    const expected = deriveSecretHash(envPlain, tmpSalt, customPepper);
    const actual = deriveSecretHash(candidate, tmpSalt, customPepper);
    return safeCompareHex(actual, expected);
  }

  // Nếu cấu hình hash trên .env hoặc dùng hash niêm phong mặc định
  const packed = envHash || SEALED_HASHES[scope];
  if (!packed || !packed.includes(':')) return false;
  const [salt, storedHash] = packed.split(':');
  const actualHash = deriveSecretHash(candidate, salt, envHash ? customPepper : DEFAULT_PEPPER);
  return safeCompareHex(actualHash, storedHash);
}

async function recordSecurityAudit(db, payload) {
  try {
    if (!db) return;
    const ref = db.ref('securityLogs').push();
    await ref.set({
      id: ref.key,
      ...payload,
      timestamp: Date.now()
    });
  } catch {}
}

/**
 * Xác thực mã đặc quyền qua 3 lớp bảo mật.
 * @returns {{ ok: boolean, status?: number, message?: string }}
 */
async function verifyPrivilegedSecret({ db, req, scope, candidateSecret, email }) {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const lockKey = `${scope}:${ip}`;
  const now = Date.now();
  const record = failedAttempts.get(lockKey);

  // Lớp 2a: Kiểm tra IP có đang bị khóa do nhập sai nhiều lần không
  if (record && record.lockedUntil && record.lockedUntil > now) {
    const minsLeft = Math.ceil((record.lockedUntil - now) / 60000);
    return {
      ok: false,
      status: 429,
      message: `Tạm khóa xác thực do nhập sai nhiều lần. Vui lòng thử lại sau ${minsLeft} phút!`
    };
  }

  // Lớp 3a: Kiểm tra cổng đăng ký đặc quyền có đang bị Admin khóa không
  try {
    if (db && scope !== 'master') {
      const gateSnap = await db.ref('settings/lockPrivilegedRegister').once('value');
      if (gateSnap.val() === true) {
        await recordSecurityAudit(db, {
          scope,
          ip,
          email: email || '',
          result: 'BLOCKED_BY_GATE',
          detail: 'Cổng đăng ký đặc quyền đang bị Admin khóa'
        });
        return {
          ok: false,
          status: 403,
          message: 'Cổng tạo tài khoản đặc quyền hiện đang được Admin khóa bảo mật!'
        };
      }
    }
  } catch {}

  // Lớp 1: So sánh mã băm HMAC-PBKDF2 hằng thời gian
  const isMatch = verifyAgainstEnvOrSealed(scope, candidateSecret);

  if (!isMatch) {
    // Lớp 2b: Chèn jitter delay chống rà quét + đếm số lần sai
    await sleep(180 + Math.floor(Math.random() * 140));
    const current = (record && record.resetAt > now) ? record : { count: 0, resetAt: now + LOCK_DURATION_MS };
    current.count += 1;
    if (current.count >= MAX_ATTEMPTS) {
      current.lockedUntil = now + LOCK_DURATION_MS;
    }
    failedAttempts.set(lockKey, current);

    // Lớp 3b: Ghi nhật ký cảnh báo bảo mật
    await recordSecurityAudit(db, {
      scope,
      ip,
      email: email || '',
      result: current.lockedUntil ? 'LOCKED_OUT' : 'INVALID_SECRET',
      attempts: current.count
    });

    return {
      ok: false,
      status: 403,
      message: current.lockedUntil
        ? 'Nhập sai quá nhiều lần! Địa chỉ này đã bị tạm khóa 15 phút.'
        : 'Mã xác thực không hợp lệ!'
    };
  }

  // Thành công -> xóa bộ đếm sai + ghi audit log
  failedAttempts.delete(lockKey);
  await recordSecurityAudit(db, {
    scope,
    ip,
    email: email || '',
    result: 'SUCCESS'
  });

  return { ok: true };
}

module.exports = {
  verifyPrivilegedSecret,
  deriveSecretHash
};
