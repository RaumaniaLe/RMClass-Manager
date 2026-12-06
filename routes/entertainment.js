const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { createRateLimiter, validateParams } = require('../middleware/security');

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const ROUND_TTL_MS = 30 * 60 * 1000;

const jokeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 25,
  message: 'Bạn thao tác hơi nhanh trong góc Giải trí, vui lòng đợi chút!'
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để thực hiện!' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Chỉ Admin mới có quyền thao tác này!' });
  }
  next();
}

// ===== MÚI GIỜ VIỆT NAM (UTC+7) & LỊCH TUẦN / CUỐI TUẦN T7-CN =====
function toVNDate(ts = Date.now()) {
  const d = new Date(ts);
  const utc = d.getTime() + d.getTimezoneOffset() * 60000;
  return new Date(utc + 7 * 3600000);
}

function formatYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Tuần đăng truyện cười LongMX bắt đầu từ Thứ 2 hàng tuần (giờ VN)
function getLongMxWeekInfo(ts = Date.now()) {
  const vn = toVNDate(ts);
  const day = vn.getDay(); // 0=CN, 1=T2..6=T7
  const diffToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(vn);
  monday.setDate(vn.getDate() - diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const nextMonday = new Date(monday);
  nextMonday.setDate(monday.getDate() + 7);
  // Quy về timestamp thực tế (trừ bù chênh lệch offset local -> VN)
  const localNow = Date.now();
  const msOffsetFromVN = localNow - toVNDate(localNow).getTime();

  return {
    weekKey: formatYMD(monday),
    mondayLabel: `${String(monday.getDate()).padStart(2, '0')}/${String(monday.getMonth() + 1).padStart(2, '0')}`,
    nextWeeklyPostAt: nextMonday.getTime() + msOffsetFromVN
  };
}

// Minigame mở vào Thứ 7 (6) & Chủ Nhật (0) theo giờ Việt Nam
function getWeekendGameStatus(ts = Date.now()) {
  const vn = toVNDate(ts);
  const day = vn.getDay(); // 0 = CN, 6 = T7
  const isWeekendOpen = day === 0 || day === 6;
  const dayNames = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  // Key cuối tuần theo ngày Thứ 7 (T7 và CN dùng chung 1 weekendKey)
  const saturday = new Date(vn);
  if (day === 0) saturday.setDate(vn.getDate() - 1);
  else saturday.setDate(vn.getDate() + (6 - day));
  saturday.setHours(0, 0, 0, 0);

  const mondayClose = new Date(saturday);
  mondayClose.setDate(saturday.getDate() + 2);
  mondayClose.setHours(0, 0, 0, 0);

  const msOffsetFromVN = ts - vn.getTime();
  const nextOpenAt = isWeekendOpen ? null : saturday.getTime() + msOffsetFromVN;
  const closesAt = isWeekendOpen ? mondayClose.getTime() + msOffsetFromVN : null;

  return {
    isWeekendOpen,
    vietnamDay: day,
    vietnamDayName: dayNames[day],
    weekendKey: formatYMD(saturday),
    nextOpenAt,
    closesAt,
    vietnamNow: ts
  };
}

// ===== KHO TRUYỆN CƯỜI LONG MX ĐỂ RANDOM ĐĂNG HÀNG TUẦN =====
const VALID_CATEGORIES = new Set(['Long MX Đặc Biệt', 'Học đường', 'Hỏi xoáy đáp xoay', 'Đời thường']);

const LONGMX_WEEKLY_POOL = [
  {
    title: 'Long MX và bài kiểm tra 15 phút',
    category: 'Long MX Đặc Biệt',
    content: 'Thầy giáo hỏi Long MX:\n— Tại sao trong bài kiểm tra Lịch sử em lại để giấy trắng?\nLong MX bình tĩnh đáp:\n— Dạ thưa thầy, em tôn trọng sự im lặng của quá khứ ạ!'
  },
  {
    title: 'Bí kíp làm bài thi của Long MX',
    category: 'Học đường',
    content: 'Bạn cùng bàn hỏi Long MX:\n— Mày ôn thi kiểu gì mà tự tin thế?\nLong MX cười tự hào:\n— Tao chia đề cương làm 3 phần: phần dễ bỏ qua vì biết rồi, phần khó bỏ qua vì không hiểu, còn phần bình thường thì để tối xem bóng đá xong rồi tính!'
  },
  {
    title: 'Long MX giải thích về trọng lực',
    category: 'Học đường',
    content: 'Cô Vật lý hỏi:\n— Long MX, nếu không có trọng lực thì chuyện gì xảy ra?\nLong MX nhanh trí:\n— Dạ thưa cô, lúc đó quyển vở không thể tự rơi khỏi bàn vào đúng lúc chuẩn bị kiểm tra bài cũ ạ!'
  },
  {
    title: 'Câu hỏi hóc búa giờ Sinh học',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Long MX giơ tay hỏi thầy:\n— Thưa thầy, tại sao con người lại có 2 lá phổi mà chỉ có 1 trái tim?\nThầy chưa kịp trả lời thì cả lớp đồng thanh:\n— Để thở gấp khi nghe thầy gọi tên lên bảng dò bài đó ạ!'
  },
  {
    title: 'Chữ đẹp như bác sĩ tương lai',
    category: 'Long MX Đặc Biệt',
    content: 'Cô giáo cầm vở của Long MX lên xem:\n— Em viết thế này thì làm sao cô đọc nổi?\nLong MX gãi đầu:\n— Dạ cô thông cảm, tương lai em định thi ngành Y nên tập viết trước từ bây giờ cho quen tay ạ!'
  },
  {
    title: 'Lời hứa trước giờ ra chơi',
    category: 'Đời thường',
    content: 'Long MX nói với thằng bạn thân:\n— Này, cho tao mượn 5 nghìn mua bánh mì, chiều tao trả gấp đôi!\nBạn thân nghi ngờ:\n— Thật không?\nLong MX chắc nịch:\n— Thật! Chiều nay tao trả... bằng lời cảm ơn gấp đôi!'
  },
  {
    title: 'Phát minh chống buồn ngủ của Long MX',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Bạn hỏi Long MX:\n— Làm sao để không ngủ gật trong tiết 5 buổi trưa?\nLong MX trả lời đầy triết lý:\n— Hãy ngồi bàn đầu! Cảm giác ánh mắt thầy cô lướt qua tóc giúp tỉnh táo tương đương 3 ly cà phê đen!'
  },
  {
    title: 'Long MX và 5 cái đồng hồ báo thức',
    category: 'Đời thường',
    content: 'Mẹ hỏi Long MX:\n— Sao sáng nay đặt 5 cái báo thức mà vẫn dậy muộn?\nLong MX phân tích:\n— Dạ tại cái thứ nhất kêu, con tắt để 4 cái sau làm việc; đến cái thứ 5 kêu thì con thấy nó làm việc vất vả quá nên cho nó nghỉ cùng luôn!'
  },
  {
    title: 'Thuyết tương đối trong lớp học',
    category: 'Học đường',
    content: 'Theo Long MX, thời gian không trôi đều:\n• 5 phút cuối tiết học dài bằng 1 tiết học.\n• 15 phút ra chơi ngắn bằng 1 cái chớp mắt.\n• Và 2 phút thầy cô bảo "nộp bài" dài đúng bằng 1 giây!'
  },
  {
    title: 'Tư duy Toán học đỉnh cao',
    category: 'Long MX Đặc Biệt',
    content: 'Bố kiểm tra bài tập:\n— Long MX, có 10 cái kẹo, con cho bạn một nửa, hỏi còn mấy cái?\nLong MX đáp ngay:\n— Dạ còn nguyên 10 cái, vì con không có thói quen cho kẹo đứa nào cả!'
  },
  {
    title: 'Mật khẩu WiFi phòng tự học',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Long MX hỏi lớp trưởng:\n— Mật khẩu WiFi phòng tự học là gì thế?\nLớp trưởng đáp:\n— "hochocnua"\nLong MX gõ thử rồi la lên:\n— Sai rồi!\nLớp trưởng tủm tỉm:\n— Thì đúng ý câu đó rồi đấy, học nữa đi chứ xin WiFi làm gì!'
  },
  {
    title: 'Triết lý điểm số của Long MX',
    category: 'Học đường',
    content: 'Long MX nhìn vào bảng điểm RMClass rồi kết luận:\n— Đời học sinh có 3 thứ không nên đùa: 1 là lịch kiểm tra đột xuất, 2 là sổ theo dõi của tổ trưởng, và 3 là câu "cô chỉ hỏi nhẹ một câu thôi"!'
  },
  {
    title: 'Long MX dịch Tiếng Anh siêu cấp',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Cô Tiếng Anh hỏi Long MX:\n— Cụm từ "I don\'t know" nghĩa là gì?\nLong MX dõng dạc:\n— Dạ thưa cô, nghĩa là "Em không biết" ạ!\nCô khen:\n— Giỏi lắm!\nLong MX cười khì:\n— Ủa vậy cô tự trả lời câu đó giùm em luôn hả cô?'
  },
  {
    title: 'Thí nghiệm Hóa học nhớ đời',
    category: 'Học đường',
    content: 'Trong giờ KHTN, thầy hỏi Long MX:\n— Tại sao không được ngửi trực tiếp ống nghiệm hóa chất?\nLong MX gật gù:\n— Dạ vì... mũi có thể không chịu nổi sự thật phũ phàng ạ!'
  },
  {
    title: 'Chiến thuật ngồi sơ đồ lớp mới',
    category: 'Long MX Đặc Biệt',
    content: 'Cô chủ nhiệm hỏi cả lớp:\n— Bạn nào xung phong ngồi bàn đầu?\nLong MX giơ tay thật cao:\n— Thưa cô em xung phong...\nCô vui mừng gật đầu.\nLong MX nói tiếp:\n— ...xung phong đề cử bạn lớp trưởng ngồi cho có uy ạ!'
  },
  {
    title: 'Long MX và bài văn tả mùa xuân',
    category: 'Học đường',
    content: 'Long MX viết mở bài: "Mùa xuân đến mang theo hoa đào, hoa mai, bánh chưng... và cả đề cương thi học kỳ 2 khiến lòng người xao xuyến đến rụng rời."'
  },
  {
    title: 'Định luật bảo toàn bút bi',
    category: 'Đời thường',
    content: 'Long MX phát biểu quy luật tự nhiên thứ tư:\n— Bút bi không tự nhiên sinh ra, cũng không tự nhiên mất đi, nó chỉ chuyển từ hộp bút của mình sang túi áo của thằng bạn ngồi cạnh!'
  },
  {
    title: 'Phản xạ ánh sáng trong phòng thi',
    category: 'Hỏi xoáy đáp xoay',
    content: 'Bạn hỏi Long MX:\n— Sao giờ Toán mày cứ nhìn mãi lên trần nhà?\nLong MX nghiêm túc:\n— Tao đang áp dụng định luật phản xạ, hy vọng tia sáng trí tuệ dội ngược xuống trang giấy!'
  },
  {
    title: 'Long MX học từ vựng cuối tuần',
    category: 'Đời thường',
    content: 'Mẹ khen Long MX:\n— Cuối tuần nay con chăm học Tiếng Anh quá, mở máy suốt từ sáng!\nLong MX thú thật:\n— Dạ con đang cày Minigame Tiếng Anh trên RMClass để giành Top 1 Bảng Vàng cuối tuần đó mẹ!'
  },
  {
    title: 'Chuẩn bị bài trước khi vào lớp',
    category: 'Long MX Đặc Biệt',
    content: 'Tổ trưởng nhắc Long MX:\n— Mai nhớ học thuộc công thức Toán nhé!\nLong MX vỗ ngực:\n— Yên tâm, tao ghi đầy đủ vào... trí nhớ tạm thời RAM rồi, chỉ sợ sáng mai khởi động lại máy thì mất sạch!'
  }
];

let lastSyncCheckAt = 0;

// Tự động xóa truyện > 30 ngày & random đăng số LongMX mới mỗi tuần
async function syncWeeklyLongMxAndCleanup(db, forceCheck = false) {
  const now = Date.now();
  if (!forceCheck && now - lastSyncCheckAt < 30 * 1000) {
    return { deletedCount: 0, autoPosted: null };
  }
  lastSyncCheckAt = now;

  const [jokesSnap, metaSnap] = await Promise.all([
    db.ref('entertainmentJokes').once('value'),
    db.ref('entertainmentMeta').once('value')
  ]);

  const rawJokes = jokesSnap.val() || {};
  const meta = metaSnap.val() || {};
  const expiredIds = [];
  const activeJokes = [];

  for (const [id, item] of Object.entries(rawJokes)) {
    if (!item || typeof item !== 'object') {
      expiredIds.push(id);
      continue;
    }
    const createdAt = Number(item.createdAt || 0);
    const expiresAt = Number(item.expiresAt || (createdAt ? createdAt + THIRTY_DAYS_MS : 0));
    if (!createdAt || now >= expiresAt || now - createdAt >= THIRTY_DAYS_MS) {
      expiredIds.push(id);
    } else {
      activeJokes.push({ ...item, id });
    }
  }

  // Xóa triệt để các số cũ quá 30 ngày khỏi RTDB (kèm reaction)
  if (expiredIds.length > 0) {
    const deleteUpdates = {};
    for (const oldId of expiredIds) {
      deleteUpdates[`entertainmentJokes/${oldId}`] = null;
      deleteUpdates[`entertainmentReactions/${oldId}`] = null;
    }
    await db.ref().update(deleteUpdates);
  }

  const weekInfo = getLongMxWeekInfo(now);
  const hasCurrentWeekIssue = activeJokes.some(j => j.source === 'weekly_auto' && j.weekKey === weekInfo.weekKey);
  let autoPosted = null;

  if (!hasCurrentWeekIssue && meta.lastWeeklyKey !== weekInfo.weekKey) {
    autoPosted = await publishRandomWeeklyJoke(db, activeJokes, meta, weekInfo.weekKey);
  } else if (activeJokes.length === 0) {
    // Trường hợp toàn bộ số cũ vừa bị xóa hết và tuần này chưa có truyện trên DB
    autoPosted = await publishRandomWeeklyJoke(db, activeJokes, meta, weekInfo.weekKey);
  }

  return { deletedCount: expiredIds.length, autoPosted };
}

async function publishRandomWeeklyJoke(db, currentActiveJokes = [], meta = {}, weekKey = '') {
  const recentTitles = new Set(currentActiveJokes.map(j => j.title));
  if (Array.isArray(meta.recentTitles)) {
    meta.recentTitles.slice(-10).forEach(t => recentTitles.add(t));
  }

  let candidates = LONGMX_WEEKLY_POOL.filter(j => !recentTitles.has(j.title));
  if (candidates.length === 0) {
    candidates = LONGMX_WEEKLY_POOL;
  }

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const now = Date.now();
  const nextIssue = Number(meta.lastIssueNumber || 0) + 1;
  const resolvedWeekKey = weekKey || getLongMxWeekInfo(now).weekKey;

  const ref = db.ref('entertainmentJokes').push();
  const item = {
    id: ref.key,
    issueNumber: nextIssue,
    weekKey: resolvedWeekKey,
    title: chosen.title,
    category: chosen.category,
    content: chosen.content,
    authorName: `Ban Biên Tập Long MX (Số #${nextIssue})`,
    source: 'weekly_auto',
    builtin: false,
    createdAt: now,
    expiresAt: now + THIRTY_DAYS_MS
  };

  await ref.set(item);
  const updatedRecent = [...(Array.isArray(meta.recentTitles) ? meta.recentTitles : []), chosen.title].slice(-12);
  await db.ref('entertainmentMeta').update({
    lastWeeklyKey: resolvedWeekKey,
    lastIssueNumber: nextIssue,
    lastAutoPostedAt: now,
    recentTitles: updatedRecent
  });

  return item;
}

// ===== MÃ HÓA TOKEN PHIÊN CHƠI MINIGAME (KHÔNG LỘ ĐÁP ÁN RA CLIENT) =====
function getRoundSecretKey() {
  const raw = process.env.SESSION_SECRET || 'diem-lop-hoc-longmx-minigame-secret';
  return crypto.createHash('sha256').update(raw).digest();
}

function sealRoundPayload(payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getRoundSecretKey(), iv);
  const json = JSON.stringify(payload);
  const enc = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64url');
}

