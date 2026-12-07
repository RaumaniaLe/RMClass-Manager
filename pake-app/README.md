# 📱 Đóng gói **RMClass Manager** thành App 1 chạm cực nhẹ với **Pake (`pake-cli`)**

Cách này giúp học sinh & giáo viên **không rành kỹ thuật** chỉ cần tải **1 file cài đặt duy nhất** (`.exe` / `.msi` trên Windows, `.dmg` trên macOS, `.deb`/`.AppImage` trên Linux):
- **Không cần cài Node.js**, **không cần giải nén `.zip`**, **không cần cấu hình URL hay file `.json`**.
- **Tự cập nhật tức thì:** mỗi khi bạn đẩy code web mới lên Railway, người dùng mở lại app là nhận bản mới ngay mà không phải tải lại file cài đặt.
- Tích hợp sẵn [`pake-inject.js`](./pake-inject.js) để dọn cache PWA cũ, giữ copy/paste và chặn phím tắt `F5` / `Ctrl+R` / chuột phải `Inspect Element` như phần mềm gốc.

---

## Bước 1 — Đẩy Web RMClass Manager lên Railway
Đảm bảo trang web của bạn đã chạy ổn định trên domain Railway, ví dụ:
`https://rmclass-manager-production.up.railway.app`

## Bước 2 — Cài điều kiện nền cho Pake *(Chỉ làm 1 lần trên máy phát triển)*
1. Cài **Node.js** (nếu máy chưa có) để dùng `npm`.
2. Cài bộ công cụ build theo hệ điều hành:
   - **Windows:** Cài **Microsoft C++ Build Tools** (chọn workload *Desktop development with C++*) và **Rust** (`https://rustup.rs`).
   - **Linux:** Cài các gói `webkit2gtk` (`libwebkit2gtk-4.1-dev`), `build-essential` và **Rust**.
   - **macOS:** Cài **Xcode Command Line Tools** (`xcode-select --install`) và **Rust**.

## Bước 3 — Cài Pake CLI và kiểm tra
Mở terminal / PowerShell và chạy:
```bash
npm install -g pake-cli
pake --version
```

## Bước 4 — Chuẩn bị Icon & Đóng gói file App
1. Bộ icon vuông đã tạo sẵn ngay trong thư mục `pake-app/`:
   - `pake-app/icon.ico` (đa kích thước 16px → 256px cho Windows)
   - `pake-app/icon.png` (512×512 cho Linux / macOS)
2. Vào thư mục `pake-app/` và chạy lệnh đóng gói trỏ thẳng tới URL Railway của bạn *(thay bằng link Railway thật)*:

```bash
cd C:\Users\lebin\.gemini\antigravity\scratch\diem-lop-hoc\pake-app

pake https://rmclass-manager-production.up.railway.app --name RMClassManager --icon ./icon.ico --width 1280 --height 820 --inject ./pake-inject.js
```
*(Hoặc chạy nhanh bằng script Windows: `powershell -ExecutionPolicy Bypass -File .\build-pake.ps1 -Url https://rmclass-manager-production.up.railway.app`)*

Đợi biên dịch xong và lấy file cài đặt sinh ra (`.msi` / `.exe`).

## Bước 5 — Kiểm tra trên máy sạch & Test tự cập nhật
1. Copy file `.exe` / `.msi` vừa tạo sang một máy khác **không cài Node.js và không có mã nguồn** để mở thử.
2. Sửa một chi tiết nhỏ trên web (hoặc thêm Update Log) rồi push code để **Railway** deploy lại; sau đó tắt và mở lại file app để kiểm tra app đã tự nhận giao diện mới nhất chưa.

## Bước 6 — Gửi file cho người dùng & Duy trì về sau
1. Tải file `.exe` / `.msi` lên **GitHub Releases** hoặc **Google Drive** (hoặc đặt vào `pake-app/dist/`).
2. Dán link tải thẳng vào biến môi trường **`DESKTOP_DOWNLOAD_URL`** trên Railway để nút **Tải App** ngay trên Web cho học sinh bấm tải 1 chạm.
3. Nhắc người dùng lần đầu mở trên Windows: nếu thấy bảng xanh **Windows protected your PC** (Windows SmartScreen), chỉ cần bấm **More info → Run anyway** là chạy bình thường.
4. Về sau, mỗi khi bạn cập nhật tính năng trên web, chỉ cần push code lên Railway — **người dùng không cần tải lại file app**.
