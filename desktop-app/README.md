# 🖥️ RMClass Manager Desktop App — V.1.5.0 (Bundled Offline + OTA Auto-Update)

Từ phiên bản chính thức **V.1.5.0 (APP UPGRADE)**, ứng dụng Desktop sử dụng kiến trúc **Tự cập nhật gói giao diện (OTA Update — vừa chạy Offline được, vừa tự Update)**:

1. **Đóng gói sẵn toàn bộ giao diện Web (`desktop-app/www/`)** ngay bên trong ứng dụng (`electron` + Local HTTP Bridge) → **mở app lên là chạy ngay không cần mạng Internet**, kết hợp bộ nhớ tạm Offline (`offline.js`).
2. **Tích hợp sẵn `electron-updater` + Web UI OTA Updater (`version.json` & `web-bundle.json`)**: mỗi lần mở app có mạng sẽ tự kiểm tra tệp `.json` phiên bản từ Railway / GitHub Releases / Cloudflare R2, kiểm tra `SHA-256`, tải ngầm bản giao diện mới đè lên `userData/ota-www/` và khởi động lại với giao diện mới nhất.

---

## 1. Đồng bộ gói giao diện Web mới nhất vào Desktop App

```bash
cd C:\Users\lebin\.gemini\antigravity\scratch\diem-lop-hoc\desktop-app
npm run sync-web
```

Lệnh này tự động sao chép toàn bộ `../public/` vào `desktop-app/www/` và sinh `www/ota-version.json` kèm mã hash SHA-256.

## 2. Cài thư viện & Chạy thử trên PC

```bash
cd C:\Users\lebin\.gemini\antigravity\scratch\diem-lop-hoc\desktop-app
npm install
npm start
```

> Lưu ý: Có thể gán sẵn biến môi trường `RMCLASS_URL=https://<domain-railway>` và `RMCLASS_OTA_URL=https://.../version.json` hoặc cấu hình ngay trong giao diện **Cấu hình Server & OTA** trên app.

## 3. Đóng gói file cài đặt `.exe` / Portable `.exe`

```bash
cd C:\Users\lebin\.gemini\antigravity\scratch\diem-lop-hoc\desktop-app
npm run dist:win
```

File đầu ra nằm trong `desktop-app/dist/`:
- `RMClass Manager Setup 1.5.0.exe` (bộ cài đặt có shortcut Desktop & Start Menu + hỗ trợ `electron-updater`)
- `RMClass Manager 1.5.0.exe` (bản Portable chạy thẳng không cần cài)
