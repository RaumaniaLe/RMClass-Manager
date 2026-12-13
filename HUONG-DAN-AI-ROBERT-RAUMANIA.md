# 🤖 Hướng Dẫn Sử Dụng & Cấu Hình Trợ Lý AI **Robert Raumania** (`V.1.6.0`)

**Robert Raumania** là trợ lý AI học tập và hỗ trợ sử dụng hệ thống tích hợp trực tiếp vào **RMClass Manager** (Web, App Máy tính Pake/Electron và Android APK) từ phiên bản **V.1.6.0**.

---

## 🎯 1. Khả năng & Phạm vi hỗ trợ của Robert Raumania

1. **Giải bài tập từng bước nhiều môn học:**
   - Hỗ trợ Toán, Vật lí, Hóa học, Sinh học, Ngữ văn, Tiếng Anh, Lịch sử, Địa lý, Tin học, GDCD và Công nghệ.
   - Nhận câu hỏi bằng **văn bản** hoặc **ảnh chụp đề bài** (nén tự động, có thể tải ảnh từ máy/camera hoặc dán trực tiếp bằng `Ctrl + V`).
   - Trình bày công thức, điều kiện và từng bước biến đổi rõ ràng.

2. **Kiểm tra & chỉ ra lỗi sai trong bài làm (`Check lỗi sai`):**
   - Học sinh nhập **Đề bài + Bài làm của mình** (hoặc gửi ảnh chụp bài làm viết tay).
   - Robert đối chiếu từng dòng để:
     - Nhận xét bước nào đúng, bước nào bị sai.
     - Giải thích **vì sao sai** (nhầm dấu, thiếu điều kiện, sai công thức, sai ngữ pháp...).
     - Đưa ra bài giải hoàn chỉnh đúng và mẹo tránh lặp lại lỗi.

3. **Hỗ trợ sử dụng Web / App RMClass Manager:**
   - Hướng dẫn nhanh cách sử dụng mọi chức năng: xem/nhập bảng điểm (nhấn `Enter` để lưu), xuất Excel/Word A4, gửi báo cáo sai điểm (Tổ trưởng), Sơ đồ lớp 2 dãy, Điểm trật tự (T6 → T5), Chat lớp, Diễn đàn/Báo lỗi, Giải trí Long MX, Nhạc giữ đoạn đang dừng, 13 Minigame random hằng ngày, Ảnh Banner tài khoản, Wallpaper cá nhân, Nhạc chủ đề, Chạy Offline & Sửa lỗi nhanh.

---

## 🔒 2. Quy tắc bảo mật riêng tư tuyệt đối

Robert Raumania được thiết kế **tách biệt hoàn toàn khỏi dữ liệu tài khoản người dùng**:
- **Không truy cập cơ sở dữ liệu thành viên**: API AI không đọc bảng `users`, bảng điểm, điểm trật tự, tin nhắn chat hay nhật ký bảo mật trên Firebase.
- **Từ chối trả lời mọi thông tin cá nhân trên Web**: bao gồm họ tên/tài khoản cụ thể, biệt danh, email, mật khẩu, mã học sinh, mã lớp, số điện thoại, địa chỉ, IP, UID, danh sách thành viên hoặc điểm số cá nhân của bất kỳ ai trên hệ thống.
- Nếu cần xem điểm hoặc chỉnh sửa thông tin của chính mình, người dùng hãy mở trực tiếp mục **Bảng điểm** hoặc **Cài đặt tài khoản** trên thanh điều hướng.

---

## 🎓 3. Hướng dẫn dành cho Học sinh & Giáo viên

### Cách mở Trợ lý AI
- **Trên Máy tính / Web:** Bấm nút **🤖 Robert AI** ở thanh điều hướng phía trên hoặc nút nổi **Robert AI** ở góc dưới bên trái màn hình (hoặc nút **Hỏi AI Robert** ngay trên Banner Trang chủ).
- **Trên Điện thoại / App Mobile:** Chạm vào nút robot góc dưới bên trái hoặc mở Menu (≡) → chọn **AI Robert**.

