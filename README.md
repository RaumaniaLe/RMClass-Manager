# 🎓 RMClass Manager (`V.1.5.1`)
*(Raumania Class Manager — Leader Dev: **Raumania Le^** | Script & Fix Bug: **Antigravity models**)*

Hệ thống quản lý lớp học toàn diện cho Giáo viên, Ban cán sự và Học sinh: Bảng điểm 2 học kỳ (11 môn, Bayesian ranking, xuất Excel/Word A4, danh sách A → Z), Sơ đồ lớp 2 dãy, Điểm trật tự, Video bài giảng YouTube, Diễn đàn, Chat theo lớp, Giải trí Long MX, Nghe nhạc giữ phiên phát & 13 Minigame random mỗi ngày (tách Lý – Hóa – Sinh).

---

## 💻 1. Cài đặt & Chạy Web Server

```bash
cd diem-lop-hoc
npm install
copy .env.example .env   # Điền khóa Firebase Auth + Realtime DB + SESSION_SECRET
npm start                # http://localhost:3000
```

> Khi deploy lên **Railway**, thêm toàn bộ biến môi trường từ `.env.example` (kèm `NODE_ENV=production`).

---

## 📱 2. Đóng gói thành App Máy Tính 1 chạm với Pake (`pake-app/`)

Dành cho học sinh & giáo viên **không rành kỹ thuật**: chỉ cần tải **1 tệp cài đặt duy nhất** (`.msi` / `.exe`), mở là dùng ngay và tự động nhận bản mới mỗi khi Railway được cập nhật.

1. **Bước 1:** Đẩy web lên Railway để có URL công khai (`https://rmclass-manager-production.up.railway.app`).
2. **Bước 2 — Cài điều kiện nền cho Pake *(1 lần duy nhất trên máy dev)*:**
   - Cài **Node.js** để dùng `npm`.
   - Cài công cụ biên dịch theo hệ điều hành:
     - **Windows:** **Microsoft C++ Build Tools** (*Desktop development with C++*) và **Rust** (`https://rustup.rs`).
     - **Linux:** Các gói `webkit2gtk` (`libwebkit2gtk-4.1-dev`), `build-essential` và **Rust**.
     - **macOS:** Xcode Command Line Tools và **Rust**.
3. **Bước 3 — Cài `pake-cli` & kiểm tra:**
   ```bash
   npm install -g pake-cli
   pake --version
   ```
4. **Bước 4 — Chuẩn bị Icon & Đóng gói:**
   ```bash
   cd pake-app
   pake https://rmclass-manager-production.up.railway.app --name RMClassManager --icon ./icon.ico --width 1280 --height 820 --inject ./pake-inject.js
   ```
   *(Hoặc chạy `.\build-pake.ps1 -Url https://rmclass-manager-production.up.railway.app` trên Windows / `./build-pake.sh` trên Linux & macOS — icon `.ico` & `.png` đã tạo sẵn trong `pake-app/`).*
5. **Bước 5 — Test trên máy sạch & Test tự cập nhật:**
   - Chép file `.msi`/`.exe` sang máy không có mã nguồn / Node.js để mở thử.
   - Sửa nhẹ trên web rồi push để Railway deploy lại → tắt & mở lại file app để kiểm tra đã nhận bản mới chưa.
6. **Bước 6 — Gửi người dùng & Duy trì:**
   - Upload file app lên **GitHub Releases** hoặc **Google Drive** rồi dán link tải trực tiếp vào biến môi trường **`DESKTOP_DOWNLOAD_URL`** trên Railway (nút **Tải App** trên Web sẽ trỏ thẳng vào link này).
   - Hướng dẫn người dùng Windows bấm **More info → Run anyway** nếu SmartScreen hỏi lần đầu. Về sau chỉ cần push web lên Railway là mọi app tự cập nhật, người dùng không cần tải lại file.

---

## 📱 3. Đóng gói App Android (`.apk`) miễn phí & Toàn màn hình iPhone (`android-app/` + `manifest.json`)

Vì Pake chỉ tạo app cho máy tính (`Windows / macOS / Linux`), giải pháp cho **điện thoại** gồm:

1. **Android (`.apk` WebView 1 chạm — không cần cài Android Studio trên máy):**
   - Thư mục [`android-app/`](./android-app/README.md) đi kèm workflow [`.github/workflows/build-android-apk.yml`](./.github/workflows/build-android-apk.yml).
   - Trên GitHub, vào tab **Actions → Build RMClass Android APK → Run workflow**, nhập URL web Railway của bạn để tải file `RMClassManager-v1.5.1.apk` (hoặc đăng tự động lên GitHub Releases).
   - Dán link tải `.apk` vào biến môi trường **`ANDROID_DOWNLOAD_URL`** trên Railway để người dùng Android bấm **Tải App** là cài đặt ngay (hỗ trợ cả tải xuất Excel/Word `.xlsx`/`.doc` từ nút xuất file).
2. **iPhone / iPad (iOS Toàn màn hình không dính cache):**
   - Hệ thống **đã xóa hoàn toàn `sw.js`** (Service Worker gây kẹt cache) và chỉ giữ `public/manifest.json` (`"display": "standalone"`). Người dùng iPhone mở bằng **Safari → Chia sẻ (↑) → Thêm vào MH chính** để chạy **toàn màn hình 100%** và luôn cập nhật tức thì theo Railway.

---

## 🛠️ 4. Tùy chọn Nâng cao (Electron Bundled Offline + OTA)
Nếu muốn đóng gói bản Electron chứa sẵn toàn bộ giao diện Offline (`desktop-app/www/` + lưu AppData + cập nhật OTA `.json`), xem chi tiết trong [`desktop-app/README.md`](./desktop-app/README.md).
