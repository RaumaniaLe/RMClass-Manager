# 🖥️ RMClass Manager Desktop App — V.1.5.1 (Nâng cao: Electron Bundled + OTA)

> 💡 **Lưu ý cho đa số lớp học / người dùng phổ thông:** Nếu muốn đóng gói **1 file `.exe` / `.msi` cực nhẹ** chỉ mất 1 bước cài và tự động cập nhật từ Railway mà không cần cấu hình gì, hãy dùng [`pake-app/README.md`](../pake-app/README.md) (**khuyên dùng**).  
> Thư mục `desktop-app/` này là bản **Electron nâng cao** khi cần đóng gói sẵn toàn bộ giao diện Offline (`www/`) + OTA `.json`:

Từ phiên bản **1.5.1**, RMClass ngừng sử dụng PWA và chuẩn hóa hoàn toàn sang mô hình **App gói sẵn giao diện nội bộ + Tự cập nhật OTA** (`Electron + electron-updater + .json`):

1. **Đóng gói sẵn toàn bộ giao diện Web (`desktop-app/www/`)** bên trong ứng dụng → mở lên chạy ngay dù mất mạng, luôn có bản sao lưu `ota-www-backup` để fallback an toàn.
2. **Tách dữ liệu người dùng vào `AppData` / `userData` (`rmclass-offline-store.json`):** Không phụ thuộc cache WebView khi nâng cấp lớn.
3. **Tắt phím tắt trình duyệt mặc định (`F5`, `Ctrl+R`, `F12` / chuột phải Inspect Element)** để vận hành như ứng dụng Desktop thực thụ, kèm nút **Kiểm tra cập nhật OTA** thủ công trong Cài đặt & Menu.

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
- `RMClass Manager Setup 1.5.1.exe` (bộ cài đặt có shortcut Desktop & Start Menu + hỗ trợ `electron-updater`)
- `RMClass Manager 1.5.1.exe` (bản Portable chạy thẳng không cần cài)