function unsealRoundPayload(token) {
  const buf = Buffer.from(String(token || ''), 'base64url');
  if (buf.length < 29) throw new Error('Mã lượt chơi không hợp lệ!');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', getRoundSecretKey(), iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  return JSON.parse(plain);
}

// ===== NGÂN HÀNG CÂU HỎI 3 MINIGAME (TOÁN, KHTN, TIẾNG ANH) =====
function pickWrongIntChoices(ans, spread = 8, allowNeg = false) {
  const set = new Set([ans]);
  let guard = 0;
  while (set.size < 4 && guard < 60) {
    guard++;
    const delta = (Math.floor(Math.random() * (spread * 2)) - spread) || 2;
    const cand = ans + delta;
    if (!allowNeg && cand < 0) continue;
    set.add(cand);
  }
  while (set.size < 4) set.add(ans + set.size + 1);
  return Array.from(set).sort(() => Math.random() - 0.5);
}

function buildMathQuestions(count = 8) {
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const out = [];

  for (let i = 0; i < count; i++) {
    const mode = i % 6;
    let topic = 'Số học';
    let prompt = '';
    let answerStr = '';
    let wrongPool = [];
    let explanation = '';

    if (mode === 0) {
      // Tìm x bậc nhất: ax + b = c
      topic = 'Đại số (Tìm x)';
      const a = rand(2, 9);
      const x = rand(2, 15);
      const b = rand(1, 20);
      const c = a * x + b;
      prompt = `Tìm x biết: ${a}x + ${b} = ${c}`;
      const choices = pickWrongIntChoices(x, 6, false);
      answerStr = String(x);
      wrongPool = choices.map(String);
      explanation = `${a}x = ${c} − ${b} = ${c - b} ⇒ x = ${c - b} : ${a} = ${x}.`;
    } else if (mode === 1) {
      // Lũy thừa & căn bậc hai
      topic = 'Lũy thừa & Căn bậc hai';
      const bases = [4, 5, 6, 7, 8, 9, 10, 11, 12];
      const r = bases[rand(0, bases.length - 1)];
      const sq = r * r;
      const p = rand(2, 5);
      const addVal = p * p;
      const ans = r + addVal;
      prompt = `Tính giá trị biểu thức: √${sq} + ${p}² = ?`;
      const choices = pickWrongIntChoices(ans, 9, false);
      answerStr = String(ans);
      wrongPool = choices.map(String);
      explanation = `√${sq} = ${r} và ${p}² = ${addVal} ⇒ ${r} + ${addVal} = ${ans}.`;
    } else if (mode === 2) {
      // Tính nhanh biểu thức ngoặc
      topic = 'Tính nhanh';
      const a = rand(12, 45);
      const b = rand(15, 55);
      const m = rand(2, 6);
      const ans = a + b * m;
      prompt = `Tính giá trị: ${a} + ${b} × ${m} = ?`;
      const wrongMulFirst = (a + b) * m;
      const choicesSet = new Set([ans, wrongMulFirst]);
      while (choicesSet.size < 4) choicesSet.add(ans + rand(-12, 14) || ans + 5);
      answerStr = String(ans);
      wrongPool = Array.from(choicesSet).sort(() => Math.random() - 0.5).map(String);
      explanation = `Nhân chia trước, cộng trừ sau: ${b} × ${m} = ${b * m}, rồi ${a} + ${b * m} = ${ans}.`;
    } else if (mode === 3) {
      // Tỉ số phần trăm
      topic = 'Tỉ số phần trăm';
      const pcts = [10, 20, 25, 40, 50, 75];
      const p = pcts[rand(0, pcts.length - 1)];
      const base = rand(2, 16) * 20;
      const ans = Math.round((p * base) / 100);
      prompt = `Tìm ${p}% của ${base}:`;
      const choices = pickWrongIntChoices(ans, 15, false);
      answerStr = String(ans);
      wrongPool = choices.map(String);
      explanation = `${p}% của ${base} = (${p} × ${base}) : 100 = ${ans}.`;
    } else if (mode === 4) {
      // Hình học & Tam giác / Pythagore
      topic = 'Hình học THCS';
      const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15]];
      if (Math.random() < 0.5) {
        const [a, b, c] = triples[rand(0, triples.length - 1)];
        prompt = `Một tam giác vuông có hai cạnh góc vuông dài ${a} cm và ${b} cm. Độ dài cạnh huyền là bao nhiêu?`;
        const choices = pickWrongIntChoices(c, 4, false);
        answerStr = `${c} cm`;
        wrongPool = choices.map(v => `${v} cm`);
        explanation = `Theo định lý Pythagore: c² = ${a}² + ${b}² = ${a * a + b * b} ⇒ c = ${c} cm.`;
      } else {
        const g1 = rand(35, 75);
        const g2 = rand(35, 75);
        const ans = 180 - g1 - g2;
        prompt = `Tam giác ABC có ∠A = ${g1}°, ∠B = ${g2}°. Số đo góc C là bao nhiêu?`;
        const choices = pickWrongIntChoices(ans, 14, false);
        answerStr = `${ans}°`;
        wrongPool = choices.map(v => `${v}°`);
        explanation = `Tổng 3 góc tam giác bằng 180° ⇒ ∠C = 180° − ${g1}° − ${g2}° = ${ans}°.`;
      }
    } else {
      // Dãy số quy luật
      topic = 'Tư duy dãy số';
      const start = rand(2, 10);
      const step = rand(3, 8);
      const seq = [0, 1, 2, 3].map(k => start + k * step);
      const ans = start + 4 * step;
      prompt = `Tìm số tiếp theo của dãy: ${seq.join(', ')}, ... ?`;
      const choices = pickWrongIntChoices(ans, 8, false);
      answerStr = String(ans);
      wrongPool = choices.map(String);
      explanation = `Mỗi số hạng sau hơn số trước đúng ${step} đơn vị ⇒ ${seq[3]} + ${step} = ${ans}.`;
    }

    const answerIndex = wrongPool.indexOf(answerStr);
    out.push({ topic, prompt, options: wrongPool, answerIndex, explanation });
  }
  return out;
}

