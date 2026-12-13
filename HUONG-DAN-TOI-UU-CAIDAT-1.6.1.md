# Hướng Dẫn Tối Ưu RAM, Potato Machine & Tùy Chỉnh Giao Diện (RMClass Manager V.1.6.1)

Bản cập nhật **V.1.6.1** tập trung giải quyết tình trạng ăn nhiều RAM trên trình duyệt/Desktop App, bổ sung mục **Cài đặt** trực quan (**Potato Machine** cho thiết bị yếu, **Đổi màu / Dark Mode**, **Tùy chỉnh Bố cục**) và mở rộng kho câu hỏi cho toàn bộ **13 Minigame học đường**.

---

## 1. Tối ưu Web & Giải phóng RAM tự động

- **Ngắt Listener Firebase nền & bộ đếm thừa:** Khi rời khỏi các trang *Bảng điểm*, *Điểm trật tự*, *Sơ đồ lớp*, *Chat lớp*, *Forum* hoặc *Giải trí*, hệ thống tự động gọi `cleanup*Module()` để ngắt kết nối lắng nghe nền thừa và dừng `entCountdownInterval`.
- **Dọn DOM trang ẩn thông minh:** Xóa bớt các cây HTML lớn của trang không xem và **bảo toàn luồng Nhạc học đường** (`#ent-pane-music` / `#rm-yt-embed-iframe`) khi đang phát nhạc để không bị reset bài hát.
- **Giảm tải GPU/Compositor:** Bỏ `backdrop-filter: blur(8px)` trên hàng loạt thẻ card khi bật Wallpaper, đổi `background-attachment: fixed` sang `scroll`, tắt hiệu ứng màn hình Loading ngay sau khi vào Web, và giới hạn ảnh base64 tích trữ trong *Robert AI* + *Offline cache*.

---

## 2. Mục Cài đặt & Chế độ Potato Machine (Thiết bị yếu)

Bấm nút **Cài đặt** trên thanh điều hướng trên cùng (hoặc trong **Menu Mobile**, chân trang **Đăng nhập**, hoặc **Banner Trang chủ**) để mở bảng cài đặt gồm 3 tab:

1. **Potato Machine & RAM:**
   - **Tiêu chuẩn:** Đầy đủ hiệu ứng mượt, vẫn tự dọn DOM trang ẩn.
   - **Tiết Kiệm RAM (Eco):** Tắt animation, bỏ đổ bóng/blur GPU và giới hạn Chat còn tối đa 40 tin nhắn trong DOM.
   - **Potato Siêu Nhẹ:** Dành cho máy tính/điện thoại RAM thấp — tắt luôn Wallpaper & ảnh đại diện bitmap, ẩn ảnh bài Forum sang nút **"Xem ảnh (tiết kiệm RAM)"**, giới hạn Chat còn 25 tin và dọn mạnh bộ nhớ đệm.
   - Có **đồng hồ đếm DOM Nodes / Ảnh / JS Heap** và nút **"🧹 Dọn RAM ngay"** dọn ngay tức thì (trên Desktop App còn gọi `session.clearCache()`).

---

## 3. Tùy chỉnh Màu Giao diện, Dark Mode & Bố cục

- **Tab Màu sắc & Nền tối:**
  - Bật/tắt **Dark Mode** dịu mắt vào ban đêm.
  - Chọn nhanh từ **8 bảng màu chủ đạo** (*Xanh Học Đường*, *Ngọc Lục Bảo*, *Tím Indigo*, *Hổ Phách*, *Hồng Sakura*, *Đại Dương Cyan*, *Đỏ Nhiệt Huyết*, *Than Tối Giản*) hoặc chọn **Bất kỳ mã màu Hex tự do** bằng Color Picker.
- **Tab Bố cục & Cỡ chữ:**
  - **Mật độ thẻ:** Thoáng rộng / Tiêu chuẩn / Thu gọn (`Compact`).
  - **Độ rộng trang:** Chuẩn `1220px` / Rộng `1440px` / Tràn màn hình `98%`.
  - **Bo góc thẻ:** Mềm mại / Cân đối / Vuông gọn.
  - **Cỡ chữ:** `92%` / `100%` / `108%` và tùy chọn thu gọn Banner Trang chủ.
  - Toàn bộ thiết lập lưu ngay tại trình duyệt (`rm_ui_prefs_v1`), giữ nguyên kể cả trước khi đăng nhập.

---

## 4. Mở rộng 13 Minigame & Tối ưu các mục phần mềm

- Toàn bộ **12 môn câu hỏi tuyển chọn** (Vật lí, Hóa học, Sinh học, Tiếng Anh, Ngữ văn, Lịch sử, Địa lý, Tin học, GDCD, Công nghệ, Mĩ thuật, Âm nhạc) đều được bổ sung thêm nhiều câu hỏi thực tiễn mới (tối thiểu 24–33 câu mỗi môn).
- **Giải Toán Thần Tốc** mở rộng từ 6 lên **9 dạng toán sinh tự động** (bổ sung *Hằng đẳng thức*, *Toán tỉ lệ nghịch/năng suất* và *Hình học thực tế*).

---

> **Lưu ý phát hành GitHub:** Bản cập nhật V.1.6.1 chỉ cập nhật cục bộ và tạo mới tệp hướng dẫn này (`HUONG-DAN-TOI-UU-CAIDAT-1.6.1.md`), không tự động đẩy lên GitHub. Bạn có thể kiểm tra `git status` rồi tự push theo ý muốn.
