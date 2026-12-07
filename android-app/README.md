# 📱 Đóng gói **RMClass Manager** thành App `.apk` cho Android

Vỏ ứng dụng Android WebView siêu nhẹ trỏ thẳng về link Railway của bạn:
- Học sinh/giáo viên dùng Android chỉ cần tải **1 file `RMClassManager.apk` duy nhất** về cài đặt.
- Mỗi khi bạn cập nhật Web và đẩy code lên Railway, app tự động nhận giao diện mới khi mở mạng (không phải cài lại `.apk`).
- Hỗ trợ đầy đủ: **chọn ảnh đại diện / ảnh Forum / file nhạc MP3**, **lưu xuất Excel (`.xlsx`) & Word (`.doc`) thẳng vào thư mục Downloads**, nút Back thông minh và màn hình chờ khi mất mạng.

---

## Cách 1 — Build `.apk` tự động miễn phí trên GitHub Actions *(Khuyên dùng — Không cần cài Android Studio)*

1. Đẩy mã nguồn (bao gồm workflow `.github/workflows/build-android-apk.yml` và thư mục `android-app/`) lên repository GitHub của bạn.
2. Vào **GitHub Repository → Actions → Build RMClass Android APK** → bấm **Run workflow**.
3. Điền **URL Web Railway** của bạn (mặc định `https://rmclass-manager-production.up.railway.app`) rồi bấm **Run workflow**.
4. Chờ ~2 phút chạy xong → tải tệp **`RMClassManager-v1.5.1.apk`** ở mục **Artifacts** (hoặc trong **GitHub Releases** nếu bật `publish_release`).
5. Upload file `.apk` lên GitHub Releases hoặc Google Drive, rồi dán link tải trực tiếp vào biến môi trường **`ANDROID_DOWNLOAD_URL`** trên Railway để nút **Tải App** trên trang web hiện nút tải `.apk` 1 chạm cho cả lớp!

> *(Mẹo: Có thể tạo Repository Variable tên `RAILWAY_URL` trong GitHub Settings → Secrets and variables → Actions để mỗi lần bấm Run workflow không phải gõ lại link).*

---

## Cách 2 — Build `.apk` trực tiếp trên máy tính (nếu đã cài Gradle / Android SDK)

```bash
cd android-app
gradle assembleRelease -PRMCLASS_URL=https://rmclass-manager-production.up.railway.app
```

File `.apk` đầu ra nằm tại:
`android-app/app/build/outputs/apk/release/app-release.apk`
*(Hoặc copy vào `android-app/dist/RMClassManager-v1.5.1.apk` nếu muốn server tự phát trực tiếp tại `/ota/download/android-apk`).*
