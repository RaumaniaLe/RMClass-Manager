const express = require('express');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { createRateLimiter, validateParams } = require('../middleware/security');

const jokeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: 'Bạn gửi truyện hoặc thả cảm xúc quá nhanh, vui lòng đợi chút!'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để thực hiện!' });
  }
  next();
}

const VALID_CATEGORIES = new Set(['Long MX Đặc Biệt', 'Học đường', 'Hỏi xoáy đáp xoay', 'Đời thường']);

const BUILTIN_LONG_MX_JOKES = [
  {
    id: 'lmx_01',
    title: 'Long MX và bài kiểm tra 15 phút',
    category: 'Long MX Đặc Biệt',
    content: 'Thầy giáo hỏi Long MX:\n— Tại sao trong bài kiểm tra Lịch sử em lại để giấy trắng?\nLong MX bình tĩnh đáp:\n— Dạ thưa thầy, em tôn trọng sự im lặng của quá khứ ạ!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000012000
  },
  {
    id: 'lmx_02',
    title: 'Bí kíp làm bài thi của Long MX',
    category: 'Học đường',
    content: 'Bạn cùng bàn hỏi Long MX:\n— Mày ôn thi kiểu gì mà tự tin thế?\nLong MX cười tự hào:\n— Tao chia đề cương làm 3 phần: phần dễ bỏ qua vì biết rồi, phần khó bỏ qua vì không hiểu, còn phần bình thường thì để tối xem bóng đá xong rồi tính!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000011000
  },
  {
    id: 'lmx_03',
    title: 'Long MX giải thích về trọng lực',
    category: 'Học đường',
    content: 'Cô Vật lý hỏi:\n— Long MX, nếu không có trọng lực thì chuyện gì xảy ra?\nLong MX nhanh trí:\n— Dạ thưa cô, lúc đó quyển vở không thể tự rơi khỏi bàn vào đúng lúc chuẩn bị kiểm tra bài cũ ạ!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000010000
  },
  {
    id: 'lmx_04',
    title: 'Câu hỏi hóc búa giờ Sinh học',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Long MX giơ tay hỏi thầy:\n— Thưa thầy, tại sao con người lại có 2 lá phổi mà chỉ có 1 trái tim?\nThầy chưa kịp trả lời thì cả lớp đồng thanh:\n— Để thở gấp khi nghe thầy gọi tên lên bảng dò bài đó ạ!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000009000
  },
  {
    id: 'lmx_05',
    title: 'Chữ đẹp như bác sĩ',
    category: 'Long MX Đặc Biệt',
    content: 'Cô giáo cầm vở của Long MX lên xem:\n— Em viết thế này thì làm sao cô đọc nổi?\nLong MX gãi đầu:\n— Dạ cô thông cảm, tương lai em định thi ngành Y nên tập viết trước từ bây giờ cho quen tay ạ!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000008000
  },
  {
    id: 'lmx_06',
    title: 'Lời hứa trước giờ ra chơi',
    category: 'Đời thường',
    content: 'Long MX nói với thằng bạn thân:\n— Này, cho tao mượn 5 nghìn mua bánh mì, chiều tao trả gấp đôi!\nBạn thân nghi ngờ:\n— Thật không?\nLong MX chắc nịch:\n— Thật! Chiều nay tao trả... bằng lời cảm ơn gấp đôi!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000007000
  },
  {
    id: 'lmx_07',
    title: 'Phát minh chống buồn ngủ của Long MX',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Bạn hỏi Long MX:\n— Làm sao để không ngủ gật trong tiết 5 buổi trưa?\nLong MX trả lời đầy triết lý:\n— Hãy ngồi bàn đầu! Cảm giác ánh mắt thầy cô lướt qua tóc giúp tỉnh táo tương đương 3 ly cà phê đen!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000006000
  },
  {
    id: 'lmx_08',
    title: 'Long MX và đồng hồ báo thức',
    category: 'Đời thường',
    content: 'Mẹ hỏi Long MX:\n— Sao sáng nay đặt 5 cái báo thức mà vẫn dậy muộn?\nLong MX phân tích:\n— Dạ tại cái thứ nhất kêu, con tắt để báo thức 4 cái sau làm việc; đến cái thứ 5 kêu thì con thấy nó làm việc vất vả quá nên cho nó nghỉ cùng luôn!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000005000
  },
  {
    id: 'lmx_09',
    title: 'Thuyết tương đối trong lớp học',
    category: 'Học đường',
    content: 'Theo Long MX, thời gian không trôi đều:\n• 5 phút cuối tiết học dài bằng 1 tiết học.\n• 15 phút ra chơi ngắn bằng 1 cái chớp mắt.\n• Và 2 phút thầy cô bảo "nộp bài" dài đúng bằng 1 giây!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000004000
  },
  {
    id: 'lmx_10',
    title: 'Tư duy Toán học đỉnh cao',
    category: 'Long MX Đặc Biệt',
    content: 'Bố kiểm tra bài tập:\n— Long MX, có 10 cái kẹo, con cho bạn một nửa, hỏi còn mấy cái?\nLong MX đáp ngay:\n— Dạ còn nguyên 10 cái, vì con không có thói quen cho kẹo đứa nào cả!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000003000
  },
  {
    id: 'lmx_11',
    title: 'Mật khẩu WiFi của lớp',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Long MX hỏi lớp trưởng:\n— Mật khẩu WiFi phòng tự học là gì thế?\nLớp trưởng đáp:\n— "hochocnua"\nLong MX gõ thử rồi la lên:\n— Sai rồi!\nLớp trưởng tủm tỉm:\n— Thì đúng ý câu đó rồi đấy, học nữa đi chứ xin WiFi làm gì!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000002000
  },
  {
    id: 'lmx_12',
    title: 'Triết lý điểm số của Long MX',
    category: 'Học đường',
    content: 'Long MX nhìn vào bảng điểm RMClass rồi kết luận:\n— Đời học sinh có 3 thứ không nên đùa: 1 là lịch kiểm tra đột xuất, 2 là sổ theo dõi của tổ trưởng, và 3 là câu "cô chỉ hỏi nhẹ một câu thôi"!',
    authorName: 'Ban Biên Tập Long MX',
    builtin: true,
    createdAt: 1700000001000
  }
];