const SCIENCE_QUESTION_BANK = [
  { topic: '⚡ Vật lý', prompt: 'Một xe đi quãng đường 90 km trong thời gian 1,5 giờ. Tốc độ trung bình của xe là:', options: ['60 km/h', '45 km/h', '75 km/h', '135 km/h'], answerIndex: 0, explanation: 'v = s / t = 90 / 1,5 = 60 km/h.' },
  { topic: '⚡ Vật lý', prompt: 'Đổi tốc độ 72 km/h sang đơn vị m/s:', options: ['20 m/s', '7,2 m/s', '25 m/s', '18 m/s'], answerIndex: 0, explanation: 'Lấy giá trị km/h chia 3,6: 72 : 3,6 = 20 m/s.' },
  { topic: '⚡ Vật lý', prompt: 'Công thức tính khối lượng riêng của một chất là:', options: ['D = m / V', 'D = m × V', 'D = P / V', 'D = V / m'], answerIndex: 0, explanation: 'Khối lượng riêng D bằng khối lượng m chia cho thể tích V (kg/m³).' },
  { topic: '⚡ Vật lý', prompt: 'Theo định luật Ôm, cường độ dòng điện I qua dây dẫn tỉ lệ thuận với hiệu điện thế U và:', options: ['Tỉ lệ nghịch với điện trở R', 'Tỉ lệ thuận với điện trở R', 'Không phụ thuộc vào R', 'Bằng U × R'], answerIndex: 0, explanation: 'I = U / R nên cường độ dòng điện tỉ lệ nghịch với điện trở R.' },
  { topic: '⚡ Vật lý', prompt: 'Ảnh của một vật tạo bởi gương phẳng có tính chất nào?', options: ['Ảnh ảo, kích thước bằng vật', 'Ảnh thật, ngược chiều với vật', 'Ảnh ảo, nhỏ hơn vật', 'Ảnh thật, lớn hơn vật'], answerIndex: 0, explanation: 'Gương phẳng luôn cho ảnh ảo, cùng chiều và bằng kích thước vật.' },
  { topic: '⚡ Vật lý', prompt: 'Đơn vị đo áp suất chuẩn trong hệ SI là:', options: ['Pascal (Pa)', 'Newton (N)', 'Joule (J)', 'Watt (W)'], answerIndex: 0, explanation: 'Áp suất p = F / S có đơn vị là N/m² hay còn gọi là Pascal (Pa).' },
  { topic: '⚡ Vật lý', prompt: 'Một vật có khối lượng 5 kg ở gần mặt đất chịu trọng lực xấp xỉ:', options: ['50 N', '5 N', '0,5 N', '500 N'], answerIndex: 0, explanation: 'P = 10 × m = 10 × 5 = 50 N.' },
  { topic: '⚡ Vật lý', prompt: 'Khi ánh sáng truyền xiên góc từ không khí vào nước, hiện tượng gì xảy ra?', options: ['Khúc xạ ánh sáng', 'Phản xạ toàn phần', 'Nhiễu xạ hoàn toàn', 'Ánh sáng đi thẳng không đổi hướng'], answerIndex: 0, explanation: 'Khi truyền qua mặt phân cách hai môi trường trong suốt khác nhau, tia sáng bị bẻ gãy (khúc xạ).' },
  { topic: '⚡ Vật lý', prompt: 'Nam châm có tính chất hút mạnh nhất ở vị trí nào?', options: ['Hai cực Bắc - Nam của nam châm', 'Chính giữa thanh nam châm', 'Mọi điểm đều bằng nhau', 'Chỉ hút ở cực Bắc'], answerIndex: 0, explanation: 'Từ trường mạnh nhất tập trung ở hai từ cực của nam châm.' },
  { topic: '🧪 Hóa học', prompt: 'Kí hiệu hóa học của nguyên tố Sắt (Iron) là:', options: ['Fe', 'Cu', 'Si', 'Ag'], answerIndex: 0, explanation: 'Fe là kí hiệu hóa học của nguyên tố Sắt (Ferrum).' },
  { topic: '🧪 Hóa học', prompt: 'Phân tử khối của nước (H₂O) bằng bao nhiêu (H=1, O=16)?', options: ['18 amu', '17 amu', '20 amu', '34 amu'], answerIndex: 0, explanation: 'H₂O = 2×1 + 16 = 18 amu (đvC).' },
  { topic: '🧪 Hóa học', prompt: 'Dung dịch có giá trị pH < 7 mang tính chất gì?', options: ['Môi trường Acid (Axit)', 'Môi trường Base (Kiềm)', 'Môi trường Trung tính', 'Không xác định'], answerIndex: 0, explanation: 'pH < 7 là môi trường axit, pH = 7 là trung tính, pH > 7 là môi trường bazơ.' },
  { topic: '🧪 Hóa học', prompt: 'Khí nào làm đục nước vôi trong (dung dịch Ca(OH)₂)?', options: ['CO₂', 'O₂', 'N₂', 'H₂'], answerIndex: 0, explanation: 'CO₂ tác dụng với Ca(OH)₂ tạo kết tủa trắng CaCO₃ làm đục nước vôi trong.' },
  { topic: '🧪 Hóa học', prompt: 'Trong hóa học, quỳ tím chuyển sang màu xanh khi nhúng vào:', options: ['Dung dịch NaOH', 'Dung dịch HCl', 'Nước cất tinh khiết', 'Dung dịch H₂SO₄'], answerIndex: 0, explanation: 'Bazơ/kiềm (như NaOH) làm giấy quỳ tím chuyển màu xanh.' },
  { topic: '🧪 Hóa học', prompt: 'Định luật Bảo toàn khối lượng phát biểu rằng trong phản ứng hóa học:', options: ['Tổng khối lượng chất tham gia bằng tổng khối lượng sản phẩm', 'Khối lượng sản phẩm luôn lớn hơn chất đầu', 'Số phân tử luôn không đổi', 'Thể tích khí luôn bằng nhau'], answerIndex: 0, explanation: 'Số nguyên tử mỗi nguyên tố được bảo toàn nên tổng khối lượng trước và sau phản ứng bằng nhau.' },
  { topic: '🧪 Hóa học', prompt: 'Khí chiếm tỉ lệ lớn nhất (khoảng 78%) trong không khí là:', options: ['Nitrogen (N₂)', 'Oxygen (O₂)', 'Carbon dioxide (CO₂)', 'Argon (Ar)'], answerIndex: 0, explanation: 'Không khí gồm khoảng 78% N₂, 21% O₂ và 1% các khí khác.' },
  { topic: '🧪 Hóa học', prompt: 'Phân tử khối của khí Carbon dioxide (CO₂) với C=12, O=16 là:', options: ['44', '28', '32', '56'], answerIndex: 0, explanation: 'CO₂ = 12 + 2×16 = 44.' },
  { topic: '🧪 Hóa học', prompt: 'Kim loại nào sau đây ở trạng thái lỏng tại nhiệt độ phòng?', options: ['Thủy ngân (Hg)', 'Nhôm (Al)', 'Kẽm (Zn)', 'Đồng (Cu)'], answerIndex: 0, explanation: 'Thủy ngân (Hg) là kim loại duy nhất ở thể lỏng ở điều kiện thường.' },
  { topic: '🌿 Sinh học', prompt: 'Bào quan nào chỉ có ở tế bào thực vật giúp thực hiện quang hợp?', options: ['Lục lạp', 'Ti thể', 'Ribosome', 'Nhân tế bào'], answerIndex: 0, explanation: 'Lục lạp chứa sắc tố diệp lục hấp thụ ánh sáng để tổng hợp chất hữu cơ.' },
  { topic: '🌿 Sinh học', prompt: 'Quá trình quang hợp ở cây xanh giải phóng khí nào ra môi trường?', options: ['Khí O₂ (Oxygen)', 'Khí CO₂', 'Khí N₂', 'Khí Methane'], answerIndex: 0, explanation: 'Cây xanh hấp thụ CO₂ và H₂O dưới ánh sáng để tạo glucose và giải phóng khí O₂.' },
  { topic: '🌿 Sinh học', prompt: 'Nhóm máu nào được gọi là "nhóm máu chuyên cho" hồng cầu (trong hệ ABO)?', options: ['Nhóm máu O', 'Nhóm máu AB', 'Nhóm máu A', 'Nhóm máu B'], answerIndex: 0, explanation: 'Hồng cầu nhóm máu O không có kháng nguyên A, B nên có thể truyền được cho các nhóm A, B, AB, O.' },
  { topic: '🌿 Sinh học', prompt: 'Đơn vị cấu tạo và chức năng cơ bản của mọi cơ thể sống là gì?', options: ['Tế bào', 'Mô', 'Cơ quan', 'Hệ cơ quan'], answerIndex: 0, explanation: 'Mọi sinh vật đều cấu tạo từ tế bào — đơn vị sống nhỏ nhất.' },
  { topic: '🌿 Sinh học', prompt: 'Chất nào đóng vai trò mang và truyền đạt thông tin di truyền chủ yếu ở sinh vật nhân thực?', options: ['DNA (ADN)', 'Glucose', 'Lipit', 'Hemoglobin'], answerIndex: 0, explanation: 'DNA lưu giữ, bảo quản và truyền đạt thông tin di truyền qua các thế hệ.' },
  { topic: '🌿 Sinh học', prompt: 'Cơ quan nào trong hệ hô hấp diễn ra sự trao đổi khí giữa không khí và máu?', options: ['Phổi (Phế nang)', 'Khí quản', 'Thanh quản', 'Thực quản'], answerIndex: 0, explanation: 'Tại các phế nang của phổi, O₂ khuếch tán vào máu và CO₂ khuếch tán ra ngoài.' },
  { topic: '🌿 Sinh học', prompt: 'Trong hệ sinh thái, sinh vật nào giữ vai trò "sinh vật sản xuất"?', options: ['Thực vật xanh & Tảo', 'Động vật ăn thịt', 'Vi khuẩn phân giải', 'Động vật ăn cỏ'], answerIndex: 0, explanation: 'Thực vật xanh tự tổng hợp chất hữu cơ từ chất vô cơ qua quang hợp.' },
  { topic: '🌿 Sinh học', prompt: 'Vitamin nào được tổng hợp chủ yếu khi da người tiếp xúc với ánh nắng nhẹ buổi sáng?', options: ['Vitamin D', 'Vitamin C', 'Vitamin A', 'Vitamin B12'], answerIndex: 0, explanation: 'Tia UV dịu nhẹ giúp chuyển tiền chất dưới da thành Vitamin D hỗ trợ hấp thu Canxi.' }
];

