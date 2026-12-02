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

// Đăng nhập (có lưu đăng nhập)
async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const rememberEl = document.getElementById('login-remember');
  const rememberMe = rememberEl ? rememberEl.checked : true;
  const errEl = document.getElementById('login-error');
  errEl.style.display = 'none';

  if (!email || !password) {
    errEl.textContent = '⚠️ Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }

  try {
    if (!firebaseAuth) {
      errEl.textContent = '⚠️ Hệ thống đang kết nối Firebase, vui lòng thử lại sau vài giây!';
      errEl.style.display = 'flex'; return;
    }

    const persistence = rememberMe
      ? firebase.auth.Auth.Persistence.LOCAL
      : firebase.auth.Auth.Persistence.SESSION;
    await firebaseAuth.setPersistence(persistence);

    const cred = await firebaseAuth.signInWithEmailAndPassword(email, password);
    const idToken = await cred.user.getIdToken();

    const res = await fetch('/api/auth/verify-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, rememberMe })
    });

    const data = await res.json();
    if (data.success) {
      localStorage.setItem('rememberLogin', rememberMe ? '1' : '0');
      currentUser = data.user;
      await onUserLoggedIn(data.user);
    } else {
      errEl.textContent = '❌ ' + data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    let msg = '❌ Đăng nhập thất bại! Kiểm tra lại email hoặc mật khẩu.';
    if (err.code === 'auth/user-not-found') msg = '❌ Email không tồn tại!';
    if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') msg = '❌ Email hoặc mật khẩu không đúng!';
    if (err.code === 'auth/user-disabled') msg = '🔒 Tài khoản này đã bị Admin tạm khóa!';
    if (err.code === 'auth/invalid-email') msg = '❌ Email không hợp lệ!';
    if (err.code === 'auth/too-many-requests') msg = '❌ Quá nhiều lần thử! Vui lòng thử lại sau.';
    errEl.textContent = msg;
    errEl.style.display = 'flex';
  }
}

// Đăng ký học sinh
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
    errEl.textContent = '⚠️ Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }
  if (!termsChecked) {
    errEl.textContent = '⚠️ Vui lòng đồng ý với Điều khoản người dùng & Chính sách sử dụng!';
    errEl.style.display = 'flex'; return;
  }
  if (password.length < 6) {
    errEl.textContent = '⚠️ Mật khẩu phải ít nhất 6 ký tự!';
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
      sucEl.textContent = '✅ Đăng ký thành công! Bạn có thể đăng nhập ngay.';
      sucEl.style.display = 'flex';
      document.getElementById('reg-name').value = '';
      document.getElementById('reg-code').value = '';
      document.getElementById('reg-email').value = '';
      document.getElementById('reg-password').value = '';
    } else {
      errEl.textContent = '❌ ' + data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    errEl.textContent = '❌ Lỗi kết nối server!';
    errEl.style.display = 'flex';
  }
}

// Đăng ký Giáo viên
async function handleTeacherRegister() {
  const fullName = document.getElementById('teacher-name').value.trim();
  const email = document.getElementById('teacher-email').value.trim();
  const password = document.getElementById('teacher-password').value;
  const teacherSecret = document.getElementById('teacher-secret').value;
  const errEl = document.getElementById('teacher-error');
  const sucEl = document.getElementById('teacher-success');
  errEl.style.display = 'none'; sucEl.style.display = 'none';

  if (!fullName || !email || !password || !teacherSecret) {
    errEl.textContent = '⚠️ Vui lòng nhập đầy đủ thông tin!';
    errEl.style.display = 'flex'; return;
  }
  if (password.length < 6) {
    errEl.textContent = '⚠️ Mật khẩu phải ít nhất 6 ký tự!';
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
      sucEl.textContent = '✅ Tạo tài khoản Giáo viên thành công! Bạn có thể đăng nhập ngay.';
      sucEl.style.display = 'flex';
      document.getElementById('teacher-name').value = '';
      document.getElementById('teacher-email').value = '';
      document.getElementById('teacher-password').value = '';
      document.getElementById('teacher-secret').value = '';
    } else {
      errEl.textContent = '❌ ' + data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    errEl.textContent = '❌ Lỗi kết nối server!';
    errEl.style.display = 'flex';
  }
}

// Đăng ký Admin
async function handleAdminRegister() {
  const fullName = document.getElementById('admin-name').value.trim();
  const email = document.getElementById('admin-email').value.trim();
  const password = document.getElementById('admin-password').value;
  const adminSecret = document.getElementById('admin-secret').value;
  const errEl = document.getElementById('admin-error');
  const sucEl = document.getElementById('admin-success');
  errEl.style.display = 'none'; sucEl.style.display = 'none';

  if (!fullName || !email || !password || !adminSecret) {
    errEl.textContent = '⚠️ Vui lòng nhập đầy đủ thông tin!';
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
      sucEl.textContent = '✅ Tạo tài khoản Admin thành công!';
      sucEl.style.display = 'flex';
      document.getElementById('admin-name').value = '';
      document.getElementById('admin-email').value = '';
      document.getElementById('admin-password').value = '';
      document.getElementById('admin-secret').value = '';
    } else {
      errEl.textContent = '❌ ' + data.message;
      errEl.style.display = 'flex';
    }
  } catch (err) {
    errEl.textContent = '❌ Lỗi kết nối server!';
    errEl.style.display = 'flex';
  }
}

// Đăng xuất
async function handleLogout() {
  try {
    if (firebaseAuth) await firebaseAuth.signOut();
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('rememberLogin');
    currentUser = null;
    navigateTo('auth');
    updateNavbar(null);
    showToast('Đã đăng xuất thành công!', 'success');
  } catch (err) {
    showToast('Lỗi đăng xuất: ' + err.message, 'error');
  }
}

// Kiểm tra session khi load trang (tự động khôi phục từ Firebase Auth đã lưu)
async function checkSession() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.user) {
        currentUser = data.user;
        return data.user;
      }
    }
  } catch {}

  // Nếu session server hết hạn nhưng Firebase client vẫn lưu đăng nhập -> tự khôi phục
  if (firebaseAuth) {
    const fbUser = await new Promise((resolve) => {
      const unsub = firebaseAuth.onAuthStateChanged(u => {
        unsub();
        resolve(u);
      });
    });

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
            return data.user;
          }
        }
      } catch (err) {
        console.error('Auto-login recovery failed:', err);
      }
    }
  }

  return null;
}
