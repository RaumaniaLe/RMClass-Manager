// auth.js — Xử lý đăng nhập, đăng ký (HS, Giáo viên, Admin), lưu đăng nhập

let currentUser = null;

// Toggle hiển thị mật khẩu
function togglePass(id) {
  const inp = document.getElementById(id);
  const btn = inp.nextElementSibling;
  if (inp.type === 'password') {
    inp.type = 'text';
    btn.innerHTML = '<i class="fas fa-eye-slash"></i>';
  } else {
    inp.type = 'password';
    btn.innerHTML = '<i class="fas fa-eye"></i>';
  }
}

// Chuyển tab auth
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(f => f.classList.add('hidden'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.remove('hidden');
    });
  });
});

let windowPendingVerifyUser = null;

async function handlePendingVerificationSend() {
  try {
    const u = windowPendingVerifyUser || firebaseAuth?.currentUser;
    if (!u) {
      showToast('Vui lòng bấm Đăng nhập trước rồi chọn Gửi lại email xác minh!', 'warning');
      return;
    }
    await u.sendEmailVerification();
    showToast(`Đã gửi link xác minh tới ${u.email}! Hãy kiểm tra Hộp thư đến (và mục Spam) rồi bấm link trong email.`, 'success', 6000);
  } catch (err) {
    showToast('Không thể gửi email xác minh: ' + (err.message || err.code || ''), 'error');
  }
}

async function sendVerificationEmailClient(fbUserArg = null) {
  try {
    const u = fbUserArg || firebaseAuth?.currentUser;
    if (!u) {
      showToast('Phiên Firebase chưa sẵn sàng. Bạn hãy đăng xuất rồi đăng nhập lại hoặc nhờ Admin gửi link!', 'warning');
      return;
    }
    await u.sendEmailVerification();
    showToast(`Đã gửi email xác minh tới ${u.email}! Mở hộp thư (hoặc thư rác) và bấm liên kết xác nhận.`, 'success', 6000);
  } catch (err) {
    let msg = err.message || 'Gửi email xác minh thất bại!';
    if (err.code === 'auth/too-many-requests') msg = 'Bạn vừa yêu cầu gửi quá nhanh, vui lòng đợi 1–2 phút rồi thử lại!';
    showToast(msg, 'error');
  }
}

async function syncMyEmailVerificationStatus() {
  try {
    const u = firebaseAuth?.currentUser || windowPendingVerifyUser;
    let idToken = '';
    if (u) {
      await u.reload();
      idToken = await u.getIdToken(true);
    }
    const res = await apiCall('/api/auth/sync-email-verified', 'POST', idToken ? { idToken } : {});
    if (res.success && res.emailVerified) {
      if (currentUser) {
        currentUser.emailVerified = true;
        if (allUsers[currentUser.uid]) allUsers[currentUser.uid].emailVerified = true;
      }
      showToast('Xác minh Email thành công! Tài khoản đã được đánh dấu hợp lệ.', 'success');
      if (typeof renderEmailVerificationBanner === 'function') renderEmailVerificationBanner();
      if (typeof loadAccountSecurityActivity === 'function' && document.getElementById('settings-security-activity')) {
        loadAccountSecurityActivity();
      }
      if (typeof updateAccountSettingsVerifyBadge === 'function') updateAccountSettingsVerifyBadge(true);
      return true;
    } else if (res.success) {
      showToast('Email vẫn chưa được xác nhận. Hãy mở mail từ Firebase và bấm liên kết rồi kiểm tra lại!', 'warning', 5000);
    } else {
      showToast('Lỗi: ' + (res.message || 'Không kiểm tra được!'), 'error');
    }
  } catch (err) {
    showToast('Lỗi kiểm tra trạng thái email: ' + (err.message || ''), 'error');
  }
  return false;
}