const ENGLISH_QUESTION_BANK = [
  { topic: '📘 Grammar', prompt: 'She usually ______ to school by bicycle every morning.', options: ['goes', 'go', 'going', 'went'], answerIndex: 0, explanation: 'Thì Hiện tại đơn với chủ ngữ số ít "She" và trạng từ "usually" chia động từ "goes".' },
  { topic: '📘 Grammar', prompt: 'Look! The students ______ football in the schoolyard right now.', options: ['are playing', 'play', 'played', 'will play'], answerIndex: 0, explanation: '"Look!" và "right now" là dấu hiệu thì Hiện tại tiếp diễn (are + V-ing).' },
  { topic: '📘 Grammar', prompt: 'If it ______ tomorrow, our class will cancel the picnic.', options: ['rains', 'rained', 'will rain', 'is raining'], answerIndex: 0, explanation: 'Câu điều kiện loại 1: If + Hiện tại đơn ("rains"), mệnh đề chính dùng will + V.' },
  { topic: '📘 Grammar', prompt: 'We have studied English ______ five years.', options: ['for', 'since', 'ago', 'in'], answerIndex: 0, explanation: '"five years" là khoảng thời gian nên đi với "for"; mốc thời gian đi với "since".' },
  { topic: '📘 Grammar', prompt: 'This smart classroom system ______ by our dev team in 2026.', options: ['was built', 'built', 'is building', 'has build'], answerIndex: 0, explanation: 'Câu bị động ở thì Quá khứ đơn (in 2026): was/were + V3/ed ("was built").' },
  { topic: '📘 Grammar', prompt: 'Long MX enjoys ______ funny jokes with his classmates at break time.', options: ['telling', 'to tell', 'tell', 'told'], answerIndex: 0, explanation: 'Sau động từ "enjoy" ta luôn dùng V-ing ("enjoy + V-ing").' },
  { topic: '📘 Grammar', prompt: 'The student ______ won the first prize in Math is my deskmate.', options: ['who', 'which', 'where', 'whose'], answerIndex: 0, explanation: 'Đại từ quan hệ thay cho danh từ chỉ người đóng vai trò chủ ngữ là "who".' },
  { topic: '📘 Grammar', prompt: 'If I ______ a bird, I would fly around the world.', options: ['were', 'am', 'will be', 'have been'], answerIndex: 0, explanation: 'Câu điều kiện loại 2 giả định không có thật ở hiện tại: dùng "were" cho mọi chủ ngữ.' },
  { topic: '🔤 Vocabulary', prompt: 'Chọn từ trái nghĩa (Opposite) với "ancient":', options: ['modern', 'old', 'historic', 'traditional'], answerIndex: 0, explanation: '"ancient" nghĩa là cổ xưa; trái nghĩa với nó là "modern" (hiện đại).' },
  { topic: '🔤 Vocabulary', prompt: 'My teacher always ______ us to try our best before exams.', options: ['encourages', 'prevents', 'ignores', 'forgets'], answerIndex: 0, explanation: '"encourage + O + to V" nghĩa là khích lệ/động viên ai làm gì.' },
  { topic: '🔤 Vocabulary', prompt: 'I am looking forward to ______ my grandparents next Sunday.', options: ['visiting', 'visit', 'visited', 'be visit'], answerIndex: 0, explanation: 'Cấu trúc "look forward to + V-ing / N": mong đợi điều gì.' },
  { topic: '🔤 Vocabulary', prompt: 'Students are interested ______ joining the weekend Science Club.', options: ['in', 'on', 'at', 'with'], answerIndex: 0, explanation: 'Giới từ đi cố định với "interested" là "in" (interested in).' },
  { topic: '🔤 Vocabulary', prompt: 'Turn ______ the lights when you leave the classroom to save energy.', options: ['off', 'on', 'up', 'into'], answerIndex: 0, explanation: '"turn off" = tắt (đèn/thiết bị); "turn on" = bật.' },
  { topic: '🔤 Vocabulary', prompt: 'Chọn từ đồng nghĩa (Synonym) với "enormous":', options: ['huge', 'tiny', 'narrow', 'weak'], answerIndex: 0, explanation: '"enormous" và "huge" đều mang nghĩa to lớn, khổng lồ.' },
  { topic: '🛠️ Sentence Fix', prompt: 'Hoàn thành câu: "Although he was tired, ______"', options: ['he finished his homework.', 'but he finished his homework.', 'so he finished his homework.', 'because he finished his homework.'], answerIndex: 0, explanation: 'Trong tiếng Anh, đã dùng "Although" thì KHÔNG dùng thêm "but" ở mệnh đề sau.' },
  { topic: '🛠️ Sentence Fix', prompt: 'Chọn câu hỏi đuôi đúng: "Minh didn\'t forget his textbook, ______?"', options: ['did he', 'didn\'t he', 'does he', 'was he'], answerIndex: 0, explanation: 'Mệnh đề chính phủ định quá khứ đơn ("didn\'t forget") ⇒ câu hỏi đuôi khẳng định "did he".' },
  { topic: '🛠️ Sentence Fix', prompt: 'Sắp xếp thành câu hoàn chỉnh: "used / to / walk / We / to school / ."', options: ['We used to walk to school.', 'We walk used to to school.', 'To school walk we used to.', 'We to walk used to school.'], answerIndex: 0, explanation: 'Cấu trúc "used to + V-inf": đã từng làm gì trong quá khứ.' },
  { topic: '📘 Grammar', prompt: 'While my mom was cooking dinner, the phone ______.', options: ['rang', 'rings', 'was ringing', 'has rung'], answerIndex: 0, explanation: 'Một hành động đang xảy ra (was cooking) thì hành động khác xen vào chia Quá khứ đơn ("rang").' },
  { topic: '📘 Grammar', prompt: 'Mount Fansipan is ______ mountain in Vietnam.', options: ['the highest', 'higher than', 'as high as', 'most high'], answerIndex: 0, explanation: 'So sánh nhất với tính từ ngắn "high": "the + adj-est" ⇒ "the highest".' },
  { topic: '🔤 Vocabulary', prompt: 'Don\'t ______ up! Every mistake helps you learn better.', options: ['give', 'take', 'put', 'make'], answerIndex: 0, explanation: '"give up" nghĩa là bỏ cuộc / từ bỏ.' },
  { topic: '📘 Grammar', prompt: 'Nam asked me where I ______ the previous weekend.', options: ['had gone', 'go', 'will go', 'am going'], answerIndex: 0, explanation: 'Câu tường thuật lùi thì từ Quá khứ đơn sang Quá khứ hoàn thành ("had + V3/ed").' },
  { topic: '🔤 Vocabulary', prompt: 'Which word has a different underlined stress/ending sound? "watched, cooked, washed, ______"', options: ['played', 'stopped', 'missed', 'laughed'], answerIndex: 0, explanation: '"played" tận cùng phát âm /d/, còn watched/cooked/washed phát âm /t/.' },
  { topic: '📘 Grammar', prompt: 'Neither Lan nor her friends ______ ready for the contest yet.', options: ['are', 'is', 'was', 'has been'], answerIndex: 0, explanation: 'Cấu trúc "Neither S1 nor S2" chia động từ theo chủ ngữ gần nhất (her friends -> số nhiều "are").' },
  { topic: '🔤 Vocabulary', prompt: 'A person who designs buildings and houses is called an ______.', options: ['architect', 'astronaut', 'accountant', 'author'], answerIndex: 0, explanation: '"architect" nghĩa là kiến trúc sư.' },
  { topic: '🛠️ Sentence Fix', prompt: 'She speaks English ______ than she did last year.', options: ['more fluently', 'fluentlier', 'most fluently', 'as fluently'], answerIndex: 0, explanation: 'So sánh hơn với trạng từ dài "fluently": "more fluently than".' }
];

