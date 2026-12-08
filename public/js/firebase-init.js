// firebase-init.js — Lấy config từ server và khởi tạo Firebase

let firebaseApp, firebaseAuth, firebaseDb;
let firebaseInitError = '';

async function initFirebaseClient() {
  const res = await fetch('/api/firebase-config');
  const config = await res.json();
  if (!config || config.configured === false || !config.apiKey || /^your[-_]/i.test(config.apiKey)) {
    firebaseInitError = 'Server chưa cấu hình khóa Firebase hợp lệ (.env). Hãy kiểm tra file .env nếu chạy localhost, hoặc mở bản web chính https://rmclass-manager-production.up.railway.app/.';
    throw new Error(firebaseInitError);
  }

  firebaseApp = firebase.apps?.length ? firebase.app() : firebase.initializeApp(config);
  firebaseAuth = firebase.auth();
  firebaseDb = firebase.database();
  firebaseInitError = '';
  return { auth: firebaseAuth, db: firebaseDb };
}

// Khởi tạo ngay khi load
window.firebaseReadyPromise = (async () => {
  try {
    await initFirebaseClient();
    console.log('✅ Firebase initialized');
  } catch (err) {
    console.error('❌ Firebase init failed:', err);
    if (!firebaseInitError) {
      firebaseInitError = err?.message || 'Không thể kết nối Firebase. Kiểm tra cấu hình!';
    }
    if (typeof showToast === 'function') {
      showToast(firebaseInitError, 'warning', 5000);
    }
  }
})();