function formatFirebaseAuthError(err) {
  const rawCode = String(err?.code || '');
  let rawMsg = String(err?.message || '');

  // Firebase v9.23+ đôi khi gói JSON lỗi REST vào trong auth/internal-error
  if (rawMsg.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg);
      if (parsed?.error?.message) rawMsg = String(parsed.error.message);
    } catch {}
  }
  const upperMsg = rawMsg.toUpperCase();

  if (rawCode === 'auth/user-not-found') return 'Email này chưa được đăng ký trong hệ thống!';
  if (
    rawCode === 'auth/wrong-password' ||
    rawCode === 'auth/invalid-credential' ||
    rawCode === 'auth/invalid-login-credentials' ||
    upperMsg.includes('INVALID_LOGIN_CREDENTIALS') ||
    upperMsg.includes('INVALID_PASSWORD') ||
    upperMsg.includes('EMAIL_NOT_FOUND')
  ) {
    return 'Email hoặc mật khẩu không đúng! Hãy kiểm tra lại hoặc bấm "Quên mật khẩu?".';
  }
  if (rawCode === 'auth/user-disabled' || upperMsg.includes('USER_DISABLED')) return 'Tài khoản này đã bị Admin tạm khóa!';
  if (rawCode === 'auth/invalid-email') return 'Địa chỉ email không hợp lệ!';
  if (rawCode === 'auth/too-many-requests') return 'Thử đăng nhập sai quá nhiều lần! Vui lòng đợi vài phút rồi thử lại.';
  if (
    rawCode === 'auth/invalid-api-key' ||
    rawCode === 'auth/api-key-not-valid' ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID')
  ) {
    return 'Cấu hình Firebase API Key của server chưa hợp lệ (kiểm tra file .env khi chạy localhost, hoặc mở bản web chính https://rmclass-manager-production.up.railway.app/).';
  }
  if (rawCode === 'auth/unauthorized-domain') {
    return 'Tên miền hiện tại chưa được cấp phép trong Firebase Authentication → Authorized domains.';
  }
  if (rawCode === 'auth/operation-not-allowed') {
    return 'Phương thức đăng nhập Email/Mật khẩu chưa được bật trên Firebase Console.';
  }
  if (rawCode === 'auth/network-request-failed') {
    return 'Không kết nối được tới máy chủ Firebase. Kiểm tra Internet rồi thử lại!';
  }
  return `Đăng nhập thất bại${rawCode ? ` (${rawCode})` : ''}: ${rawMsg || 'Vui lòng thử lại!'}`;
}

async function handleForgotPassword() {
  const email = (document.getElementById('login-email')?.value || '').trim();
  const errEl = document.getElementById('login-error');
  if (!email) {
    if (errEl) {
      errEl.textContent = 'Hãy nhập Email của bạn vào ô bên trên rồi bấm "Quên mật khẩu?".';
      errEl.style.display = 'flex';
    }
    document.getElementById('login-email')?.focus();
    return;
  }
  try {
    if (!firebaseAuth && typeof initFirebaseClient === 'function') {
      await initFirebaseClient();
    }
    if (!firebaseAuth) throw new Error(firebaseInitError || 'Firebase chưa sẵn sàng!');
    await firebaseAuth.sendPasswordResetEmail(email);
    if (errEl) errEl.style.display = 'none';
    showToast(`Đã gửi email đặt lại mật khẩu tới ${email}! Hãy mở hộp thư (hoặc thư rác Spam).`, 'success', 6000);
  } catch (err) {
    const msg = formatFirebaseAuthError(err);
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'flex';
    }
  }
}

