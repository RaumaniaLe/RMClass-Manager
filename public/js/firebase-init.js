// firebase-init.js — Lấy config từ server và khởi tạo Firebase

let firebaseApp, firebaseAuth, firebaseDb;

async function initFirebaseClient() {
  const res = await fetch('/api/firebase-config');
  const config = await res.json();
  
  firebaseApp = firebase.initializeApp(config);
  firebaseAuth = firebase.auth();
  firebaseDb = firebase.database();
  
  return { auth: firebaseAuth, db: firebaseDb };
}

// Khởi tạo ngay khi load
(async () => {
  try {
    await initFirebaseClient();
    console.log('✅ Firebase initialized');
  } catch (err) {
    console.error('❌ Firebase init failed:', err);
    showToast('Không thể kết nối Firebase. Kiểm tra cấu hình!', 'error');
  }
})();