### Cách chọn 4 chế độ làm việc
| Chế độ | Khi nào nên chọn | Ví dụ câu hỏi |
|---|---|---|
| **✨ Tự động** | Muốn AI tự nhận diện dạng câu hỏi | *"Giải thích giúp em định luật Ôm"*, *"Nút xuất Word ở đâu?"* |
| **📐 Giải bài** | Muốn AI giải chi tiết bài tập theo môn | Chọn môn (VD: *Toán*), nhập đề hoặc gửi ảnh đề bài |
| **✅ Check lỗi sai** | Muốn chấm/soi lỗi bài làm của bản thân | Dán đề + bài làm (hoặc chụp ảnh vở) rồi bấm Gửi |
| **🌐 Hỏi về Web** | Cần hướng dẫn thao tác trên RMClass Manager | *"Làm sao cài Ảnh Banner, Wallpaper và Nhạc chủ đề?"* |

### Mẹo dùng nhanh
- **Gửi ảnh đề bài / bài viết tay:** Bấm biểu tượng **Máy ảnh (`📷`)** bên cạnh ô nhập, hoặc chụp ảnh màn hình rồi nhấn **`Ctrl + V`** trực tiếp vào khung gõ chữ.
- **Chụp rõ & đủ sáng:** Nếu chụp bài tự luận, giữ trang vở thẳng và rõ nét để Robert đọc chính xác từng dòng tính toán.
- **Mở rộng & Sao chép:** Bấm nút phóng to ở góc trên khung chat để đọc lời giải dài dễ hơn, hoặc bấm **Sao chép** bên dưới câu trả lời.

---

## 🛠️ 4. Hướng dẫn cấu hình dành cho Quản trị viên (Admin / Chủ Web)

Trợ lý AI **Robert Raumania** chạy qua endpoint máy chủ `/api/ai/chat` bằng SDK `@google/genai` (mô hình mặc định **`gemini-4-hydrogen`**), nên khóa API được bảo vệ hoàn toàn phía Backend và **không bao giờ lộ ra trình duyệt**.

### Bước 1 — Tạo Gemini API Key
1. Truy cập **Google AI Studio**: `https://aistudio.google.com/apikey`
2. Đăng nhập tài khoản Google → bấm **Create API Key** → sao chép khóa vừa tạo.

### Bước 2 — Thêm biến môi trường

#### A. Chạy trên máy cá nhân (Local)
Mở tệp `.env` ở thư mục gốc `diem-lop-hoc/` (tham khảo `.env.example`) và thêm 2 dòng sau:
```env
GEMINI_API_KEY=dien_api_key_cua_ban_vao_day
GEMINI_MODEL=gemini-4-hydrogen
```
*(Tùy chọn: có thể đổi `GEMINI_MODEL=gemini-3.5-flash-lite` nếu cần phản hồi siêu nhanh hoặc tối ưu hạn mức).*

#### B. Chạy trên Railway (Production)
1. Mở dự án **RMClass Manager** trên [Railway](https://railway.app).
2. Vào Service Web → tab **Variables** → bấm **New Variable**:
   - `GEMINI_API_KEY` = `khóa API từ Google AI Studio`
   - `GEMINI_MODEL` = `gemini-4-hydrogen`
3. Lưu lại để Railway tự khởi động lại server với biến môi trường mới.

### Bước 3 — Kiểm tra & Điều khiển trong Tools Admin
- Đăng nhập với quyền **Admin** → vào **Quản lý → Tools Admin → Bảng Công Tắc Điều Khiển Hệ Thống**:
  - Công tắc **Trợ lý AI Robert Raumania** cho phép **Bật / Tắt** tính năng AI theo thời gian thực cho toàn bộ học sinh & giáo viên.
- Có thể kiểm tra nhanh endpoint trạng thái (khi đã đăng nhập): `GET /api/ai/status` → trả về `configured: true`, `enabled: true`.

---

## 📦 5. Lưu ý tự đồng bộ & đẩy code lên GitHub (Admin tự thực hiện)

Bản V.1.6.0 không tự động đẩy lên GitHub để Admin chủ động kiểm tra trước khi phát hành. Khi đã kiểm tra xong ở máy cá nhân, bạn có thể tự đẩy bằng các lệnh sau trong thư mục dự án:

```bash
git status
git add .
git commit -m "Release V.1.6.0: Tich hop Tro ly AI Robert Raumania & Huong dan"
git push origin main
```

> ⚠️ Lưu ý bảo mật: **Tuyệt đối không commit tệp `.env`** chứa `GEMINI_API_KEY` hoặc khóa Firebase lên GitHub (`.gitignore` đã chặn `.env` sẵn, luôn kiểm tra lại bằng `git status` trước khi `git add`).