// Lấy danh sách Truyện Cười Long MX (cho cả khách lẫn thành viên đã đăng nhập)
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const [customSnap, reactSnap] = await Promise.all([
      db.ref('entertainmentJokes').limitToLast(80).once('value'),
      db.ref('entertainmentReactions').once('value')
    ]);

    const customRaw = customSnap.val() || {};
    const reactRaw = reactSnap.val() || {};
    const myUid = req.session?.user?.uid || '';

    const customJokes = Object.values(customRaw).map(j => ({
      ...j,
      builtin: false
    }));

    const combined = [...customJokes, ...BUILTIN_LONG_MX_JOKES].map(j => {
      const rMap = reactRaw[j.id] || {};
      const hahaCount = Object.keys(rMap).length;
      return {
        ...j,
        hahaCount,
        hasReacted: Boolean(myUid && rMap[myUid])
      };
    });

    combined.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ success: true, jokes: combined });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đóng góp truyện cười mới vào mục Truyện Cười Long MX
router.post('/', requireAuth, jokeLimiter, async (req, res) => {
  const cleanTitle = (req.body?.title || '').toString().trim();
  const cleanContent = (req.body?.content || '').toString().trim();
  const category = VALID_CATEGORIES.has(req.body?.category) ? req.body.category : 'Long MX Đặc Biệt';

  if (!cleanTitle || !cleanContent) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập tiêu đề và nội dung truyện cười!' });
  }

  try {
    const db = getDB();
    const uSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = uSnap.val() || {};

    const ref = db.ref('entertainmentJokes').push();
    const item = {
      id: ref.key,
      title: cleanTitle.slice(0, 120),
      content: cleanContent.slice(0, 1500),
      category,
      authorUid: req.session.user.uid,
      authorName: uData.nickname || uData.fullName || req.session.user.fullName || req.session.user.email,
      builtin: false,
      createdAt: Date.now()
    };

    await ref.set(item);
    res.json({ success: true, joke: { ...item, hahaCount: 0, hasReacted: false } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Thả cảm xúc Haha cho truyện cười
router.post('/:id/react', requireAuth, jokeLimiter, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const ref = db.ref(`entertainmentReactions/${req.params.id}/${uid}`);
    const snap = await ref.once('value');
    if (snap.exists()) {
      await ref.remove();
      return res.json({ success: true, reacted: false });
    }
    await ref.set(true);
    res.json({ success: true, reacted: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Xóa truyện cười do thành viên gửi
router.delete('/:id', requireAuth, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`entertainmentJokes/${req.params.id}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy truyện hoặc truyện mặc định không thể xóa!' });
    }
    const item = snap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && item.authorUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa truyện này!' });
    }
    await ref.remove();
    await db.ref(`entertainmentReactions/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