async function completeFirebaseLoginWithCreds(email, password, rememberMe, errEl, opts = {}) {
  const { sucEl = null, forceRefreshToken = false, isAfterRegister = false } = opts || {};
  if (window.firebaseReadyPromise) {
    await window.firebaseReadyPromise;
  }
  if (!firebaseAuth && typeof initFirebaseClient === 'function') {
    await initFirebaseClient();
  }
  if (!firebaseAuth) {
    const msg = (typeof firebaseInitError !== 'undefined' && firebaseInitError)
      ? firebaseInitError
      : 'Hệ thống đang kết nối Firebase, vui lòng thử lại sau vài giây!';
    if (errEl) { errEl.textContent = msg; errEl.style.display = 'flex'; }
    return false;
  }

  const persistence = rememberMe
    ? firebase.auth.Auth.Persistence.LOCAL
    : firebase.auth.Auth.Persistence.SESSION;
  await firebaseAuth.setPersistence(persistence);

  const cred = await firebaseAuth.signInWithEmailAndPassword(email, password);
  const idToken = await cred.user.getIdToken(Boolean(forceRefreshToken));

  const res = await fetch('/api/auth/verify-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, rememberMe })
  });

  const rawText = await res.text();
  let data = {};
  try { data = JSON.parse(rawText); } catch {}
  if (!res.ok && !data.message) {
    if (errEl) {
      errEl.textContent = `Lỗi máy chủ xác thực (HTTP ${res.status}). Kiểm tra cấu hình Firebase Admin trong .env!`;
      errEl.style.display = 'flex';
    }
    return false;
  }

  if (data.success) {
    windowPendingVerifyUser = null;
    localStorage.setItem('rememberLogin', rememberMe ? '1' : '0');
    currentUser = data.user;
    if (isAfterRegister && typeof showToast === 'function') {
      showToast('Đăng ký tài khoản và đăng nhập thành công!', 'success');
    }
    await onUserLoggedIn(data.user);
    return true;
  } else if (data.code === 'EMAIL_NOT_VERIFIED') {
    windowPendingVerifyUser = cred.user;
    if (sucEl) sucEl.style.display = 'none';
    if (errEl) {
      errEl.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:8px;width:100%">
          <span>${isAfterRegister ? 'Tạo tài khoản thành công! ' : ''}${data.message}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn-primary btn-sm" onclick="handlePendingVerificationSend()"><i class="fas fa-envelope"></i> Gửi email xác minh</button>
            <button type="button" class="btn-success btn-sm" onclick="syncMyEmailVerificationStatus().then(ok => { if(ok) location.reload(); })"><i class="fas fa-sync"></i> Đã xác minh — Đăng nhập</button>
          </div>
        </div>
      `;
      errEl.style.display = 'flex';
    }
    return false;
  } else {
    if (sucEl && isAfterRegister) {
      sucEl.textContent = 'Đăng ký thành công! Bạn có thể đăng nhập lại sau.';
      sucEl.style.display = 'flex';
    }
    if (errEl) {
      errEl.textContent = data.message || 'Đăng nhập thất bại!';
      errEl.style.display = 'flex';
    }
    return false;
  }
}

// Đăng nhập (có lưu đăng nhập)
async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const rememberEl = document.getElementById('login-remember');
  const rememberMe = rememberEl ? rememberEl.checked : true;
  const errEl = document.getElementById('login-error');
  errEl.style.display = 'none';

  if (!email || !password) {
    errEl.textContent = 'Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }

  try {
    await completeFirebaseLoginWithCreds(email, password, rememberMe, errEl);
  } catch (err) {
    errEl.textContent = formatFirebaseAuthError(err);
    errEl.style.display = 'flex';
  }
}

// Đăng ký học sinh (tạo xong tự động đăng nhập luôn)
async function handleRegister() {
  const fullName = document.getElementById('reg-name').value.trim();
  const studentCode = document.getElementById('reg-code').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const termsChecked = document.getElementById('reg-terms')?.checked;
  const errEl = document.getElementById('reg-error');
  const sucEl = document.getElementById('reg-success');
  errEl.style.display = 'none'; sucEl.style.display = 'none';

  if (!fullName || !email || !password) {
    errEl.textContent = 'Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }
  if (!termsChecked) {
    errEl.textContent = 'Vui lòng đồng ý với Chính sách Riêng tư & Điều khoản Dịch vụ!';
    errEl.style.display = 'flex'; return;
  }
  if (password.length < 6) {
    errEl.textContent = 'Mật khẩu phải ít nhất 6 ký tự!';
    errEl.style.display = 'flex'; return;
  }

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName, studentCode })
    });
    const data = await res.json();
    if (data.success) {
      sucEl.textContent = 'Đăng ký thành công! Đang tự động đăng nhập...';
      sucEl.style.display = 'flex';
      document.getElementById('reg-name').value = '';
      document.getElementById('reg-code').value = '';
      document.getElementById('reg-email').value = '';
      document.getElementById('reg-password').value = '';
      try {
        await completeFirebaseLoginWithCreds(email, password, true, errEl, {
          sucEl,
          forceRefreshToken: true,
          isAfterRegister: true
        });
      } catch (loginErr) {
        sucEl.textContent = 'Đăng ký thành công! Hãy chuyển sang tab Đăng nhập để vào lớp.';
        errEl.textContent = formatFirebaseAuthError(loginErr);
        errEl.style.display = 'flex';
      }
    } else {
      errEl.textContent = data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    errEl.textContent = 'Lỗi kết nối server!';
    errEl.style.display = 'flex';
  }
}

// Đăng ký Giáo viên (tạo xong tự động đăng nhập luôn)
async function handleTeacherRegister() {
  const fullName = document.getElementById('teacher-name').value.trim();
  const email = document.getElementById('teacher-email').value.trim();
  const password = document.getElementById('teacher-password').value;
  const teacherSecret = document.getElementById('teacher-secret').value;
  const errEl = document.getElementById('teacher-error');
  const sucEl = document.getElementById('teacher-success');
  errEl.style.display = 'none'; sucEl.style.display = 'none';

  if (!fullName || !email || !password || !teacherSecret) {
    errEl.textContent = 'Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }
  if (password.length < 6) {
    errEl.textContent = 'Mật khẩu phải ít nhất 6 ký tự!';
    errEl.style.display = 'flex'; return;
  }

  try {
    const res = await fetch('/api/auth/register-teacher', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName, teacherSecret })
    });
    const data = await res.json();
    if (data.success) {
      sucEl.textContent = 'Tạo tài khoản Giáo viên thành công! Đang tự động đăng nhập...';
      sucEl.style.display = 'flex';
      document.getElementById('teacher-name').value = '';
      document.getElementById('teacher-email').value = '';
      document.getElementById('teacher-password').value = '';
      document.getElementById('teacher-secret').value = '';
      try {
        await completeFirebaseLoginWithCreds(email, password, true, errEl, {
          sucEl,
          forceRefreshToken: true,
          isAfterRegister: true
        });
      } catch (loginErr) {
        sucEl.textContent = 'Tạo tài khoản Giáo viên thành công! Vui lòng đăng nhập.';
        errEl.textContent = formatFirebaseAuthError(loginErr);
        errEl.style.display = 'flex';
      }
    } else {
      errEl.textContent = data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    errEl.textContent = 'Lỗi kết nối server!';
    errEl.style.display = 'flex';
  }
}

// Đăng ký Admin (tạo xong tự động đăng nhập luôn)
async function handleAdminRegister() {
  const fullName = document.getElementById('admin-name').value.trim();
  const email = document.getElementById('admin-email').value.trim();
  const password = document.getElementById('admin-password').value;
  const adminSecret = document.getElementById('admin-secret').value;
  const errEl = document.getElementById('admin-error');
  const sucEl = document.getElementById('admin-success');
  errEl.style.display = 'none'; sucEl.style.display = 'none';

  if (!fullName || !email || !password || !adminSecret) {
    errEl.textContent = 'Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }

  try {
    const res = await fetch('/api/auth/register-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName, adminSecret })
    });
    const data = await res.json();
    if (data.success) {
      sucEl.textContent = 'Tạo tài khoản Admin thành công! Đang tự động đăng nhập...';
      sucEl.style.display = 'flex';
      document.getElementById('admin-name').value = '';
      document.getElementById('admin-email').value = '';
      document.getElementById('admin-password').value = '';
      document.getElementById('admin-secret').value = '';
      try {
        await completeFirebaseLoginWithCreds(email, password, true, errEl, {
          sucEl,
          forceRefreshToken: true,
          isAfterRegister: true
        });
      } catch (loginErr) {
        sucEl.textContent = 'Tạo tài khoản Admin thành công! Vui lòng đăng nhập.';
        errEl.textContent = formatFirebaseAuthError(loginErr);
        errEl.style.display = 'flex';
      }
    } else {
      errEl.textContent = data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    errEl.textContent = 'Lỗi kết nối server!';
    errEl.style.display = 'flex';
  }
}

// Đăng xuất
async function handleLogout() {
  const prevUid = currentUser?.uid || '';
  try {
    if (firebaseAuth) await firebaseAuth.signOut();
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('rememberLogin');
    if (window.RMClassOffline && prevUid) {
      window.RMClassOffline.clearUserData(prevUid);
    }
    currentUser = null;
    if (typeof applyPersonalWallpaper === 'function') applyPersonalWallpaper(null);
    if (typeof closeFloatingMusicPlayer === 'function') closeFloatingMusicPlayer();
    if (typeof closeRobertAiDrawer === 'function') closeRobertAiDrawer();
    if (typeof resetRobertAiConversation === 'function') resetRobertAiConversation();
    navigateTo('auth');
    updateNavbar(null);
    if (typeof applySystemSettingsUI === 'function') applySystemSettingsUI();
    showToast('Đã đăng xuất thành công!', 'success');
  } catch (err) {
    if (window.RMClassOffline && prevUid) {
      window.RMClassOffline.clearUserData(prevUid);
    }
    currentUser = null;
    if (typeof applyPersonalWallpaper === 'function') applyPersonalWallpaper(null);
    navigateTo('auth');
    updateNavbar(null);
    showToast('Đã đăng xuất (cục bộ)!', 'info');
  }
}

// Kiểm tra session khi load trang (tự động khôi phục từ Firebase Auth hoặc chế độ Offline)
async function checkSession() {
  let networkFailed = false;
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.user) {
        currentUser = data.user;
        if (window.RMClassOffline) window.RMClassOffline.saveUserSession(data.user);
        return data.user;
      }
    } else if (res.status === 503) {
      networkFailed = true;
    }
  } catch {
    networkFailed = true;
  }

  // Nếu session server hết hạn nhưng Firebase client vẫn lưu đăng nhập -> tự khôi phục
  if (firebaseAuth && (!navigator || navigator.onLine !== false)) {
    const fbUser = await Promise.race([
      new Promise((resolve) => {
        const unsub = firebaseAuth.onAuthStateChanged(u => {
          unsub();
          resolve(u);
        });
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), 2500))
    ]);

    if (fbUser) {
      try {
        const idToken = await fbUser.getIdToken();
        const rememberMe = localStorage.getItem('rememberLogin') !== '0';
        const res = await fetch('/api/auth/verify-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken, rememberMe })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user) {
            currentUser = data.user;
            if (window.RMClassOffline) window.RMClassOffline.saveUserSession(data.user);
            return data.user;
          }
        }
      } catch (err) {
        networkFailed = true;
        console.error('Auto-login recovery failed:', err);
      }
    }
  }

  // Chế độ chạy Offline cho Web/App: khôi phục phiên đọc cục bộ nếu được bật trong cấu hình
  if ((networkFailed || (typeof navigator !== 'undefined' && navigator.onLine === false)) && window.RMClassOffline) {
    const offlineUser = window.RMClassOffline.getRestorableOfflineUser();
    if (offlineUser) {
      currentUser = offlineUser;
      return offlineUser;
    }
  }

  return null;
}
