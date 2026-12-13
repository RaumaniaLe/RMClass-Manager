---
description: Quy tắc kiểm soát thao tác GitHub và tạo tài liệu hướng dẫn mới trong dự án diem-lop-hoc
---

# Quy Tắc Quy Trình GitHub & Tài Liệu Hướng Dẫn

1. **Không tự ý đẩy code lên GitHub:**
   - KHÔNG tự chạy `git push` (và không tự ý đẩy bất kỳ nhánh/tag nào lên remote GitHub) trừ khi người dùng yêu cầu rõ ràng trong phiên đó.
   - Giữ toàn bộ thay đổi đã kiểm thử sạch sẽ trên máy cục bộ và chỉ hướng dẫn lệnh `git status` / `git commit` / `git push` để người dùng tự thực hiện.

2. **Tạo file hướng dẫn mới tách biệt:**
   - Khi cần viết bản hướng dẫn cho tính năng hoặc bản cập nhật mới, chỉ tạo **1 file hướng dẫn mới** (ví dụ `HUONG-DAN-*.md` hoặc `docs/*.md`) với nội dung đầy đủ, rõ ràng.
   - Không chỉnh sửa đè hoặc làm xáo trộn các file hướng dẫn cũ hiện có nếu người dùng không yêu cầu.
