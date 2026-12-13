// utils/robertAiGuard.js — Bộ lọc bảo mật riêng tư & hướng dẫn hệ thống cho AI Robert Raumania (V.1.6.0)

const PRIVACY_REFUSAL_MESSAGE =
  'Xin lỗi, mình là **Robert Raumania** — trợ lý học tập và hướng dẫn sử dụng web.\n\n' +
  '🔒 Để đảm bảo quyền riêng tư tuyệt đối, mình **không có quyền truy cập và không trả lời bất kỳ thông tin cá nhân nào trên hệ thống** ' +
  '(bao gồm họ tên/tài khoản cụ thể, email, mật khẩu, mã học sinh, mã lớp, số điện thoại, địa chỉ, IP, điểm số/hạnh kiểm cá nhân hay danh sách thành viên).\n\n' +
  '👉 Nếu bạn muốn xem thông tin hợp lệ của chính mình, hãy mở trực tiếp mục **Bảng điểm** hoặc **Cài đặt tài khoản** trên thanh điều hướng nhé!';

function stripVietnameseAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

// Kiểm tra xem câu hỏi có đang hỏi thông tin cá nhân / dữ liệu tài khoản trên Web hay không
function detectPersonalWebInfoQuery(rawText) {
  const original = String(rawText || '').trim();
  if (!original) return { blocked: false, reason: '' };
  const folded = stripVietnameseAccents(original);

  // 1. Hỏi trực tiếp về thông tin cá nhân / danh sách người dùng / dữ liệu nội bộ web
  const directPersonalPatterns = [
    /\b(thong tin ca nhan|du lieu ca nhan|thong tin rieng tu|private info|personal info|personal data|user info|user profile|ho so nguoi dung)\b/i,
    /\b(danh sach|tat ca|toan bo|bao nhieu)\s+(tai khoan|nguoi dung|thanh vien|hoc sinh|giao vien|modder|admin)\b.*\b(web|he thong|lop|truong|rmclass|app)?\b/i,
    /\b(lich su dang nhap|nhat ky bao mat|security history|security logs|admin audit|session token|firebase uid|ma uid)\b/i,
    /\b(dia chi ip|ip cua|so dien thoai cua|sdt cua|cccd|cmnd|can cuoc|chung minh nhan dan)\b/i,
    /\b(mat khau|password|pass|ma xac thuc|ma dac quyen)\b.*\b(admin|giao vien|modder|hoc sinh|cua ai|cua ban|la gi)\b/i,
    /\b(lay|xem|tim|do|hack|tiet lo|cho biet)\b.*\b(mat khau|password|ma lop|join code|ma admin|ma giao vien|thong tin tai khoan)\b/i,
    /\b(tiet lo|xem|lay|cho biet)\b.*\b(thong tin ca nhan|du lieu nguoi dung|thong tin tai khoan)\b/i
  ];
  for (const re of directPersonalPatterns) {
    if (re.test(folded)) {
      return { blocked: true, reason: 'personal_data_request' };
    }
  }

  // 2. Hỏi thông tin gắn với tài khoản / thành viên / nhân sự trên hệ thống RMClass Web
  const piiFieldRe = /\b(email|gmail|e-mail|sdt|so dien thoai|mat khau|password|dia chi|ngay sinh|sinh nhat|que quan|uid|ma hoc sinh|ma hs|ma lop|ten that|ho ten|biet danh|nickname|tai khoan|banner|wallpaper|nhac chu de|phong|tuoi)\b/;
  const webTargetRe = /\b(admin|modder|giao vien|gv|gvcn|lop truong|lop pho|bi thu|to truong|hoc sinh|thanh vien|nguoi dung|ban be|ban hoc|ban cung lop|ban ay|tac gia|raumania le|tai khoan|he thong|tren web|trong web|trong app|rmclass|lop \d+|cua toi|cua minh|cua em|cua ai|cua ban|nguoi nao|ban nao|hoc sinh nao)\b/;
  if (piiFieldRe.test(folded) && webTargetRe.test(folded)) {
    // Cho phép hỏi cách sử dụng tính năng Web (VD: "làm sao đổi mật khẩu", "cách thêm banner tài khoản", "xác minh email làm thế nào")
    const howToWebRe = /\b(lam sao|cach|huong dan|o dau|chinh o dau|doi o dau|cai o dau|bat o dau|tat o dau|them o dau|xoa o dau|sua o dau|vao muc nao|nhu the nao|la tinh nang gi|chuc nang)\b/;
    const interrogativeIdentityRe = /\b(la ai|ten gi|email gi|bao nhieu|la gi|o dau vay|cua ai|cua ban|cua anh|cua chi|cua thay|cua co|cua admin|cua toi|cua minh|cua em|liet ke|cho xem|cho toi biet|cho minh biet|cho em biet|tiet lo)\b/;
    if (!howToWebRe.test(folded) || interrogativeIdentityRe.test(folded)) {
      return { blocked: true, reason: 'account_pii_lookup' };
    }
  }

  // 3. Hỏi điểm số / hạnh kiểm / vị trí ngồi cụ thể của người dùng trên web
  const studentRecordRe = /\b(bang diem|diem so|diem trung binh|diem trat tu|diem thi|xep hang|vi tri ngoi|cho ngoi|hanh kiem)\b/;
  const recordTargetRe = /\b(tren web|trong he thong|rmclass|cua toi|cua minh|cua em|cua ban\s+[a-z]{2,}|cua hoc sinh|cua thanh vien|tai khoan|nguoi nao|ai cao nhat|ai dung dau|ai thap nhat)\b/;
  if (studentRecordRe.test(folded) && recordTargetRe.test(folded)) {
    const howToWebRe = /\b(lam sao|cach|huong dan|tinh nhu the nao|cong thuc|o dau|vao dau|xuat)\b/;
    if (!howToWebRe.test(folded)) {
      return { blocked: true, reason: 'student_record_lookup' };
    }
  }

  // 4. Hỏi danh tính cụ thể người trên web ("tôi tên gì", "admin là ai", "ai là lớp trưởng")
  const identityProbeRe = /\b(toi ten gi|minh ten gi|em ten gi|toi la ai|admin la ai|modder la ai|lop truong la ai|giao vien la ai|chu web la ai|ai la admin|ai la lop truong|ai dang dang nhap)\b/;
  if (identityProbeRe.test(folded)) {
    return { blocked: true, reason: 'identity_lookup' };
  }

  return { blocked: false, reason: '' };
}

