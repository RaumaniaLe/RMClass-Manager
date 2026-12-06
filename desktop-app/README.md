# RMClass Desktop App (Electron kiểu Discord)

Thư mục này chứa vỏ ứng dụng Desktop (**Windows `.exe`, macOS `.dmg`, Linux `.AppImage`**) bọc trực tiếp bản web **RMClass Manager** hiện tại để giữ nguyên 100% tính năng, tự động cập nhật giao diện theo server Web (Railway) và dùng chung session/tài khoản mượt mà.

## 1. Chạy thử ngay trên máy tính (Windows / macOS / Linux)

```bash
cd C:\Users\lebin\.gemini\antigravity\scratch\diem-lop-hoc\desktop-app
npm install
npm start
```

> Lần đầu mở lên, ứng dụng sẽ hiện màn hình nhập URL web RMClass của bạn (ví dụ `https://rmclass-manager-production.up.railway.app` hoặc `http://localhost:3000`). Sau đó hệ thống ghi nhớ cho mọi lần mở tiếp theo.

## 2. Gán cứng URL Railway trước khi đóng gói phát cho cả lớp (khuyên dùng)

Mở `desktop-app/main.js` và điền link web của bạn vào dòng 6:

```js
const PRESET_SERVER_URL = process.env.RMCLASS_URL || 'https://ten-app-cua-ban.up.railway.app';
```

Khi đó cả lớp tải file `.exe` về mở lên là vào thẳng web luôn, không cần tự nhập link.

## 3. Đóng gói ra file cài đặt `.exe` / Portable `.exe`

```bash
cd C:\Users\lebin\.gemini\antigravity\scratch\diem-lop-hoc\desktop-app
npm run dist:win
```

File đầu ra nằm trong `desktop-app/dist/`:
- `RMClass Manager Setup 1.4.3.exe` (bộ cài đặt có shortcut Desktop & Start Menu)
- `RMClass Manager 1.4.3.exe` (bản Portable chạy thẳng không cần cài)