function buildCuratedGameRound(bank, count = 8) {
  const shuffled = [...bank].sort(() => Math.random() - 0.5).slice(0, count);
  return shuffled.map(q => {
    const tagged = q.options.map((text, i) => ({ text, isAns: i === q.answerIndex }));
    tagged.sort(() => Math.random() - 0.5);
    return {
      topic: q.topic,
      prompt: q.prompt,
      options: tagged.map(o => o.text),
      answerIndex: tagged.findIndex(o => o.isAns),
      explanation: q.explanation
    };
  });
}

const VALID_GAMES = {
  math: { id: 'math', name: 'Giải Toán Thần Tốc', subject: 'Toán học', icon: '🧮', questionCount: 8, timeLimitSec: 120 },
  science: { id: 'science', name: 'Thử Thách Giải KHTN', subject: 'Khoa học tự nhiên', icon: '🔬', questionCount: 8, timeLimitSec: 120 },
  english: { id: 'english', name: 'Đấu Trường Tiếng Anh', subject: 'Tiếng Anh', icon: '🌍', questionCount: 8, timeLimitSec: 120 }
};

// ===== API TRUYỆN CƯỜI LONG MX (AUTO WEEKLY + XÓA SAU 30 NGÀY) =====
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const syncInfo = await syncWeeklyLongMxAndCleanup(db);

    const [customSnap, reactSnap, metaSnap] = await Promise.all([
      db.ref('entertainmentJokes').limitToLast(100).once('value'),
      db.ref('entertainmentReactions').once('value'),
      db.ref('entertainmentMeta').once('value')
    ]);

    const customRaw = customSnap.val() || {};
    const reactRaw = reactSnap.val() || {};
    const meta = metaSnap.val() || {};
    const myUid = req.session?.user?.uid || '';
    const now = Date.now();

    const jokes = Object.values(customRaw)
      .filter(j => j && typeof j === 'object')
      .map(j => {
        const rMap = reactRaw[j.id] || {};
        const createdAt = Number(j.createdAt || now);
        const expiresAt = Number(j.expiresAt || createdAt + THIRTY_DAYS_MS);
        const daysLeft = Math.max(0, Math.ceil((expiresAt - now) / 86400000));
        return {
          ...j,
          expiresAt,
          daysLeft,
          hahaCount: Object.keys(rMap).length,
          hasReacted: Boolean(myUid && rMap[myUid])
        };
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const weekInfo = getLongMxWeekInfo(now);
    const weekendStatus = getWeekendGameStatus(now);

    res.json({
      success: true,
      jokes,
      schedule: {
        currentWeekKey: weekInfo.weekKey,
        mondayLabel: weekInfo.mondayLabel,
        nextWeeklyPostAt: weekInfo.nextWeeklyPostAt,
        lastAutoPostedAt: meta.lastAutoPostedAt || null,
        lastIssueNumber: meta.lastIssueNumber || jokes.length,
        retentionDays: 30,
        purgedOldCount: syncInfo.deletedCount || 0
      },
      weekendStatus
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Admin kích hoạt đăng ngay 1 số Long MX ngẫu nhiên (ngoài lịch tự động thứ 2 hàng tuần)
router.post('/weekly-trigger', requireAdmin, jokeLimiter, async (req, res) => {
  try {
    const db = getDB();
    await syncWeeklyLongMxAndCleanup(db, true);
    const [jokesSnap, metaSnap] = await Promise.all([
      db.ref('entertainmentJokes').once('value'),
      db.ref('entertainmentMeta').once('value')
    ]);
    const activeJokes = Object.values(jokesSnap.val() || {}).filter(Boolean);
    const meta = metaSnap.val() || {};
    const posted = await publishRandomWeeklyJoke(db, activeJokes, meta, getLongMxWeekInfo().weekKey);
    res.json({ success: true, joke: { ...posted, daysLeft: 30, hahaCount: 0, hasReacted: false } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Đóng góp truyện cười mới (cũng tự động hết hạn sau 30 ngày)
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
    const now = Date.now();

    const ref = db.ref('entertainmentJokes').push();
    const item = {
      id: ref.key,
      title: cleanTitle.slice(0, 120),
      content: cleanContent.slice(0, 1500),
      category,
      authorUid: req.session.user.uid,
      authorName: uData.nickname || uData.fullName || req.session.user.fullName || req.session.user.email,
      source: 'community',
      builtin: false,
      createdAt: now,
      expiresAt: now + THIRTY_DAYS_MS
    };

    await ref.set(item);
    res.json({ success: true, joke: { ...item, daysLeft: 30, hahaCount: 0, hasReacted: false } });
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

// Xóa truyện cười (Author hoặc Staff)
router.delete('/:id', requireAuth, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`entertainmentJokes/${req.params.id}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy truyện này!' });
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

// ===== API MINIGAME CUỐI TUẦN T7 & CN (TOÁN, KHTN, TIẾNG ANH) =====
router.get('/minigames/status', async (req, res) => {
  try {
    const db = getDB();
    const status = getWeekendGameStatus();
    const myUid = req.session?.user?.uid || '';

    const boardSnap = await db.ref(`entertainmentMinigames/${status.weekendKey}`).once('value');
    const boardRaw = boardSnap.val() || {};

    const games = Object.values(VALID_GAMES).map(g => {
      const gameEntries = Object.values(boardRaw[g.id] || {})
        .filter(Boolean)
        .sort((a, b) => (b.bestScore - a.bestScore) || (a.bestTimeSec - b.bestTimeSec) || ((b.updatedAt || 0) - (a.updatedAt || 0)));

      const myRecord = myUid && boardRaw[g.id]?.[myUid] ? boardRaw[g.id][myUid] : null;
      return {
        ...g,
        leaderboard: gameEntries.slice(0, 5),
        totalPlayers: gameEntries.length,
        myBestScore: myRecord?.bestScore ?? null,
        myPlays: myRecord?.plays ?? 0
      };
    });

    res.json({ success: true, status, games });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/minigames/:gameId/play', requireAuth, jokeLimiter, (req, res) => {
  const gameId = req.params.gameId;
  const gameMeta = VALID_GAMES[gameId];
  if (!gameMeta) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy minigame này!' });
  }

  const status = getWeekendGameStatus();
  if (!status.isWeekendOpen) {
    return res.status(403).json({
      success: false,
      code: 'WEEKEND_ONLY',
      status,
      message: `Minigame chỉ mở vào Thứ 7 và Chủ Nhật hàng tuần (hiện tại là ${status.vietnamDayName} theo giờ Việt Nam)!`
    });
  }

  let questions = [];
  if (gameId === 'math') questions = buildMathQuestions(gameMeta.questionCount);
  else if (gameId === 'science') questions = buildCuratedGameRound(SCIENCE_QUESTION_BANK, gameMeta.questionCount);
  else if (gameId === 'english') questions = buildCuratedGameRound(ENGLISH_QUESTION_BANK, gameMeta.questionCount);

  const now = Date.now();
  const roundToken = sealRoundPayload({
    gameId,
    uid: req.session.user.uid,
    weekendKey: status.weekendKey,
    startedAt: now,
    questions: questions.map(q => ({
      answerIndex: q.answerIndex,
      explanation: q.explanation,
      prompt: q.prompt,
      options: q.options
    }))
  });

  // Trả câu hỏi KHÔNG kèm answerIndex để chống xem trước đáp án
  const publicQuestions = questions.map((q, index) => ({
    index,
    topic: q.topic,
    prompt: q.prompt,
    options: q.options
  }));

  res.json({
    success: true,
    game: gameMeta,
    roundToken,
    timeLimitSec: gameMeta.timeLimitSec,
    questions: publicQuestions
  });
});

router.post('/minigames/:gameId/submit', requireAuth, jokeLimiter, async (req, res) => {
  const gameId = req.params.gameId;
  if (!VALID_GAMES[gameId]) {
    return res.status(404).json({ success: false, message: 'Minigame không hợp lệ!' });
  }

  const status = getWeekendGameStatus();
  if (!status.isWeekendOpen) {
    return res.status(403).json({
      success: false,
      code: 'WEEKEND_ONLY',
      message: 'Minigame đã đóng! Hẹn gặp lại bạn vào Thứ 7 và Chủ Nhật tuần tới.'
    });
  }

  const { roundToken, answers } = req.body || {};
  if (!roundToken || !Array.isArray(answers)) {
    return res.status(400).json({ success: false, message: 'Dữ liệu bài làm không hợp lệ!' });
  }

  let payload;
  try {
    payload = unsealRoundPayload(roundToken);
  } catch {
    return res.status(400).json({ success: false, message: 'Phiên minigame không hợp lệ hoặc đã hỏng!' });
  }

  if (payload.uid !== req.session.user.uid || payload.gameId !== gameId) {
    return res.status(403).json({ success: false, message: 'Mã lượt chơi không khớp với tài khoản hiện tại!' });
  }

  const elapsedSec = Math.max(1, Math.round((Date.now() - Number(payload.startedAt || Date.now())) / 1000));
  if (Date.now() - Number(payload.startedAt || 0) > ROUND_TTL_MS) {
    return res.status(400).json({ success: false, message: 'Lượt chơi đã quá thời hạn hiệu lực, hãy bắt đầu lượt mới!' });
  }

  let correctCount = 0;
  let maxStreak = 0;
  let currentStreak = 0;
  const details = payload.questions.map((q, idx) => {
    const chosen = answers[idx] === null || answers[idx] === undefined ? -1 : Number(answers[idx]);
    const isCorrect = chosen === q.answerIndex;
    if (isCorrect) {
      correctCount++;
      currentStreak++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else {
      currentStreak = 0;
    }
    return {
      index: idx,
      prompt: q.prompt,
      options: q.options,
      chosenIndex: chosen,
      correctIndex: q.answerIndex,
      isCorrect,
      explanation: q.explanation
    };
  });

  const baseScore = correctCount * 10;
  const streakBonus = maxStreak >= 3 ? maxStreak * 2 : 0;
  const timeBonus = correctCount >= 4 && elapsedSec <= 120 ? Math.max(0, Math.round((120 - elapsedSec) / 10)) : 0;
  const totalScore = baseScore + streakBonus + timeBonus;

  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const [uSnap, prevSnap] = await Promise.all([
      db.ref(`users/${uid}`).once('value'),
      db.ref(`entertainmentMinigames/${status.weekendKey}/${gameId}/${uid}`).once('value')
    ]);
    const uData = uSnap.val() || {};
    const prev = prevSnap.val() || {};

    const bestScore = Math.max(Number(prev.bestScore || 0), totalScore);
    const bestTimeSec =
      totalScore > Number(prev.bestScore || -1)
        ? elapsedSec
        : totalScore === Number(prev.bestScore || 0)
          ? Math.min(Number(prev.bestTimeSec || elapsedSec), elapsedSec)
          : Number(prev.bestTimeSec || elapsedSec);

    await db.ref(`entertainmentMinigames/${status.weekendKey}/${gameId}/${uid}`).set({
      uid,
      name: uData.nickname || uData.fullName || req.session.user.fullName || req.session.user.email,
      classId: uData.classId || '',
      bestScore,
      lastScore: totalScore,
      bestTimeSec,
      plays: Number(prev.plays || 0) + 1,
      updatedAt: Date.now()
    });

    res.json({
      success: true,
      result: {
        gameId,
        totalQuestions: payload.questions.length,
        correctCount,
        baseScore,
        streakBonus,
        timeBonus,
        totalScore,
        bestScore,
        elapsedSec,
        details
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ===== API NGHE NHẠC HỌC ĐƯỜNG (BUILTIN LOFI/FOCUS + PLAYLIST CHUNG LỚP) =====
const BUILTIN_STUDY_TRACKS = [
  {
    id: 'synth_lofi_rain',
    title: 'Lo-Fi Mưa Rơi Ôn Bài',
    artist: 'RMClass Audio Studio',
    category: '🎧 Nhạc Nền Học Bài',
    kind: 'synth',
    synthPreset: 'lofi_rain',
    durationLabel: 'Vô hạn (Loop)',
    builtin: true
  },
  {
    id: 'synth_piano_study',
    title: 'Piano Nhẹ Nhàng Giờ Tự Học',
    artist: 'RMClass Audio Studio',
    category: '🎧 Nhạc Nền Học Bài',
    kind: 'synth',
    synthPreset: 'piano_study',
    durationLabel: 'Vô hạn (Loop)',
    builtin: true
  },
  {
    id: 'synth_cafe_chill',
    title: 'Quán Cà Phê Tập Trung',
    artist: 'RMClass Audio Studio',
    category: '🎧 Nhạc Nền Học Bài',
    kind: 'synth',
    synthPreset: 'cafe_rhodes',
    durationLabel: 'Vô hạn (Loop)',
    builtin: true
  },
  {
    id: 'synth_guitar_yard',
    title: 'Guitar Mộc Sân Trường',
    artist: 'RMClass Audio Studio',
    category: '🎧 Nhạc Nền Học Bài',
    kind: 'synth',
    synthPreset: 'acoustic_pluck',
    durationLabel: 'Vô hạn (Loop)',
    builtin: true
  },
  {
    id: 'synth_night_pad',
    title: 'Thư Giãn Cuối Tuần',
    artist: 'RMClass Audio Studio',
    category: '🎧 Nhạc Nền Học Bài',
    kind: 'synth',
    synthPreset: 'dream_pad',
    durationLabel: 'Vô hạn (Loop)',
    builtin: true
  },
  {
    id: 'synth_pomodoro',
    title: 'Sóng Tập Trung Pomodoro',
    artist: 'RMClass Audio Studio',
    category: '🎧 Nhạc Nền Học Bài',
    kind: 'synth',
    synthPreset: 'deep_focus',
    durationLabel: 'Vô hạn (Loop)',
    builtin: true
  }
];

const VALID_MUSIC_CATEGORIES = new Set(['Lo-Fi / Học bài', 'Nhạc trẻ / Chill', 'Nhạc không lời', 'Khác']);

function parseMusicUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  const u = new URL(s);
  if (u.protocol !== 'https:') {
    throw new Error('Link nhạc phải bắt đầu bằng https:// an toàn!');
  }
  let youtubeId = '';
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    youtubeId = u.pathname.replace('/', '').split('/')[0];
  } else if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (u.pathname === '/watch') youtubeId = u.searchParams.get('v') || '';
    else if (u.pathname.startsWith('/embed/') || u.pathname.startsWith('/shorts/')) {
      youtubeId = u.pathname.split('/')[2] || '';
    }
  }
  if (youtubeId && /^[a-zA-Z0-9_-]{6,20}$/.test(youtubeId)) {
    return { url: u.toString(), kind: 'youtube', youtubeId };
  }
  return { url: u.toString(), kind: 'audio', youtubeId: '' };
}

router.get('/music', async (req, res) => {
  try {
    const db = getDB();
    const [musicSnap, likesSnap] = await Promise.all([
      db.ref('entertainmentMusic').limitToLast(80).once('value'),
      db.ref('entertainmentMusicLikes').once('value')
    ]);
    const rawTracks = Object.values(musicSnap.val() || {}).filter(Boolean);
    const likesRaw = likesSnap.val() || {};
    const myUid = req.session?.user?.uid || '';

    const sharedTracks = rawTracks
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .map(t => ({ ...t, builtin: false }));

    const tracks = [...BUILTIN_STUDY_TRACKS, ...sharedTracks].map(t => {
      const lMap = likesRaw[t.id] || {};
      return {
        ...t,
        likeCount: Object.keys(lMap).length,
        hasLiked: Boolean(myUid && lMap[myUid])
      };
    });

    res.json({ success: true, tracks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/music', requireAuth, jokeLimiter, async (req, res) => {
  const title = (req.body?.title || '').toString().trim().slice(0, 120);
  const artist = (req.body?.artist || '').toString().trim().slice(0, 80);
  const category = VALID_MUSIC_CATEGORIES.has(req.body?.category) ? req.body.category : 'Lo-Fi / Học bài';

  if (!title || !req.body?.url) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập Tên bài hát và Link nhạc HTTPS!' });
  }

  let parsed;
  try {
    parsed = parseMusicUrl(req.body.url);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message || 'Link nhạc HTTPS không hợp lệ!' });
  }

  try {
    const db = getDB();
    const uSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = uSnap.val() || {};
    const ref = db.ref('entertainmentMusic').push();
    const item = {
      id: ref.key,
      title,
      artist: artist || 'Sưu tầm lớp học',
      category,
      url: parsed.url,
      kind: parsed.kind,
      youtubeId: parsed.youtubeId,
      addedByUid: req.session.user.uid,
      addedByName: uData.nickname || uData.fullName || req.session.user.fullName || req.session.user.email,
      builtin: false,
      createdAt: Date.now()
    };
    await ref.set(item);
    res.json({ success: true, track: { ...item, likeCount: 0, hasLiked: false } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/music/:id/like', requireAuth, jokeLimiter, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const ref = db.ref(`entertainmentMusicLikes/${req.params.id}/${uid}`);
    const snap = await ref.once('value');
    if (snap.exists()) {
      await ref.remove();
      return res.json({ success: true, liked: false });
    }
    await ref.set(true);
    res.json({ success: true, liked: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/music/:id', requireAuth, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`entertainmentMusic/${req.params.id}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài hát này!' });
    }
    const item = snap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && item.addedByUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa bài hát này!' });
    }
    await ref.remove();
    await db.ref(`entertainmentMusicLikes/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