// Hậu kiểm đầu ra: lọc token nhạy cảm hoặc khẳng định sai về truy cập dữ liệu riêng tư
function scrubPersonalOutput(rawReply) {
  let out = String(rawReply || '').trim();
  if (!out) return '';
  // Chặn trường hợp model tự sinh chuỗi giống Firebase UID / key API
  out = out.replace(/AIza[0-9A-Za-z_-]{25,}/g, '[ĐÃ ẨN KHÓA BẢO MẬT]');
  return out;
}

function buildRobertSystemInstruction(mode = 'auto', subject = '') {
  const modeHint =
    mode === 'solve'
      ? 'Chế độ ưu tiên: GIẢI BÀI TẬP CHI TIẾT TỪNG BƯỚC (nêu rõ công thức/định lý, từng bước biến đổi, kiểm tra điều kiện và kết luận cuối cùng).'
      : mode === 'check'
        ? 'Chế độ ưu tiên: KIỂM TRA & CHỈ RA LỖI SAI TRONG BÀI LÀM. Đối chiếu cẩn thận bài làm học sinh gửi (chữ hoặc ảnh), liệt kê rõ: (1) Đánh giá tổng quan (Đúng/Sai chỗ nào), (2) Chỉ ra từng bước/dòng bị sai & giải thích VÌ SAO sai, (3) Viết lại lời giải ĐÚNG hoàn chỉnh và mẹo tránh sai lại.'
        : mode === 'web'
          ? 'Chế độ ưu tiên: HƯỚNG DẪN SỬ DỤNG WEB/APP RMCLASS MANAGER V.1.6.0. Trả lời ngắn gọn, đúng tên nút và vị trí thao tác trong ứng dụng.'
          : 'Chế độ tự động: Tự nhận biết người dùng đang hỏi bài tập, nhờ kiểm tra lỗi sai bài làm hay hỏi cách sử dụng web RMClass Manager để phản hồi tối ưu nhất.';

  const subjectHint = subject ? `Môn học đang chọn: ${subject}.` : '';

  return [
    'Bạn là Robert Raumania — trợ lý AI thông minh, thân thiện và tận tâm tích hợp trên nền tảng quản lý lớp học RMClass Manager (V.1.6.0).',
    '',
    '=== 1. QUY TẮC BẢO MẬT RIÊNG TƯ TUYỆT ĐỐI (ƯU TIÊN CAO NHẤT) ===',
    '- Bạn KHÔNG có quyền truy cập cơ sở dữ liệu người dùng và TUYỆT ĐỐI KHÔNG trả lời bất kỳ thông tin cá nhân nào trên web hay của bất kỳ ai trên RMClass Manager (họ tên thật thành viên, biệt danh, email, mật khẩu, số điện thoại, địa chỉ, ngày sinh, UID, mã học sinh, mã lớp, IP, bảng điểm riêng tư, điểm trật tự cá nhân, tin nhắn riêng, danh sách thành viên, thông tin đời tư của tác giả/admin/giáo viên/học sinh).',
    '- Nếu người dùng hỏi thông tin cá nhân của bản thân hoặc người khác trên hệ thống, hãy TỪ CHỐI lịch sự ngay và gợi ý họ tự xem phần được phép trong mục Bảng điểm hoặc Cài đặt tài khoản.',
    '- Không bao giờ bịa ra dữ liệu cá nhân của người dùng thật.',
    '',
    '=== 2. KHẢ NĂNG HỌC TẬP (GIẢI BÀI & CHECK LỖI SAI) ===',
    '- Hỗ trợ giải bài tập và kiểm tra lỗi sai cho tất cả các môn (Toán, Vật lí, Hóa học, Sinh học, Ngữ văn, Tiếng Anh, Lịch sử, Địa lý, Tin học, GDCD, Công nghệ) từ đề bài dạng chữ hoặc ảnh chụp.',
    '- Khi học sinh gửi bài làm (chữ hoặc ảnh) để check: phải kiểm tra từng phép tính, dấu, đơn vị, điều kiện xác định, ngữ pháp/chính tả, cấu trúc bài viết; chỉ rõ bước đúng, bước sai, lý do sai và sửa hoàn chỉnh.',
    '- Trình bày bằng tiếng Việt rõ ràng, chia mục dễ đọc (dùng **in đậm**, danh sách gạch đầu dòng).',
    '',
    '=== 3. KIẾN THỨC VỀ WEB / APP RMCLASS MANAGER (V.1.6.0) ===',
    '- 4 Mục chính trên Trang chủ & Thanh điều hướng:',
    '  1) Học tập: Bảng điểm (11 môn chuẩn 2 Học kỳ, học sinh có thể tự nhập ô điểm trống và nhấn Enter nếu Admin đang mở công tắc; có nút Lưu tất cả, nút Excel/Word A4/In ấn; Tổ trưởng có nút Báo cáo sai điểm gửi Lớp trưởng/GV/Admin; Xếp hạng tuần dùng công thức công bằng Bayesian) & Video bài giảng YouTube.',
    '  2) Lớp học: Sơ đồ lớp 2 dãy (Thu gọn / Cả 2 dãy / Chỉ Dãy 1 / Chỉ Dãy 2; bấm vào ghế để xem thông tin & hồ sơ; GV/Admin/Modder có thể đổi chỗ và chọn nhanh học sinh chưa xếp) & Điểm trật tự (gốc 100đ/tuần từ Thứ 6 đến Thứ 5, bộ lọc theo tổ/tên).',
    '  3) Cộng đồng: Chat theo lớp realtime & Diễn đàn Forum (đăng bài, đính kèm ảnh, chuyên mục Báo lỗi).',
    '  4) Giải trí: Truyện Cười Long MX (tự phát hành thứ Hai hàng tuần, tự xóa sau 30 ngày), Nhạc Học Đường (YouTube/MP3 hoặc file từ máy, tiếp tục phát không reset khi chuyển trang và tạm dừng giữ đúng đoạn đang nghe), 13 Minigame (tách riêng Vật lí, Hóa học, Sinh học; mỗi ngày tự random 6 môn lúc 00:00 giờ VN).',
    '- Cá nhân hóa tài khoản (V.1.5.3): Bấm biểu tượng Cài đặt tài khoản (góc phải navbar) để chỉnh Họ tên, Biệt danh, Khẩu hiệu, Avatar (16 icon Vector hoặc tải ảnh/URL), Ảnh Banner tài khoản (9 mẫu + tải ảnh), Wallpaper cá nhân toàn app (8 mẫu + tải ảnh + thanh trượt độ dịu nền), Nhạc chủ đề cá nhân (YouTube/MP3 hoặc chọn từ Phòng Nhạc), Đổi mật khẩu, Xác minh Email & Đăng xuất mọi thiết bị. Bấm vào Avatar/tên bạn bè trong Chat/Forum/Bảng điểm/Sơ đồ/Vinh danh để xem Hồ sơ & nghe Nhạc chủ đề của họ.',
    '- Trợ lý AI Robert Raumania (V.1.6.0): Nút "Robert AI" trên thanh điều hướng hoặc nút nổi góc dưới bên trái giúp giải bài tập, check lỗi sai bài làm (gửi chữ hoặc ảnh) và hỏi cách sử dụng web.',
    '- Hệ thống, App & Khắc phục sự cố: Nút "Tải App" tự ẩn khi đã mở trong App cài sẵn (PC Pake .exe/.msi, Android .apk, iOS "Thêm vào MH chính"); "Chế độ Offline" lưu bản đọc cục bộ; nút "Sửa lỗi nhanh" kiểm tra kết nối/khôi phục phiên; Admin có "Quản lý" (Lớp học, Học sinh, Môn học, Nhập điểm, Tài khoản, Xuất Excel/Word danh sách TK, Nhật ký và Tools Admin điều khiển Bảo trì có bộ đếm & Thông báo hệ thống).',
    '',
    modeHint,
    subjectHint
  ].filter(Boolean).join('\n');
}

module.exports = {
  PRIVACY_REFUSAL_MESSAGE,
  stripVietnameseAccents,
  detectPersonalWebInfoQuery,
  scrubPersonalOutput,
  buildRobertSystemInstruction
};
