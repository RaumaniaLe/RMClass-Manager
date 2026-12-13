const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getDB } = require('../middleware/firebase');
const { createRateLimiter, validateParams, parseMusicSourceUrl } = require('../middleware/security');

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

// Minigame mở cả tuần (Thứ 2 → Chủ Nhật), mỗi ngày tự động random 6 môn đa dạng (xoay vòng lúc 00:00 giờ VN)
function seededPickIds(ids, count, seedKey) {
  return [...ids]
    .map(id => ({
      id,
      rank: crypto.createHash('sha256').update(`${seedKey}:${id}`).digest('hex')
    }))
    .sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0))
    .slice(0, count)
    .map(x => x.id);
}

function selectDailyRandomGameIds(dailyKey) {
  const tnPicked = seededPickIds(['math', 'physics', 'chemistry', 'biology', 'english'], 2, `${dailyKey}:tn`);
  const xhPicked = seededPickIds(['literature', 'history', 'geography', 'civics'], 2, `${dailyKey}:xh`);
  const techPicked = seededPickIds(['informatics', 'technology'], 1, `${dailyKey}:tech`);
  const artPicked = seededPickIds(['art', 'music'], 1, `${dailyKey}:art`);
  return [...tnPicked, ...xhPicked, ...techPicked, ...artPicked];
}

function getDailyMinigameStatus(ts = Date.now()) {
  const vn = toVNDate(ts);
  const day = vn.getDay(); // 0 = CN..6 = T7
  const dayNames = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const dailyKey = formatYMD(vn);
  const weekInfo = getLongMxWeekInfo(ts);

  const nextMidnight = new Date(vn);
  nextMidnight.setDate(vn.getDate() + 1);
  nextMidnight.setHours(0, 0, 0, 0);

  const msOffsetFromVN = ts - vn.getTime();
  const nextRotationAt = nextMidnight.getTime() + msOffsetFromVN;
  const todayGameIds = selectDailyRandomGameIds(dailyKey);

  return {
    isWeekendOpen: true,
    isOpen: true,
    vietnamDay: day,
    vietnamDayName: dayNames[day],
    dailyKey,
    weekKey: weekInfo.weekKey,
    weekendKey: weekInfo.weekKey,
    todayGameIds,
    openCount: todayGameIds.length,
    totalCount: 13,
    nextOpenAt: null,
    closesAt: nextRotationAt,
    nextRotationAt,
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

// ===== NGÂN HÀNG CÂU HỎI 13 MINIGAME TRONG TUẦN (TOÁN, LÝ, HÓA, SINH, ANH, VĂN, SỬ, ĐỊA, TIN, GDCD, CÔNG NGHỆ, VẼ, ÂM NHẠC) =====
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
    const mode = i % 9;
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
    } else if (mode === 5) {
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
    } else if (mode === 6) {
      // Hằng đẳng thức đáng nhớ
      topic = 'Hằng đẳng thức';
      const a = rand(12, 39);
      const b = rand(2, 11);
      const ans = a * a - b * b;
      prompt = `Tính nhanh bằng hằng đẳng thức: ${a}² − ${b}² = ?`;
      const choices = pickWrongIntChoices(ans, 24, false);
      answerStr = String(ans);
      wrongPool = choices.map(String);
      explanation = `Áp dụng A² − B² = (A − B)(A + B) = (${a} − ${b})(${a} + ${b}) = ${a - b} × ${a + b} = ${ans}.`;
    } else if (mode === 7) {
      // Toán năng suất / Tỉ lệ nghịch
      topic = 'Tỉ lệ nghịch';
      const workers1 = rand(4, 9);
      const factor = rand(2, 4);
      const days2 = rand(3, 8);
      const days1 = days2 * factor;
      const workers2 = workers1 * factor;
      prompt = `${workers1} bạn cùng dọn vệ sinh xong sân trường trong ${days1} giờ (năng suất như nhau). Nếu có ${workers2} bạn thì làm xong trong mấy giờ?`;
      const choices = pickWrongIntChoices(days2, 5, false).filter(v => v > 0);
      while (choices.length < 4) choices.push(days2 + choices.length + 1);
      answerStr = `${days2} giờ`;
      wrongPool = choices.slice(0, 4).map(v => `${v} giờ`);
      explanation = `Số người và thời gian tỉ lệ nghịch: (${workers1} × ${days1}) : ${workers2} = ${days2} giờ.`;
    } else {
      // Hình học không gian & Diện tích
      topic = 'Hình học thực tế';
      const w = rand(4, 12);
      const l = w + rand(2, 7);
      const ans = (w + l) * 2;
      const area = w * l;
      if (Math.random() < 0.5) {
        prompt = `Một hình chữ nhật có chiều rộng ${w} cm và diện tích ${area} cm². Chu vi hình chữ nhật đó là:`;
        const choices = pickWrongIntChoices(ans, 10, false);
        answerStr = `${ans} cm`;
        wrongPool = choices.map(v => `${v} cm`);
        explanation = `Chiều dài = ${area} : ${w} = ${l} cm ⇒ Chu vi = 2 × (${w} + ${l}) = ${ans} cm.`;
      } else {
        const edge = rand(3, 9);
        const cubeArea = 6 * edge * edge;
        prompt = `Một hình lập phương có cạnh dài ${edge} cm. Diện tích toàn phần của hình lập phương là:`;
        const choices = pickWrongIntChoices(cubeArea, 18, false);
        answerStr = `${cubeArea} cm²`;
        wrongPool = choices.map(v => `${v} cm²`);
        explanation = `Hình lập phương có 6 mặt vuông bằng nhau ⇒ Stp = 6 × ${edge}² = ${cubeArea} cm².`;
      }
    }

    const answerIndex = wrongPool.indexOf(answerStr);
    out.push({ topic, prompt, options: wrongPool, answerIndex, explanation });
  }
  return out;
}

const PHYSICS_QUESTION_BANK = [
  { topic: 'Cơ học - Tốc độ', prompt: 'Một xe đi quãng đường 90 km trong thời gian 1,5 giờ. Tốc độ trung bình của xe là:', options: ['60 km/h', '45 km/h', '75 km/h', '135 km/h'], answerIndex: 0, explanation: 'v = s / t = 90 / 1,5 = 60 km/h.' },
  { topic: 'Cơ học - Đổi đơn vị', prompt: 'Đổi tốc độ 72 km/h sang đơn vị m/s:', options: ['20 m/s', '7,2 m/s', '25 m/s', '18 m/s'], answerIndex: 0, explanation: 'Lấy giá trị km/h chia 3,6: 72 : 3,6 = 20 m/s.' },
  { topic: 'Khối lượng riêng', prompt: 'Công thức tính khối lượng riêng của một chất là:', options: ['D = m / V', 'D = m × V', 'D = P / V', 'D = V / m'], answerIndex: 0, explanation: 'Khối lượng riêng D bằng khối lượng m chia cho thể tích V (kg/m³).' },
  { topic: 'Điện học', prompt: 'Theo định luật Ôm, cường độ dòng điện I qua dây dẫn tỉ lệ thuận với hiệu điện thế U và:', options: ['Tỉ lệ nghịch với điện trở R', 'Tỉ lệ thuận với điện trở R', 'Không phụ thuộc vào R', 'Bằng U × R'], answerIndex: 0, explanation: 'I = U / R nên cường độ dòng điện tỉ lệ nghịch với điện trở R.' },
  { topic: 'Quang học', prompt: 'Ảnh của một vật tạo bởi gương phẳng có tính chất nào?', options: ['Ảnh ảo, kích thước bằng vật', 'Ảnh thật, ngược chiều với vật', 'Ảnh ảo, nhỏ hơn vật', 'Ảnh thật, lớn hơn vật'], answerIndex: 0, explanation: 'Gương phẳng luôn cho ảnh ảo, cùng chiều và bằng kích thước vật.' },
  { topic: 'Áp suất', prompt: 'Đơn vị đo áp suất chuẩn trong hệ SI là:', options: ['Pascal (Pa)', 'Newton (N)', 'Joule (J)', 'Watt (W)'], answerIndex: 0, explanation: 'Áp suất p = F / S có đơn vị là N/m² hay còn gọi là Pascal (Pa).' },
  { topic: 'Trọng lực', prompt: 'Một vật có khối lượng 5 kg ở gần mặt đất chịu trọng lực xấp xỉ:', options: ['50 N', '5 N', '0,5 N', '500 N'], answerIndex: 0, explanation: 'P = 10 × m = 10 × 5 = 50 N.' },
  { topic: 'Quang học', prompt: 'Khi ánh sáng truyền xiên góc từ không khí vào nước, hiện tượng gì xảy ra?', options: ['Khúc xạ ánh sáng', 'Phản xạ toàn phần', 'Nhiễu xạ hoàn toàn', 'Ánh sáng đi thẳng không đổi hướng'], answerIndex: 0, explanation: 'Khi truyền qua mặt phân cách hai môi trường trong suốt khác nhau, tia sáng bị bẻ gãy (khúc xạ).' },
  { topic: 'Từ trường', prompt: 'Nam châm có tính chất hút mạnh nhất ở vị trí nào?', options: ['Hai cực Bắc - Nam của nam châm', 'Chính giữa thanh nam châm', 'Mọi điểm đều bằng nhau', 'Chỉ hút ở cực Bắc'], answerIndex: 0, explanation: 'Từ trường mạnh nhất tập trung ở hai từ cực của nam châm.' },
  { topic: 'Lực đẩy Ác-si-mét', prompt: 'Công thức tính lực đẩy Ác-si-mét tác dụng lên vật nhúng trong chất lỏng là:', options: ['F_A = d × V', 'F_A = m / V', 'F_A = d / V', 'F_A = P + V'], answerIndex: 0, explanation: 'Lực đẩy Ác-si-mét bằng trọng lượng riêng chất lỏng (d) nhân thể tích phần chất lỏng bị chiếm chỗ (V).' },
  { topic: 'Công & Công suất', prompt: 'Đơn vị đo công suất cơ học và công suất điện trong hệ SI là:', options: ['Watt (W)', 'Joule (J)', 'Newton (N)', 'Volt (V)'], answerIndex: 0, explanation: 'Công suất P = A / t đo bằng Joule trên giây gọi là Watt (W).' },
  { topic: 'Nhiệt học', prompt: 'Công thức tính nhiệt lượng Q vật thu vào để tăng nhiệt độ Δt là:', options: ['Q = m × c × Δt', 'Q = m × c / Δt', 'Q = c × Δt / m', 'Q = P × t / c'], answerIndex: 0, explanation: 'Nhiệt lượng phụ thuộc khối lượng m, nhiệt dung riêng c và độ tăng nhiệt độ Δt.' },
  { topic: 'Năng lượng', prompt: 'Khi một quả bóng rơi tự do từ trên cao xuống đất, sự chuyển hóa cơ năng nào diễn ra?', options: ['Thế năng chuyển hóa dần thành động năng', 'Động năng chuyển hóa thành thế năng', 'Hóa năng chuyển hóa thành quang năng', 'Nhiệt năng biến mất hoàn toàn'], answerIndex: 0, explanation: 'Độ cao giảm nên thế năng giảm, đồng thời vận tốc tăng làm động năng tăng.' },
  { topic: 'Quang học', prompt: 'Chùm tia tới song song với trục chính chiếu qua thấu kính hội tụ sẽ cho chùm tia ló thế nào?', options: ['Hội tụ tại tiêu điểm F của thấu kính', 'Loe rộng ra mãi không cắt nhau', 'Phản xạ quay ngược lại nguồn sáng', 'Bị hấp thụ hoàn toàn không đi qua kính'], answerIndex: 0, explanation: 'Đặc trưng của thấu kính hội tụ là làm các tia sáng song song hội tụ tại tiêu điểm.' },
  { topic: 'Điện học', prompt: 'Dòng điện chạy trong dây dẫn kim loại là dòng chuyển dời có hướng của hạt nào?', options: ['Các electron tự do', 'Các hạt proton đứng yên', 'Các nguyên tử đồng trung hòa', 'Các hạt nhân nguyên tử'], answerIndex: 0, explanation: 'Trong kim loại, electron tự do tách khỏi nguyên tử và dịch chuyển tạo dòng điện.' },
  { topic: 'Âm học', prompt: 'Độ cao (tiếng bổng hay tiếng trầm) của âm thanh phụ thuộc trực tiếp vào đại lượng nào?', options: ['Tần số dao động (Hz)', 'Biên độ dao động của nguồn âm', 'Màu sắc của vật phát âm', 'Khối lượng người nghe'], answerIndex: 0, explanation: 'Tần số dao động càng lớn thì âm phát ra càng cao (bổng), tần số nhỏ âm càng trầm.' },
  { topic: 'Âm học', prompt: 'Âm thanh KHÔNG thể truyền qua môi trường nào sau đây?', options: ['Chân không', 'Không khí', 'Nước biển', 'Thanh thép'], answerIndex: 0, explanation: 'Sóng âm là sóng cơ học cần vật chất đàn hồi để lan truyền, nên không truyền được trong chân không.' },
  { topic: 'Cơ học - Đòn bẩy', prompt: 'Dụng cụ nào sau đây hoạt động dựa trên nguyên tắc đòn bẩy?', options: ['Cái kéo cắt giấy và búa nhổ đinh', 'Nhiệt kế thủy ngân', 'Nam châm điện', 'Gương cầu lồi ở ngã tư'], answerIndex: 0, explanation: 'Kéo, kìm, búa nhổ đinh đều tận dụng điểm tựa và cánh tay đòn để lợi về lực hoặc đường đi.' },
  { topic: 'Điện học', prompt: 'Hai bóng đèn giống nhau mắc SONG SONG vào nguồn điện 6V thì hiệu điện thế hai đầu mỗi đèn là:', options: ['6V', '3V', '12V', '0V'], answerIndex: 0, explanation: 'Trong đoạn mạch mắc song song, hiệu điện thế giữa các nhánh song song đều bằng nhau: U = U₁ = U₂ = 6V.' },
  { topic: 'Nhiệt học', prompt: 'Khi đun nước trong ấm kim loại, nhiệt truyền từ ngọn lửa qua đáy ấm vào nước chủ yếu bằng hai hình thức:', options: ['Dẫn nhiệt (qua đáy ấm) và Đối lưu (trong nước)', 'Bức xạ nhiệt hoàn toàn', 'Chỉ đối lưu trong kim loại', 'Ngưng tụ hơi nóng'], answerIndex: 0, explanation: 'Chất rắn (đáy kim loại) dẫn nhiệt tốt; chất lỏng (nước) truyền nhiệt chủ yếu bằng dòng đối lưu.' },
  { topic: 'Quang học', prompt: 'Vì sao vào ban đêm đứng dưới bóng râm của cái cây vẫn không tối đen tuyệt đối ngoài trời trăng sáng?', options: ['Do ánh sáng tán xạ và phản xạ từ không khí, mặt đất, vật xung quanh', 'Do thân cây tự phát ra tia hồng ngoại sáng trắng', 'Do mắt người tự phát tia laser', 'Do bóng tối hút ánh sáng'], answerIndex: 0, explanation: 'Ánh sáng phản xạ khuếch tán từ môi trường xung quanh vẫn đi tới mắt ta.' },
  { topic: 'Lực & Chuyển động', prompt: 'Theo định luật I Newton (Quán tính), khi xe buýt đột ngột phanh gấp, hành khách có xu hướng:', options: ['Bị chúi người về phía trước', 'Ngả người về phía sau', 'Nghiêng hẳn sang bên trái', 'Đứng yên hoàn toàn không rung'], answerIndex: 0, explanation: 'Thân trên vẫn giữ xu hướng chuyển động thẳng đều về trước theo quán tính khi chân đã dừng theo xe.' },
  { topic: 'Từ trường', prompt: 'Làm cách nào để tăng lực hút từ trường của một ống dây nam châm điện?', options: ['Tăng số vòng dây quấn và tăng cường độ dòng điện qua ống dây', 'Giảm dòng điện xuống mức bằng 0', 'Thay lõi sắt non bằng thanh gỗ khô', 'Quấn hai cuộn dây triệt tiêu ngược chiều nhau'], answerIndex: 0, explanation: 'Từ trường nam châm điện mạnh hơn khi lõi làm bằng sắt non, nhiều vòng dây hơn và dòng điện lớn hơn.' },
  { topic: 'Quang học - Tán sắc', prompt: 'Khi chiếu chùm ánh sáng trắng hẹp đi qua một lăng kính thủy tinh, hiện tượng cầu vồng tách ra dải nhiều màu gọi là:', options: ['Hiện tượng tán sắc ánh sáng', 'Hiện tượng nhiễm điện do cọ xát', 'Hiện tượng nóng chảy kim loại', 'Hiện tượng cộng hưởng từ'], answerIndex: 0, explanation: 'Ánh sáng trắng là tập hợp vô số ánh sáng đơn sắc biến thiên liên tục từ đỏ đến tím bị lệch góc khác nhau qua lăng kính.' }
];

const CHEMISTRY_QUESTION_BANK = [
  { topic: 'Nguyên tố hóa học', prompt: 'Kí hiệu hóa học của nguyên tố Sắt (Iron) là:', options: ['Fe', 'Cu', 'Si', 'Ag'], answerIndex: 0, explanation: 'Fe là kí hiệu hóa học của nguyên tố Sắt (Ferrum).' },
  { topic: 'Phân tử khối', prompt: 'Phân tử khối của nước (H₂O) bằng bao nhiêu (H=1, O=16)?', options: ['18 amu', '17 amu', '20 amu', '34 amu'], answerIndex: 0, explanation: 'H₂O = 2×1 + 16 = 18 amu (đvC).' },
  { topic: 'Thang đo pH', prompt: 'Dung dịch có giá trị pH < 7 mang tính chất gì?', options: ['Môi trường Acid (Axit)', 'Môi trường Base (Kiềm)', 'Môi trường Trung tính', 'Không xác định'], answerIndex: 0, explanation: 'pH < 7 là môi trường axit, pH = 7 là trung tính, pH > 7 là môi trường bazơ.' },
  { topic: 'Nhận biết khí', prompt: 'Khí nào làm đục nước vôi trong (dung dịch Ca(OH)₂)?', options: ['CO₂', 'O₂', 'N₂', 'H₂'], answerIndex: 0, explanation: 'CO₂ tác dụng với Ca(OH)₂ tạo kết tủa trắng CaCO₃ làm đục nước vôi trong.' },
  { topic: 'Chất chỉ thị màu', prompt: 'Trong hóa học, quỳ tím chuyển sang màu xanh khi nhúng vào:', options: ['Dung dịch NaOH', 'Dung dịch HCl', 'Nước cất tinh khiết', 'Dung dịch H₂SO₄'], answerIndex: 0, explanation: 'Bazơ/kiềm (như NaOH) làm giấy quỳ tím chuyển màu xanh.' },
  { topic: 'Định luật cơ bản', prompt: 'Định luật Bảo toàn khối lượng phát biểu rằng trong phản ứng hóa học:', options: ['Tổng khối lượng chất tham gia bằng tổng khối lượng sản phẩm', 'Khối lượng sản phẩm luôn lớn hơn chất đầu', 'Số phân tử luôn không đổi', 'Thể tích khí luôn bằng nhau'], answerIndex: 0, explanation: 'Số nguyên tử mỗi nguyên tố được bảo toàn nên tổng khối lượng trước và sau phản ứng bằng nhau.' },
  { topic: 'Không khí', prompt: 'Khí chiếm tỉ lệ lớn nhất (khoảng 78%) trong không khí là:', options: ['Nitrogen (N₂)', 'Oxygen (O₂)', 'Carbon dioxide (CO₂)', 'Argon (Ar)'], answerIndex: 0, explanation: 'Không khí gồm khoảng 78% N₂, 21% O₂ và 1% các khí khác.' },
  { topic: 'Phân tử khối', prompt: 'Phân tử khối của khí Carbon dioxide (CO₂) với C=12, O=16 là:', options: ['44', '28', '32', '56'], answerIndex: 0, explanation: 'CO₂ = 12 + 2×16 = 44.' },
  { topic: 'Kim loại đặc biệt', prompt: 'Kim loại nào sau đây ở trạng thái lỏng tại nhiệt độ phòng?', options: ['Thủy ngân (Hg)', 'Nhôm (Al)', 'Kẽm (Zn)', 'Đồng (Cu)'], answerIndex: 0, explanation: 'Thủy ngân (Hg) là kim loại duy nhất ở thể lỏng ở điều kiện thường.' },
  { topic: 'Nguyên tố hóa học', prompt: 'Kí hiệu hóa học của hai nguyên tố Đồng (Copper) và Bạc (Silver) lần lượt là:', options: ['Cu và Ag', 'Co và Au', 'Ca và Si', 'Cr và Hg'], answerIndex: 0, explanation: 'Cu (Cuprum) là Đồng, Ag (Argentum) là Bạc, Au là Vàng.' },
  { topic: 'Tính chất kim loại', prompt: 'Kim loại nào có độ dẫn điện TỐT NHẤT trong tất cả các kim loại ở điều kiện thường?', options: ['Bạc (Ag)', 'Sắt (Fe)', 'Chì (Pb)', 'Thủy ngân (Hg)'], answerIndex: 0, explanation: 'Thứ tự dẫn điện giảm dần: Ag > Cu > Au > Al > Fe.' },
  { topic: 'Hợp chất quen thuộc', prompt: 'Thành phần chính của muối ăn tinh khiết dùng hằng ngày có công thức hóa học là:', options: ['NaCl (Sodium chloride)', 'KCl (Potassium chloride)', 'CaCO₃', 'Na₂CO₃'], answerIndex: 0, explanation: 'Muối ăn chủ yếu là muối Natri clorua (NaCl).' },
  { topic: 'Khí nhẹ nhất', prompt: 'Chất khí nhẹ nhất trong tất cả các chất khí (tỉ khối nhỏ nhất) là:', options: ['Khí Hydrogen (H₂)', 'Khí Helium (He)', 'Khí Oxygen (O₂)', 'Khí Methane (CH₄)'], answerIndex: 0, explanation: 'H₂ có khối lượng mol chỉ 2 g/mol, nhẹ nhất trong các chất khí.' },
  { topic: 'Axit thực phẩm', prompt: 'Thành phần axit hữu cơ tạo nên vị chua đặc trưng của giấm ăn là:', options: ['Axit axetic (CH₃COOH)', 'Axit sunfuric (H₂SO₄)', 'Axit clohydric (HCl)', 'Axit nitric (HNO₃)'], answerIndex: 0, explanation: 'Giấm ăn là dung dịch axit axetic loãng nồng độ khoảng 2–5%.' },
  { topic: 'Tính toán theo mol', prompt: 'Công thức tính số mol (n) của một chất theo khối lượng (m) và khối lượng mol (M) là:', options: ['n = m / M', 'n = m × M', 'n = M / m', 'n = m + M'], answerIndex: 0, explanation: 'Số mol n (mol) bằng khối lượng chất m (g) chia khối lượng mol M (g/mol).' },
  { topic: 'Hợp kim', prompt: 'Gang và Thép đều là hợp kim có thành phần chính là Sắt (Fe) kết hợp với nguyên tố phi kim nào?', options: ['Carbon (C)', 'Phosphorus (P)', 'Chlorine (Cl)', 'Neon (Ne)'], answerIndex: 0, explanation: 'Thép chứa < 2% Carbon, còn Gang chứa 2–5% Carbon cùng một số nguyên tố khác.' },
  { topic: 'Bảng tuần hoàn', prompt: 'Nhóm nguyên tố khí hiếm (Helium, Neon, Argon...) nằm ở cột cuối bảng tuần hoàn nổi bật với tính chất nào?', options: ['Rất bền vững, hầu như trơ về mặt hóa học ở điều kiện thường', 'Phản ứng nổ rất mạnh với nước lạnh', 'Đều là kim loại dẫn nhiệt siêu tốt', 'Tất cả đều có tính axit rất mạnh'], answerIndex: 0, explanation: 'Khí hiếm có lớp vỏ electron ngoài cùng bão hòa (8e, riêng He là 2e) nên rất khó tham gia phản ứng.' },
  { topic: 'Phản ứng oxi hóa', prompt: 'Hiện tượng đinh sắt để lâu ngoài không khí ẩm bị gỉ nâu đỏ là phản ứng của Sắt với:', options: ['Oxy và hơi nước (O₂ + H₂O)', 'Chỉ riêng khí Nitơ (N₂)', 'Chỉ khí Argon trong không khí', 'Ánh sáng đèn huỳnh quang'], answerIndex: 0, explanation: 'Ăn mòn kim loại sắt tạo lớp oxit ngậm nước (Fe₂O₃·nH₂O) xốp màu nâu đỏ.' },
  { topic: 'Hóa hữu cơ', prompt: 'Khí thiên nhiên và khí trong hầm ủ phân sinh học (Biogas) có thành phần cháy chủ yếu là:', options: ['Khí Methane (CH₄)', 'Khí Carbon dioxide (CO₂)', 'Khí Nitrogen (N₂)', 'Khí Hydrogen chloride (HCl)'], answerIndex: 0, explanation: 'CH₄ là hiđrocacbon đơn giản nhất, cháy tỏa nhiều nhiệt dùng làm nhiên liệu sạch.' },
  { topic: 'Tách chất', prompt: 'Để thu được muối ăn sạch từ nước biển ngoài ruộng muối, người dân chủ yếu áp dụng phương pháp nào?', options: ['Cô cạn (làm bay hơi nước nhờ nắng gió)', 'Lọc bằng giấy lọc cà phê', 'Chiết bằng phễu tách hai lớp dầu nước', 'Chưng cất phân đoạn ở −196°C'], answerIndex: 0, explanation: 'Nước bay hơi ở nhiệt độ thường dưới nắng gió để lại tinh thể muối NaCl kết tinh.' },
  { topic: 'Pha chế dung dịch', prompt: 'Muốn pha loãng dung dịch H₂SO₄ đặc an toàn trong phòng thí nghiệm, thao tác BẮT BUỘC là:', options: ['Rót từ từ axit đặc vào nước và khuấy nhẹ', 'Rót nhanh nước lạnh vào bình axit đặc', 'Đổ cả hai chai cùng lúc từ trên cao', 'Đun sôi axit đặc rồi đổ nước đá vào'], answerIndex: 0, explanation: 'Axit H₂SO₄ đặc háo nước và tỏa nhiệt cực mạnh; rót nước vào axit làm nước sôi bắn axit gây bỏng.' },
  { topic: 'Cân bằng phương trình', prompt: 'Tổng hệ số tối giản (nguyên dương nhỏ nhất) khi cân bằng `Fe + Cl₂ → FeCl₃` (2Fe + 3Cl₂ → 2FeCl₃) là:', options: ['7 (gồm 2 + 3 + 2)', '5 (gồm 1 + 2 + 2)', '4 (gồm 1 + 1 + 2)', '6 (gồm 2 + 2 + 2)'], answerIndex: 0, explanation: 'Phương trình chuẩn: 2Fe + 3Cl₂ → 2FeCl₃ ⇒ Tổng hệ số các chất là 2 + 3 + 2 = 7.' },
  { topic: 'Kim loại & Nước', prompt: 'Kim loại kiềm nào tác dụng mạnh với nước lạnh ở nhiệt độ thường giải phóng khí Hydro và tạo dung dịch kiềm?', options: ['Natri (Na)', 'Đồng (Cu)', 'Bạc (Ag)', 'Vàng (Au)'], answerIndex: 0, explanation: '2Na + 2H₂O → 2NaOH + H₂↑; còn Cu, Ag, Au không phản ứng với nước thường.' },
  { topic: 'Nhiên liệu & Đời sống', prompt: 'Chất lỏng nào trong cồn y tế 70° có công thức phân tử C₂H₅OH?', options: ['Ethanol (Rượu etylic)', 'Methanol (CH₃OH)', 'Axit axetic (CH₃COOH)', 'Benzen (C₆H₆)'], answerIndex: 0, explanation: 'Ethanol (C₂H₅OH) dùng trong sát khuẩn y tế và làm xăng sinh học E5.' }
];

const BIOLOGY_QUESTION_BANK = [
  { topic: 'Tế bào thực vật', prompt: 'Bào quan nào chỉ có ở tế bào thực vật giúp thực hiện quang hợp?', options: ['Lục lạp', 'Ti thể', 'Ribosome', 'Nhân tế bào'], answerIndex: 0, explanation: 'Lục lạp chứa sắc tố diệp lục hấp thụ ánh sáng để tổng hợp chất hữu cơ.' },
  { topic: 'Quang hợp', prompt: 'Quá trình quang hợp ở cây xanh giải phóng khí nào ra môi trường?', options: ['Khí O₂ (Oxygen)', 'Khí CO₂', 'Khí N₂', 'Khí Methane'], answerIndex: 0, explanation: 'Cây xanh hấp thụ CO₂ và H₂O dưới ánh sáng để tạo glucose và giải phóng khí O₂.' },
  { topic: 'Máu & Tuần hoàn', prompt: 'Nhóm máu nào được gọi là "nhóm máu chuyên cho" hồng cầu (trong hệ ABO)?', options: ['Nhóm máu O', 'Nhóm máu AB', 'Nhóm máu A', 'Nhóm máu B'], answerIndex: 0, explanation: 'Hồng cầu nhóm máu O không có kháng nguyên A, B nên có thể truyền được cho các nhóm A, B, AB, O.' },
  { topic: 'Sinh học tế bào', prompt: 'Đơn vị cấu tạo và chức năng cơ bản của mọi cơ thể sống là gì?', options: ['Tế bào', 'Mô', 'Cơ quan', 'Hệ cơ quan'], answerIndex: 0, explanation: 'Mọi sinh vật đều cấu tạo từ tế bào — đơn vị sống nhỏ nhất.' },
  { topic: 'Di truyền học', prompt: 'Chất nào đóng vai trò mang và truyền đạt thông tin di truyền chủ yếu ở sinh vật nhân thực?', options: ['DNA (ADN)', 'Glucose', 'Lipit', 'Hemoglobin'], answerIndex: 0, explanation: 'DNA lưu giữ, bảo quản và truyền đạt thông tin di truyền qua các thế hệ.' },
  { topic: 'Hệ hô hấp', prompt: 'Cơ quan nào trong hệ hô hấp diễn ra sự trao đổi khí giữa không khí và máu?', options: ['Phổi (Phế nang)', 'Khí quản', 'Thanh quản', 'Thực quản'], answerIndex: 0, explanation: 'Tại các phế nang của phổi, O₂ khuếch tán vào máu và CO₂ khuếch tán ra ngoài.' },
  { topic: 'Hệ sinh thái', prompt: 'Trong hệ sinh thái, sinh vật nào giữ vai trò "sinh vật sản xuất"?', options: ['Thực vật xanh & Tảo', 'Động vật ăn thịt', 'Vi khuẩn phân giải', 'Động vật ăn cỏ'], answerIndex: 0, explanation: 'Thực vật xanh tự tổng hợp chất hữu cơ từ chất vô cơ qua quang hợp.' },
  { topic: 'Dinh dưỡng & Vitamin', prompt: 'Vitamin nào được tổng hợp chủ yếu khi da người tiếp xúc với ánh nắng nhẹ buổi sáng?', options: ['Vitamin D', 'Vitamin C', 'Vitamin A', 'Vitamin B12'], answerIndex: 0, explanation: 'Tia UV dịu nhẹ giúp chuyển tiền chất dưới da thành Vitamin D hỗ trợ hấp thu Canxi.' },
  { topic: 'Hệ tuần hoàn', prompt: 'Trái tim của người bình thường gồm có mấy ngăn bơm máu?', options: ['4 ngăn (2 tâm nhĩ và 2 tâm thất)', '2 ngăn (1 nhĩ và 1 thất)', '3 ngăn (2 nhĩ và 1 thất)', '5 ngăn thông nhau'], answerIndex: 0, explanation: 'Tim 4 ngăn hoàn chỉnh giúp máu giàu O₂ và máu giàu CO₂ không pha trộn với nhau.' },
  { topic: 'Hệ tiêu hóa', prompt: 'Quá trình tiêu hóa hóa học và hấp thụ hầu hết chất dinh dưỡng vào máu ở người diễn ra tại đâu?', options: ['Ruột non', 'Thực quản', 'Khoang miệng', 'Ruột già'], answerIndex: 0, explanation: 'Ruột non dài có hàng triệu lông ruột giúp diện tích hấp thụ chất dinh dưỡng rất lớn.' },
  { topic: 'Năng lượng tế bào', prompt: 'Bào quan nào được ví như "nhà máy năng lượng" tạo ATP qua hô hấp tế bào?', options: ['Ti thể', 'Bộ máy Golgi', 'Không bào trung tâm', 'Trung thể'], answerIndex: 0, explanation: 'Ti thể phân giải đường glucose kết hợp oxy để giải phóng năng lượng ATP cho tế bào.' },
  { topic: 'Hệ bài tiết', prompt: 'Cơ quan nào đảm nhiệm vai trò lọc máu tạo nước tiểu giúp đào thải chất cặn bã khỏi cơ thể?', options: ['Thận', 'Gan', 'Tuyến tụy', 'Lá lách'], answerIndex: 0, explanation: 'Mỗi quả thận chứa hàng triệu đơn vị lọc máu (nephron) điều hòa cân bằng nước và muối.' },
  { topic: 'Di truyền học', prompt: 'Nhà bác học nào đặt nền móng cho Di truyền học hiện đại qua công trình lai giống cây đậu Hà Lan?', options: ['Gregor Mendel', 'Charles Darwin', 'Louis Pasteur', 'Alexander Fleming'], answerIndex: 0, explanation: 'Mendel phát hiện các quy luật phân li và phân li độc lập từ năm 1865.' },
  { topic: 'Miễn dịch học', prompt: 'Tiêm vắc-xin (vaccine) giúp phòng ngừa bệnh truyền nhiễm dựa trên cơ chế nào?', options: ['Kích thích cơ thể tạo kháng thể miễn dịch chủ động', 'Diệt trực tiếp mọi vi khuẩn như kháng sinh', 'Làm tăng nhiệt độ máu lên 45°C', 'Thay thế hoàn toàn hồng cầu mới'], answerIndex: 0, explanation: 'Vắc-xin đưa kháng nguyên yếu hoặc bất hoạt để hệ miễn dịch ghi nhớ và tạo kháng thể sẵn sàng.' },
  { topic: 'Thành phần máu', prompt: 'Tế bào máu nào chứa sắc tố Hemoglobin (huyết sắc tố) làm nhiệm vụ vận chuyển khí Oxy?', options: ['Hồng cầu', 'Bạch cầu', 'Tiểu cầu', 'Huyết tương'], answerIndex: 0, explanation: 'Hồng cầu không nhân (ở người) giàu Hemoglobin kết hợp thuận nghịch với O₂ tạo màu đỏ tươi.' },
  { topic: 'Hệ thần kinh', prompt: 'Hiện tượng "nghe nhắc đến quả me chua đã tự tiết nước bọt" thuộc loại phản xạ nào?', options: ['Phản xạ có điều kiện (tập nhiễm qua trải nghiệm)', 'Phản xạ bẩm sinh không điều kiện', 'Tính cảm ứng ở thực vật', 'Hiện tượng khúc xạ ánh sáng'], answerIndex: 0, explanation: 'Phản xạ hình thành qua học tập, lặp lại trải nghiệm gắn liền với kích thích mới là phản xạ có điều kiện.' },
  { topic: 'Cơ thể người', prompt: 'Khớp xương nào sau đây thuộc loại KHỚP ĐỘNG (cho phép tay/chân cử động linh hoạt)?', options: ['Khớp khuỷu tay và khớp gối', 'Khớp giữa các xương hộp sọ', 'Các đốt sống hợp nhất ở xương cùng', 'Cầu răng gắn vào xương hàm'], answerIndex: 0, explanation: 'Khớp động có ổ khớp, sụn và dịch khớp giúp biên độ vận động rộng; xương sọ nối bằng khớp bất động.' },
  { topic: 'Thực vật học', prompt: 'Mạch nào trong thân cây làm nhiệm vụ vận chuyển nước và muối khoáng từ rễ lên lá?', options: ['Mạch gỗ (Xylem)', 'Mạch rây (Phloem)', 'Biểu bì vỏ cây', 'Lông hút ở hoa'], answerIndex: 0, explanation: 'Mạch gỗ vận chuyển dòng đi lên (nước + khoáng); mạch rây vận chuyển chất hữu cơ từ lá xuống.' },
  { topic: 'Hô hấp tế bào', prompt: 'Trong quá trình quang hợp ở lá cây, khí CO₂ đi vào và hơi nước thoát ra chủ yếu qua bộ phận nào?', options: ['Khí khổng (lỗ khí ở biểu bì lá)', 'Rễ cọc dưới đất', 'Quả chín mọng nước', 'Cánh hoa sặc sỡ'], answerIndex: 0, explanation: 'Khí khổng đóng mở nhờ hai tế bào hạt đậu giúp trao đổi khí và thoát hơi nước.' },
  { topic: 'Di truyền học', prompt: 'Bộ nhiễm sắc thể lưỡng bội bình thường trong tế bào sinh dưỡng của người là bao nhiêu?', options: ['46 nhiễm sắc thể (2n = 46)', '23 nhiễm sắc thể (2n = 23)', '48 nhiễm sắc thể (2n = 48)', '32 nhiễm sắc thể (2n = 32)'], answerIndex: 0, explanation: 'Người có 23 cặp NST (22 cặp thường + 1 cặp giới tính XX hoặc XY), tổng cộng 46 NST.' },
  { topic: 'Tiêu hóa', prompt: 'Enzyme Amylase có trong nước bọt người bắt đầu biến đổi tinh bột chín thành đường gì ngay tại miệng?', options: ['Đường Maltose', 'Axit amin', 'Axit béo', 'Muối mật'], answerIndex: 0, explanation: 'Nhai kỹ cơm tạo vị ngọt nhẹ nhờ amylase thủy phân một phần tinh bột thành đường đôi maltose.' },
  { topic: 'Sinh thái học', prompt: 'Trong chuỗi thức ăn: Cỏ → Châu chấu → Ếch xanh → Rắn → Đại bàng, sinh vật nào thuộc bậc tiêu thụ cấp 1?', options: ['Châu chấu', 'Cỏ', 'Ếch xanh', 'Đại bàng'], answerIndex: 0, explanation: 'Cỏ là sinh vật sản xuất; Châu chấu ăn cỏ trực tiếp nên là sinh vật tiêu thụ bậc 1.' },
  { topic: 'Thính giác & Thị giác', prompt: 'Tật khúc xạ "Cận thị" khiến học sinh nhìn rõ vật ở gần nhưng mờ vật ở xa phải đeo kính loại nào?', options: ['Thấu kính phân kì (kính cận lõm giữa)', 'Thấu kính hội tụ (kính viễn)', 'Gương phẳng phản chiếu', 'Kính râm chắn UV không độ'], answerIndex: 0, explanation: 'Cận thị làm ảnh rơi trước võng mạc; kính phân kì giúp ảnh lùi đúng về võng mạc.' },
  { topic: 'Sức khỏe học đường', prompt: 'Ngủ đủ giấc (8–9 giờ/đêm đối với lứa tuổi học sinh) đem lại lợi ích quan trọng nào cho não bộ?', options: ['Củng cố trí nhớ dài hạn và phục hồi tế bào thần kinh', 'Làm cơ tim ngừng đập hoàn toàn để nghỉ', 'Xóa sạch mọi kiến thức vừa học ban ngày', 'Làm chậm phát triển chiều cao'], answerIndex: 0, explanation: 'Hormone tăng trưởng tiết mạnh nhất khi ngủ sâu ban đêm và não sắp xếp lại ký ức.' }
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
  { topic: '🛠️ Sentence Fix', prompt: 'She speaks English ______ than she did last year.', options: ['more fluently', 'fluentlier', 'most fluently', 'as fluently'], answerIndex: 0, explanation: 'So sánh hơn với trạng từ dài "fluently": "more fluently than".' },
  { topic: '📘 Grammar', prompt: 'My father suggests ______ Solar panels to save electricity for our school.', options: ['installing', 'to install', 'installed', 'install'], answerIndex: 0, explanation: 'Cấu trúc gợi ý: "suggest + V-ing" hoặc "suggest + (that) + S + should + V".' },
  { topic: '🔤 Vocabulary', prompt: 'Chọn từ đồng nghĩa (Synonym) với "beneficial" (có lợi):', options: ['helpful', 'harmful', 'useless', 'dangerous'], answerIndex: 0, explanation: '"beneficial" = có ích, thuận lợi, gần nghĩa với "helpful".' },
  { topic: '📘 Grammar', prompt: 'There is ______ sugar left in the jar; we should buy some more.', options: ['very little', 'many', 'a few', 'too many'], answerIndex: 0, explanation: '"sugar" là danh từ không đếm được nên dùng "little / very little" (hầu như rất ít).' },
  { topic: '💬 Communication', prompt: 'Mai: "Thank you very much for lending me your notebook!" — Nam: "______"', options: ['You\'re welcome!', 'Yes, I\'d love to.', 'Good luck with that!', 'Never mind, I am tired.'], answerIndex: 0, explanation: 'Cách đáp lịch sự khi nhận lời cảm ơn là "You\'re welcome!" / "My pleasure!".' },
  { topic: '🔤 Idiom & Phrasal', prompt: 'A balanced diet and regular exercise will keep you ______. ', options: ['in good shape', 'out of order', 'on the brink', 'by accident'], answerIndex: 0, explanation: '"in good shape" nghĩa là có sức khỏe tốt, vóc dáng cân đối.' },
  { topic: '📘 Grammar', prompt: 'By the time we arrived at the bus stop, the school bus ______.', options: ['had already left', 'has already left', 'already leaves', 'will already leave'], answerIndex: 0, explanation: 'Hành động xảy ra TRƯỚC một mốc quá khứ ("we arrived") dùng Quá khứ hoàn thành (had + V3/ed).' },
  { topic: '🛠️ Sentence Fix', prompt: 'The book ______ I borrowed from the library yesterday is really fascinating.', options: ['which', 'who', 'whom', 'where'], answerIndex: 0, explanation: 'Thay cho danh từ chỉ vật ("the book") làm tân ngữ dùng đại từ quan hệ "which" (hoặc "that").' },
  { topic: '🔤 Word Form', prompt: 'We should protect the ______ environment by recycling plastic bottles.', options: ['natural', 'nature', 'naturally', 'naturalize'], answerIndex: 0, explanation: 'Trước danh từ "environment" cần một tính từ bổ nghĩa: "natural" (tự nhiên).' }
];

const LITERATURE_QUESTION_BANK = [
  { topic: 'Tác phẩm', prompt: 'Tác giả của kiệt tác "Truyện Kiều" (Đoạn trường tân thanh) là ai?', options: ['Nguyễn Du', 'Nguyễn Trãi', 'Nguyễn Đình Chiểu', 'Hồ Xuân Hương'], answerIndex: 0, explanation: 'Đại thi hào Nguyễn Du (1765–1820) sáng tác Truyện Kiều bằng chữ Nôm theo thể lục bát.' },
  { topic: 'Tác phẩm', prompt: '"Chuyện người con gái Nam Xương" (trích Truyền kỳ mạn lục) được sáng tác bởi ai?', options: ['Nguyễn Dữ', 'Nguyễn Du', 'Ngô Tất Tố', 'Nam Cao'], answerIndex: 0, explanation: 'Nguyễn Dữ sống ở thế kỷ XVI, viết Truyền kỳ mạn lục bằng chữ Hán gồm 20 truyện.' },
  { topic: 'Thơ Việt Nam', prompt: 'Bài thơ "Đồng chí" (Quê hương anh nước mặn, đồng chua...) là sáng tác nổi tiếng của ai?', options: ['Chính Hữu', 'Tố Hữu', 'Huy Cận', 'Quang Dũng'], answerIndex: 0, explanation: 'Chính Hữu sáng tác bài thơ "Đồng chí" năm 1948, ca ngợi tình đồng đội cao đẹp thời kháng chiến.' },
  { topic: 'Thơ Việt Nam', prompt: 'Hai câu thơ "Ngày ngày mặt trời đi qua trên lăng / Thấy một mặt trời trong lăng rất đỏ" sử dụng biện pháp tu từ nào?', options: ['Ẩn dụ', 'So sánh', 'Nói quá', 'Đảo ngữ'], answerIndex: 0, explanation: '"Mặt trời trong lăng" là ẩn dụ sâu sắc ca ngợi Bác Hồ vĩ đại như nguồn sáng bất diệt.' },
  { topic: 'Thơ Việt Nam', prompt: 'Nhân vật anh thanh niên làm công tác khí tượng kiêm vật lý địa cầu trên đỉnh Yên Sơn xuất hiện trong truyện nào?', options: ['Lặng lẽ Sa Pa', 'Bến quê', 'Chiếc lược ngà', 'Làng'], answerIndex: 0, explanation: '"Lặng lẽ Sa Pa" của Nguyễn Thành Long (1970) khắc họa vẻ đẹp con người lao động thầm lặng.' },
  { topic: 'Văn xuôi', prompt: 'Trong truyện ngắn "Chiếc lược ngà" của Nguyễn Quang Sáng, bé Thu chỉ nhận ông Sáu là cha khi nào?', options: ['Trước lúc ông Sáu chuẩn bị lên đường đi chiến đấu', 'Ngay khi ông Sáu vừa bước vào sân nhà', 'Sau khi được bà ngoại tặng đồ chơi mới', 'Khi đọc thư của mẹ gửi từ chiến khu'], answerIndex: 0, explanation: 'Khi được bà ngoại giải thích vết thẹo trên mặt ba là do chiến tranh, bé Thu òa khóc và gọi tiếng "Ba".' },
  { topic: 'Thơ Việt Nam', prompt: '"Mọc giữa dòng sông xanh / Một bông hoa tím biếc..." là khổ mở đầu của bài thơ nào?', options: ['Mùa xuân nho nhỏ', 'Sang thu', 'Viếng lăng Bác', 'Bếp lửa'], answerIndex: 0, explanation: 'Bài thơ "Mùa xuân nho nhỏ" do Thanh Hải viết tháng 11/1980 trước lúc qua đời.' },
  { topic: 'Văn xuôi', prompt: 'Nhân vật ông Hai với tình yêu làng Chợ Dầu gắn liền với tình yêu nước là nhân vật chính của truyện nào?', options: ['Làng (Kim Lân)', 'Lão Hạc (Nam Cao)', 'Tắt đèn (Ngô Tất Tố)', 'Cố hương (Lỗ Tấn)'], answerIndex: 0, explanation: 'Truyện ngắn "Làng" của Kim Lân viết năm 1948 tại chiến khu Việt Bắc.' },
  { topic: 'Tiếng Việt', prompt: 'Trong bốn từ sau, từ nào KHÔNG phải là từ láy?', options: ['Nhà cửa', 'Lung linh', 'Lao xao', 'Rì rào'], answerIndex: 0, explanation: '"Nhà cửa" là từ ghép đẳng lập vì cả hai tiếng đều có nghĩa; các từ còn lại là từ láy.' },
  { topic: 'Tiếng Việt', prompt: 'Thành ngữ "Nước đến chân mới nhảy" phê phán thói quen nào?', options: ['Chần chừ, để sát hạn mới vội vàng giải quyết', 'Cẩn thận suy xét kỹ trước khi làm', 'Chịu khó rèn luyện thể lực mỗi ngày', 'Tiết kiệm chi tiêu khi gặp khó khăn'], answerIndex: 0, explanation: 'Thành ngữ nhắc nhở cần chủ động chuẩn bị sớm thay vì nước đến chân mới cuống cuồng.' },
  { topic: 'Thể thơ', prompt: 'Thể thơ Lục bát truyền thống của dân tộc Việt Nam có đặc điểm mỗi cặp câu gồm:', options: ['1 câu 6 tiếng và 1 câu 8 tiếng', '2 câu đều 7 tiếng và 2 câu 6-8', '4 câu mỗi câu 5 tiếng', '8 câu mỗi câu 7 tiếng theo luật Đường'], answerIndex: 0, explanation: 'Lục bát là thể thơ dân tộc gồm các cặp câu luân phiên: câu trên 6 tiếng (lục), câu dưới 8 tiếng (bát).' },
  { topic: 'Văn học nước ngoài', prompt: 'Chuyện kể "Cô bé bán diêm" với đêm giao thừa giá rét là sáng tác của nhà văn nào?', options: ['Hans Christian Andersen', 'Victor Hugo', 'Jack London', 'Miguel de Cervantes'], answerIndex: 0, explanation: 'Andersen (Đan Mạch) viết truyện cổ tích nhân văn nổi tiếng "Cô bé bán diêm".' },
  { topic: 'Tiếng Việt', prompt: 'Cụm từ nào chứa phép tu từ Nhân hóa rõ nét nhất?', options: ['Ông mặt trời thức dậy rải nắng vàng xuống sân trường', 'Tóc bạn ấy đen nhánh như gỗ mun', 'Trời hôm nay nóng như đổ lửa', 'Lá cờ đỏ sao vàng tung bay trong gió'], answerIndex: 0, explanation: 'Gọi mặt trời bằng "ông" và miêu tả hành động "thức dậy" là phép nhân hóa.' },
  { topic: 'Phương thức biểu đạt', prompt: 'Khi cần trình bày diễn biến một sự việc có cốt truyện và nhân vật, phương thức biểu đạt chính là gì?', options: ['Tự sự', 'Miêu tả', 'Biểu cảm', 'Thuyết minh'], answerIndex: 0, explanation: 'Tự sự là dùng ngôn ngữ để kể lại một chuỗi sự việc liên quan đến nhân vật.' },
  { topic: 'Văn xuôi', prompt: '"Chiếc thuyền ngoài xa" và "Bến quê" là những truyện ngắn sâu sắc của nhà văn nào?', options: ['Nguyễn Minh Châu', 'Tô Hoài', 'Vũ Trọng Phụng', 'Xuân Quỳnh'], answerIndex: 0, explanation: 'Nguyễn Minh Châu là cây bút tiên phong thời kỳ đổi mới văn học Việt Nam sau 1975.' },
  { topic: 'Thơ Việt Nam', prompt: 'Tác giả bài thơ "Bếp lửa" viết về kỉ niệm ấm áp bên người bà trong những năm kháng chiến là ai?', options: ['Bằng Việt', 'Hữu Thỉnh', 'Phạm Tiến Duật', 'Nguyễn Khoa Điềm'], answerIndex: 0, explanation: 'Bằng Việt sáng tác "Bếp lửa" năm 1963 khi đang là sinh viên ngành Luật tại Liên Xô.' },
  { topic: 'Tiếng Việt', prompt: 'Câu nào sau đây có sử dụng biện pháp Hoán dụ?', options: ['Áo chàm đưa buổi phân li / Cầm tay nhau biết nói gì hôm nay', 'Cô ấy đẹp tựa tiên giáng trần', 'Anh đi anh nhớ quê nhà / Nhớ canh rau muống nhớ cà dầm tương', 'Gió gào thét dữ dội ngoài hiên'], answerIndex: 0, explanation: '"Áo chàm" dùng trang phục đặc trưng để chỉ đồng bào Việt Bắc (hoán dụ lấy dấu hiệu của sự vật).' },
  { topic: 'Thơ Việt Nam', prompt: 'Bài thơ "Sang thu" miêu tả khoảnh khắc giao mùa tinh tế từ cuối hạ sang đầu thu là sáng tác của nhà thơ nào?', options: ['Hữu Thỉnh', 'Bằng Việt', 'Thanh Hải', 'Viễn Phương'], answerIndex: 0, explanation: 'Hữu Thỉnh viết "Sang thu" cuối năm 1977 với hình ảnh hương ổi, gió se, sương chùng chình.' },
  { topic: 'Văn học trung đại', prompt: 'Quốc âm thi tập và "Bình Ngô đại cáo" đánh dấu đỉnh cao tài năng văn chương yêu nước của danh nhân nào?', options: ['Nguyễn Trãi', 'Lê Thánh Tông', 'Nguyễn Bỉnh Khiêm', 'Cao Bá Quát'], answerIndex: 0, explanation: 'Nguyễn Trãi là Anh hùng dân tộc, Danh nhân văn hóa thế giới được UNESCO vinh danh.' },
  { topic: 'Văn xuôi hiện đại', prompt: 'Tác phẩm "Dế Mèn phiêu lưu ký" truyền cảm hứng về lòng dũng cảm và tình bằng hữu rộng lớn do ai sáng tác?', options: ['Tô Hoài', 'Võ Quảng', 'Đoàn Giỏi', 'Ma Văn Kháng'], answerIndex: 0, explanation: 'Tô Hoài viết Dế Mèn phiêu lưu ký (1941), một trong những tác phẩm thiếu nhi kinh điển Việt Nam.' },
  { topic: 'Tiếng Việt', prompt: 'Trong câu "Mùa xuân đến, trăm hoa đua nở", thành phần "Mùa xuân đến" giữ chức năng ngữ pháp gì?', options: ['Trạng ngữ chỉ thời gian', 'Chủ ngữ chính của câu', 'Vị ngữ trực tiếp', 'Khởi ngữ nhấn mạnh đối tượng'], answerIndex: 0, explanation: 'Thành phần phụ đứng trước dấu phẩy xác định thời điểm diễn ra sự việc chính là Trạng ngữ.' },
  { topic: 'Nghệ thuật tu từ', prompt: 'Hai câu "Đầu tường lửa lựu lập lòe đơm bông" và "Dưới trăng quyên đã gọi hè" trích từ Truyện Kiều cực kỳ xuất sắc ở biện pháp nào?', options: ['Dùng màu sắc và âm thanh đặc trưng để tả sự chuyển mùa tinh tế', 'Nói giảm nói tránh', 'Chơi chữ đồng âm', 'Câu hỏi tu từ'], answerIndex: 0, explanation: 'Nguyễn Du chỉ bằng một nét bút đã làm bừng dậy bức tranh mùa hè sống động (màu đỏ hoa lựu, tiếng chim cuốc).' },
  { topic: 'Văn học dân gian', prompt: 'Câu tục ngữ "Gần mực thì đen, gần đèn thì sáng" khuyên răn điều gì?', options: ['Cần lựa chọn môi trường sống và kết bạn lành mạnh để học điều hay', 'Không nên thắp đèn dầu vào buổi tối', 'Học viết chữ bằng mực tàu dễ vấy bẩn', 'Tránh đọc sách dưới ánh sáng đèn'], answerIndex: 0, explanation: 'Môi trường và bạn bè xung quanh ảnh hưởng rất lớn tới nhân cách mỗi người.' },
  { topic: 'Văn học nước ngoài', prompt: 'Truyện ngắn "Chiếc lá cuối cùng" (O. Henry) cảm động lòng người nhờ hành động cao đẹp nào của cụ Bơ-men?', options: ['Đứng giữa đêm mưa gió vẽ chiếc lá thường xuân lên tường cứu sống Giôn-xi', 'Mua tặng cô gái một căn biệt thự mới', 'Đi du lịch vòng quanh châu Âu một mình', 'Bán toàn bộ tranh vẽ để mở nhà hàng'], answerIndex: 0, explanation: 'Kiệt tác cuối đời của cụ Bơ-men là bức vẽ chiếc lá giữ lại niềm tin sống cho Giôn-xi.' },
  { topic: 'Kỹ năng làm văn', prompt: 'Khi viết bài văn Nghị luận xã hội về một tư tưởng đạo lí, phần quan trọng giúp thuyết phục người đọc nhất là:', options: ['Lập luận chặt chẽ, lí lẽ sắc bén kết hợp dẫn chứng thực tế tiêu biểu', 'Chỉ kể lại toàn bộ nội dung một câu chuyện cổ tích thật dài', 'Lặp đi lặp lại một câu khẩu hiệu duy nhất 10 lần', 'Viết toàn thơ tự do không có luận điểm'], answerIndex: 0, explanation: 'Nghị luận đòi hỏi hệ thống luận điểm rõ ràng, lý lẽ có cơ sở và dẫn chứng xác thực.' }
];

const HISTORY_QUESTION_BANK = [
  { topic: 'Dựng & giữ nước', prompt: 'Ngô Quyền đánh tan quân Nam Hán trên sông Bạch Đằng bằng trận địa cọc ngầm vào năm nào?', options: ['Năm 938', 'Năm 981', 'Năm 1077', 'Năm 1288'], answerIndex: 0, explanation: 'Chiến thắng Bạch Đằng năm 938 đã chấm dứt hơn 1000 năm Bắc thuộc, mở ra kỷ nguyên độc lập tự chủ.' },
  { topic: 'Triều đại Việt Nam', prompt: 'Vị vua nào đã dẹp loạn 12 sứ quân, thống nhất đất nước và đặt quốc hiệu là Đại Cồ Việt năm 968?', options: ['Đinh Bộ Lĩnh (Đinh Tiên Hoàng)', 'Lê Hoàn (Lê Đại Hành)', 'Lý Công Uẩn', 'Trần Cảnh'], answerIndex: 0, explanation: 'Đinh Bộ Lĩnh lập triều Đinh tại Hoa Lư (Ninh Bình) với quốc hiệu Đại Cồ Việt.' },
  { topic: 'Kinh đô Thăng Long', prompt: 'Năm 1010, vua Lý Thái Tổ ban "Chiếu dời đô" chuyển kinh đô từ Hoa Lư ra thành Đại La và đổi tên thành:', options: ['Thăng Long', 'Phú Xuân', 'Tây Đô', 'Phượng Hoàng Trung Đô'], answerIndex: 0, explanation: 'Thăng Long nghĩa là "Rồng bay lên", đặt nền móng cho Thủ đô Hà Nội ngày nay.' },
  { topic: 'Kháng chiến chống Tống', prompt: 'Bài thơ thần "Nam quốc sơn hà" được gắn liền với phòng tuyến sông Như Nguyệt năm 1077 do ai chỉ huy?', options: ['Lý Thường Kiệt', 'Trần Hưng Đạo', 'Nguyễn Trãi', 'Phạm Ngũ Lão'], answerIndex: 0, explanation: 'Lý Thường Kiệt chủ động lập phòng tuyến sông Như Nguyệt, đọc thơ khích lệ sĩ khí đánh tan quân Tống.' },
  { topic: 'Chống quân Nguyên', prompt: 'Trong Hội nghị Diên Hồng thời nhà Trần trước cuộc kháng chiến chống Nguyên - Mông lần thứ 2, các bô lão đã đồng thanh hô:', options: ['"Quyết đánh!"', '"Quyết hòa!"', '"Tạm rút!"', '"Cầu viện!"'], answerIndex: 0, explanation: 'Hội nghị Diên Hồng (1284) thể hiện ý chí đoàn kết "Sát Thát" của toàn quân dân Đại Việt.' },
  { topic: 'Chống quân Minh', prompt: 'Ai là tác giả bản "Bình Ngô đại cáo" — bản Tuyên ngôn độc lập thứ hai của dân tộc năm 1428?', options: ['Nguyễn Trãi', 'Lê Lợi', 'Trần Quốc Tuấn', 'Nguyễn Bỉnh Khiêm'], answerIndex: 0, explanation: 'Nguyễn Trãi thay mặt Bình Định Vương Lê Lợi soạn thảo Bình Ngô đại cáo sau thắng lợi khởi nghĩa Lam Sơn.' },
  { topic: 'Phong trào Tây Sơn', prompt: 'Mùa xuân năm Kỷ Dậu (1789), vua Quang Trung lãnh đạo quân Tây Sơn đại phá 29 vạn quân Thanh tại trận:', options: ['Ngọc Hồi - Đống Đa', 'Rạch Gầm - Xoài Mút', 'Chi Lăng - Xương Giang', 'Tốt Động - Chúc Động'], answerIndex: 0, explanation: 'Chỉ trong 5 ngày Tết Kỷ Dậu 1789, nghĩa quân Tây Sơn quét sạch quân Thanh khỏi Thăng Long.' },
  { topic: 'Cách mạng tháng Tám', prompt: 'Chủ tịch Hồ Chí Minh đọc bản "Tuyên ngôn Độc lập", khai sinh nước Việt Nam Dân chủ Cộng hòa vào ngày nào?', options: ['02/09/1945', '19/08/1945', '19/05/1941', '07/05/1954'], answerIndex: 0, explanation: 'Ngày 02/09/1945 tại Quảng trường Ba Đình (Hà Nội), Nước Việt Nam Dân chủ Cộng hòa chính thức ra đời.' },
  { topic: 'Kháng chiến chống Pháp', prompt: 'Chiến thắng "lừng lẫy năm châu, chấn động địa cầu" tại Điện Biên Phủ diễn ra vào ngày nào?', options: ['07/05/1954', '30/04/1975', '27/01/1973', '21/07/1954'], answerIndex: 0, explanation: 'Sau 56 ngày đêm chiến đấu, ngày 07/05/1954 tướng De Castries cùng toàn bộ bộ tham mưu cứ điểm đầu hàng.' },
  { topic: 'Thống nhất đất nước', prompt: 'Chiến dịch Hồ Chí Minh lịch sử giải phóng hoàn toàn miền Nam, thống nhất đất nước thắng lợi vào ngày:', options: ['30/04/1975', '02/09/1975', '19/05/1975', '26/03/1975'], answerIndex: 0, explanation: 'Trưa 30/04/1975, xe tăng quân giải phóng tiến vào Dinh Độc Lập kết thúc vẻ vang kháng chiến chống Mỹ.' },
  { topic: 'Văn hóa cổ đại', prompt: 'Nền văn minh cổ đại Ai Cập hình thành và phát triển gắn liền với lưu vực con sông lớn nào?', options: ['Sông Nin', 'Sông Hoàng Hà', 'Sông Ấn - Hằng', 'Sông Tigris - Euphrates'], answerIndex: 0, explanation: 'Sử gia Herodotus từng viết "Ai Cập là tặng phẩm của sông Nin".' },
  { topic: 'Lịch sử thế giới', prompt: 'Cuộc Cách mạng công nghiệp cuối thế kỷ XVIII — đầu thế kỷ XIX khởi phát đầu tiên từ quốc gia nào?', options: ['Nước Anh', 'Nước Pháp', 'Nước Đức', 'Hoa Kỳ'], answerIndex: 0, explanation: 'Cách mạng công nghiệp bùng nổ đầu tiên ở Anh với máy kéo sợi Jenny và máy hơi nước James Watt.' },
  { topic: 'Lịch sử thế giới', prompt: 'Sự kiện tấn công pháo đài nhà ngục Bastille ngày 14/07/1789 mở đầu cho cuộc cách mạng nào?', options: ['Cách mạng tư sản Pháp', 'Cách mạng tháng Mười Nga', 'Chiến tranh giành độc lập Mỹ', 'Cải cách Minh Trị'], answerIndex: 0, explanation: 'Ngày 14/07 hàng năm trở thành ngày Quốc khánh của nước Cộng hòa Pháp.' },
  { topic: 'Hội nghị quốc tế', prompt: 'Hiệp định đình chỉ chiến tranh, lập lại hòa bình ở Việt Nam được ký kết tại Paris vào ngày nào?', options: ['27/01/1973', '21/07/1954', '02/09/1969', '18/12/1972'], answerIndex: 0, explanation: 'Hiệp định Paris (27/01/1973) buộc Mỹ rút toàn bộ quân viễn chinh khỏi miền Nam Việt Nam.' },
  { topic: 'Nhân vật lịch sử', prompt: 'Nữ anh hùng trẻ tuổi hy sinh anh dũng ở Côn Đảo năm 1952 tên là gì?', options: ['Võ Thị Sáu', 'Nguyễn Thị Minh Khai', 'Bùi Thị Xuân', 'Hai Bà Trưng'], answerIndex: 0, explanation: 'Chị Võ Thị Sáu (quê Đất Đỏ, Bà Rịa - Vũng Tàu) là biểu tượng bất khuất của thiếu nhi và thanh niên.' },
  { topic: 'Đổi mới đất nước', prompt: 'Công cuộc Đổi mới toàn diện đất nước ở Việt Nam được Đại hội Đảng lần thứ VI khởi xướng vào năm nào?', options: ['Năm 1986', 'Năm 1976', 'Năm 1991', 'Năm 1995'], answerIndex: 0, explanation: 'Tháng 12/1986, Đại hội VI mở ra đường lối Đổi mới đưa kinh tế - xã hội phát triển vượt bậc.' },
  { topic: 'Thời Trần', prompt: 'Vị danh tướng kiệt xuất ba lần chỉ huy quân dân Đại Việt đại thắng quân xâm lược Nguyên - Mông là ai?', options: ['Trần Quốc Tuấn (Hưng Đạo Đại Vương)', 'Lý Công Uẩn', 'Lê Lợi', 'Quang Trung'], answerIndex: 0, explanation: 'Trần Hưng Đạo viết "Hịch tướng sĩ", lãnh đạo đại thắng Chương Dương, Hàm Tử, Vạn Kiếp và Bạch Đằng (1288).' },
  { topic: 'Thời Lý', prompt: 'Văn Miếu — Quốc Tử Giám (trường đại học đầu tiên của Việt Nam) được xây dựng dưới triều đại nào?', options: ['Triều Lý (năm 1070 và 1076)', 'Triều Ngô', 'Triều Tây Sơn', 'Triều Nguyễn'], answerIndex: 0, explanation: 'Năm 1070 vua Lý Thánh Tông dựng Văn Miếu; năm 1076 vua Lý Nhân Tông lập Quốc Tử Giám.' },
  { topic: 'Hội nhập quốc tế', prompt: 'Việt Nam chính thức gia nhập Hiệp hội các quốc gia Đông Nam Á (ASEAN) trở thành thành viên thứ 7 vào năm nào?', options: ['Năm 1995 (ngày 28/07/1995)', 'Năm 1986', 'Năm 2007', 'Năm 2015'], answerIndex: 0, explanation: 'Sự kiện Việt Nam gia nhập ASEAN năm 1995 mở ra bước ngoặt hội nhập sâu rộng khu vực.' },
  { topic: 'Kháng chiến chống Pháp', prompt: 'Chiến dịch Việt Bắc Thu - Đông năm 1947 đánh bại cuộc tiến công lớn nào của thực dân Pháp?', options: ['Cuộc hành quân Léa và Clo-đơ nhằm chụp bắt cơ quan đầu não kháng chiến', 'Chiến dịch Biên giới 1950', 'Chiến dịch Điện Biên Phủ 1954', 'Chiến dịch Tết Mậu Thân'], answerIndex: 0, explanation: 'Thắng lợi Việt Bắc Thu - Đông 1947 bảo vệ an toàn căn cứ địa đầu não và đẩy Pháp vào thế đánh lâu dài.' },
  { topic: 'Lịch sử thế giới', prompt: 'Liên Xô phóng thành công vệ tinh nhân tạo đầu tiên trên thế giới (Sputnik 1) mở ra kỷ nguyên vũ trụ vào năm:', options: ['Năm 1957', 'Năm 1945', 'Năm 1969', 'Năm 1975'], answerIndex: 0, explanation: 'Ngày 04/10/1957 vệ tinh Sputnik 1 bay vào quỹ đạo; đến 1961 Yuri Gagarin bay vào vũ trụ.' },
  { topic: 'Phong trào yêu nước', prompt: 'Năm 1911, từ bến cảng Nhà Rồng (Sài Gòn), người thanh niên yêu nước Nguyễn Tất Thành ra đi tìm đường cứu nước lấy tên là:', options: ['Văn Ba', 'Lý Thụy', 'Nguyễn Ái Quốc', 'Tống Văn Sơ'], answerIndex: 0, explanation: 'Ngày 05/06/1911, Người lên tàu Amiral Latouche-Tréville làm phụ bếp dưới tên Văn Ba.' },
  { topic: 'Kháng chiến chống Mỹ', prompt: 'Chiến thắng "Hà Nội — Điện Biên Phủ trên không" tháng 12/1972 diễn ra trong bao nhiêu ngày đêm liên tiếp?', options: ['12 ngày đêm (18/12 đến 29/12/1972)', '30 ngày đêm', '56 ngày đêm', '5 ngày đêm'], answerIndex: 0, explanation: 'Quân dân miền Bắc bắn rơi 81 máy bay Mỹ (có 34 B-52), buộc Mỹ quay lại bàn đàm phán ký Hiệp định Paris.' },
  { topic: 'Văn hóa cổ truyền', prompt: 'Thời đại Hùng Vương dựng nước Văn Lang có trung tâm đóng đô ở vùng đất nào hiện nay?', options: ['Phong Châu (tỉnh Phú Thọ)', 'Cố đô Huế', 'Thành Gia Định', 'Đồng bằng Cửu Long'], answerIndex: 0, explanation: 'Các Vua Hùng đặt quốc hiệu Văn Lang, đóng đô ở Phong Châu (Phú Thọ).' }
];

const GEOGRAPHY_QUESTION_BANK = [
  { topic: 'Địa hình Việt Nam', prompt: 'Đỉnh núi cao nhất Việt Nam ("Nóc nhà Đông Dương" 3.143 m) là Phanxipăng nằm trên dãy núi nào?', options: ['Hoàng Liên Sơn', 'Trường Sơn Bắc', 'Đông Triều', 'Bạch Mã'], answerIndex: 0, explanation: 'Phanxipăng nằm trên dãy Hoàng Liên Sơn ở vùng Tây Bắc (tỉnh Lào Cai - Lai Châu).' },
  { topic: 'Đồng bằng Việt Nam', prompt: 'Vùng đồng bằng nào có diện tích lớn nhất và là vựa lúa số một của Việt Nam?', options: ['Đồng bằng sông Cửu Long', 'Đồng bằng sông Hồng', 'Đồng bằng Thanh - Nghệ - Tĩnh', 'Đồng bằng Nam Bộ'], answerIndex: 0, explanation: 'ĐBSCL rộng khoảng 40.000 km², đóng góp hơn một nửa sản lượng lúa và thủy sản xuất khẩu cả nước.' },
  { topic: 'Biển đảo', prompt: 'Hai quần đảo Hoàng Sa và Trường Sa của Việt Nam lần lượt trực thuộc các tỉnh/thành phố nào?', options: ['TP. Đà Nẵng và tỉnh Khánh Hòa', 'TP. Hải Phòng và tỉnh Quảng Ninh', 'Tỉnh Quảng Ngãi và tỉnh Kiên Giang', 'TP. Hồ Chí Minh và tỉnh Cà Mau'], answerIndex: 0, explanation: 'Huyện đảo Hoàng Sa thuộc TP. Đà Nẵng; huyện đảo Trường Sa thuộc tỉnh Khánh Hòa.' },
  { topic: 'Khí hậu Việt Nam', prompt: 'Gió mùa mùa đông từ áp cao Xi-bia thổi vào miền Bắc nước ta mang tính chất gì?', options: ['Lạnh và khô vào đầu mùa, lạnh ẩm cuối mùa', 'Nóng ẩm và gây mưa lớn trên toàn quốc', 'Nóng khô suốt cả năm như gió Lào', 'Thổi theo hướng Tây Nam từ Ấn Độ Dương'], answerIndex: 0, explanation: 'Gió mùa Đông Bắc tạo nên mùa đông lạnh ở miền Bắc (đặc biệt tháng 11–3).' },
  { topic: 'Vùng kinh tế', prompt: 'Đất đỏ badan màu mỡ là tài nguyên nổi bật giúp vùng nào phát triển cây công nghiệp lâu năm (cà phê, cao su, hồ tiêu)?', options: ['Tây Nguyên', 'Đồng bằng sông Hồng', 'Trung du và miền núi Bắc Bộ', 'Duyên hải Nam Trung Bộ'], answerIndex: 0, explanation: 'Tây Nguyên sở hữu các cao nguyên xếp tầng phủ đất badan rất thích hợp trồng cà phê, hồ tiêu.' },
  { topic: 'Địa lý tự nhiên', prompt: 'Đường kinh tuyến gốc 0° đi qua đài thiên văn Greenwich nằm ở quốc gia nào?', options: ['Vương quốc Anh', 'Pháp', 'Tây Ban Nha', 'Thụy Sĩ'], answerIndex: 0, explanation: 'Kinh tuyến 0° đi qua Greenwich (ngoại ô London, Anh), chia Trái Đất thành bán cầu Đông và Tây.' },
  { topic: 'Châu lục & Đại dương', prompt: 'Châu lục có diện tích lớn nhất và đông dân nhất trên Trái Đất là:', options: ['Châu Á', 'Châu Phi', 'Châu Mỹ', 'Châu Âu'], answerIndex: 0, explanation: 'Châu Á chiếm khoảng 30% diện tích đất nổi và hơn một nửa dân số thế giới.' },
  { topic: 'Châu lục & Đại dương', prompt: 'Đại dương rộng lớn nhất và sâu nhất hành tinh là đại dương nào?', options: ['Thái Bình Dương', 'Đại Tây Dương', 'Ấn Độ Dương', 'Bắc Băng Dương'], answerIndex: 0, explanation: 'Thái Bình Dương bao phủ gần 1/3 bề mặt Trái Đất và có rãnh Mariana sâu gần 11.000 m.' },
  { topic: 'Địa hình thế giới', prompt: 'Trái Đất có dạng hình gì và quay tự quay quanh trục theo hướng nào?', options: ['Hình cầu, từ Tây sang Đông', 'Hình cầu, từ Đông sang Tây', 'Hình elip phẳng, đứng yên', 'Hình cầu, từ Bắc xuống Nam'], answerIndex: 0, explanation: 'Trái Đất tự quay từ Tây sang Đông khiến ta thấy Mặt Trời mọc ở hướng Đông, lặn hướng Tây.' },
  { topic: 'Sông ngòi Việt Nam', prompt: 'Hệ thống sông Mê Kông chảy vào lãnh thổ Việt Nam tạo thành:', options: ['Sông Tiền và sông Hậu (Cửu Long)', 'Sông Hồng và sông Thái Bình', 'Sông Đồng Nai và sông Sài Gòn', 'Sông Mã và sông Lam'], answerIndex: 0, explanation: 'Vào Việt Nam, sông Mê Kông chia hai nhánh lớn Tiền Giang và Hậu Giang rồi đổ ra 9 cửa biển.' },
  { topic: 'Địa lý dân cư', prompt: 'Việt Nam nằm ở múi giờ số mấy theo giờ chuẩn quốc tế (GMT/UTC)?', options: ['UTC+7', 'UTC+8', 'UTC+6', 'UTC+9'], answerIndex: 0, explanation: 'Giờ chuẩn Việt Nam đi trước giờ Greenwich đúng 7 tiếng (múi giờ số 7).' },
  { topic: 'Khí hậu toàn cầu', prompt: 'Khu vực nào trên Trái Đất nhận được lượng bức xạ Mặt Trời lớn nhất quanh năm?', options: ['Đới nóng (vùng Nội chí tuyến quanh Xích đạo)', 'Đới ôn hòa', 'Đới lạnh vùng Cực Bắc', 'Vùng cực Nam Nam Cực'], answerIndex: 0, explanation: 'Vùng giữa chí tuyến Bắc (23°27\'B) và chí tuyến Nam (23°27\'N) có góc chiếu Mặt Trời lớn quanh năm.' },
  { topic: 'Vị trí địa lý', prompt: 'Điểm cực Bắc của nước ta trên đất liền thuộc xã Lũng Cú, huyện Đồng Văn, tỉnh nào?', options: ['Tỉnh Hà Giang', 'Tỉnh Cao Bằng', 'Tỉnh Lạng Sơn', 'Tỉnh Điện Biên'], answerIndex: 0, explanation: 'Cột cờ Lũng Cú (Hà Giang) đánh dấu điểm cực Bắc phần đất liền Việt Nam.' },
  { topic: 'Tài nguyên biển', prompt: 'Việt Nam có đường bờ biển hình chữ S kéo dài khoảng bao nhiêu km (từ Móng Cái đến Hà Tiên)?', options: ['Khoảng 3.260 km', 'Khoảng 1.200 km', 'Khoảng 5.800 km', 'Khoảng 850 km'], answerIndex: 0, explanation: 'Đường bờ biển Việt Nam dài khoảng 3.260 km qua 28 tỉnh, thành phố giáp biển.' },
  { topic: 'Khoáng sản', prompt: 'Bể than đá lớn nhất của Việt Nam tập trung chủ yếu ở tỉnh nào?', options: ['Quảng Ninh', 'Thái Nguyên', 'Nghệ An', 'Bình Định'], answerIndex: 0, explanation: 'Quảng Ninh sở hữu nguồn than antraxit chất lượng cao chiếm trên 90% trữ lượng cả nước.' },
  { topic: 'Mạng lưới tọa độ', prompt: 'Vĩ tuyến lớn nhất (0°) chia Trái Đất thành hai nửa Bắc bán cầu và Nam bán cầu gọi là:', options: ['Đường Xích đạo', 'Chí tuyến Bắc', 'Vòng cực Nam', 'Kinh tuyến đổi ngày'], answerIndex: 0, explanation: 'Xích đạo là vòng tròn vĩ tuyến dài nhất ở vĩ độ 0°.' },
  { topic: 'Sông ngòi Việt Nam', prompt: 'Con sông lớn bồi đắp nên vùng đồng bằng châu thổ Bắc Bộ màu mỡ và chảy qua Thủ đô Hà Nội là:', options: ['Sông Hồng', 'Sông Cửu Long', 'Sông Đồng Nai', 'Sông Hương'], answerIndex: 0, explanation: 'Sông Hồng mang lượng phù sa rất giàu tạo nên Đồng bằng sông Hồng trù phú.' },
  { topic: 'Dân số & Đô thị', prompt: 'Hiện nay trên cả nước Việt Nam có 63 tỉnh, thành phố; đâu là 2 đô thị đặc biệt lớn nhất về quy mô dân số và kinh tế?', options: ['Hà Nội và TP. Hồ Chí Minh', 'Đà Nẵng và Cần Thơ', 'Hải Phòng và Huế', 'Nha Trang và Biên Hòa'], answerIndex: 0, explanation: 'Thủ đô Hà Nội và TP. Hồ Chí Minh là hai trung tâm kinh tế, văn hóa, giáo dục hàng đầu cả nước.' },
  { topic: 'Khí tượng - Thủy văn', prompt: 'Hiện tượng Trái Đất chuyển động tự quay quanh trục sinh ra hệ quả địa lý rõ rệt nào hằng ngày?', options: ['Sự luân phiên ngày và đêm trên khắp bề mặt Trái Đất', 'Bốn mùa Xuân Hạ Thu Đông thay đổi trong năm', 'Động đất ở lõi trong cùng hành tinh', 'Sự hình thành mỏ than đá cổ đại'], answerIndex: 0, explanation: 'Quay quanh trục 24 giờ gây ngày đêm luân phiên; quay quanh Mặt Trời (trục nghiêng) gây 4 mùa.' },
  { topic: 'Địa lý thế giới', prompt: 'Kênh đào nối liền hai đại dương lớn là Đại Tây Dương và Thái Bình Dương qua Trung Mỹ tên là gì?', options: ['Kênh đào Panama', 'Kênh đào Suez', 'Eo biển Gibraltar', 'Kênh Nhiêu Lộc'], answerIndex: 0, explanation: 'Kênh đào Panama rút ngắn hàng nghìn hải lý vận tải biển Đông – Tây châu Mỹ.' },
  { topic: 'Địa hình thế giới', prompt: 'Dãy núi trẻ cao và đồ sộ nhất thế giới có đỉnh Everest (8.848 m) nằm ở châu lục nào?', options: ['Dãy Himalaya ở Châu Á', 'Dãy An-đét ở Nam Mỹ', 'Dãy An-pơ ở Châu Âu', 'Dãy Rốc-ki ở Bắc Mỹ'], answerIndex: 0, explanation: 'Himalaya thuộc khu vực Nam Á – Đông Á, nơi giáp ranh hai mảng kiến tạo Ấn-Úc và Á-Âu.' },
  { topic: 'Khí hậu Việt Nam', prompt: 'Gió Tây khô nóng ("gió Lào") vào mùa hạ thường gây nắng nóng gay gắt nhất tại vùng nào của Việt Nam?', options: ['Vùng Bắc Trung Bộ (từ Thanh Hóa đến Thừa Thiên Huế)', 'Vùng đồng bằng sông Cửu Long', 'Vùng núi cao Hoàng Liên Sơn', 'Quần đảo Trường Sa'], answerIndex: 0, explanation: 'Gió ẩm Tây Nam bị dãy Trường Sơn chắn lại, khi tràn xuống sườn Đông mất hơi nước trở nên khô nóng.' },
  { topic: 'Tài nguyên rừng', prompt: 'Hệ sinh thái rừng ngập mặn ven biển lớn nhất Việt Nam tập trung tiêu biểu ở vùng nào?', options: ['Cần Giờ (TP.HCM) và Đất Mũi Cà Mau', 'Cao nguyên Đắk Lắk', 'Vùng núi đá vôi Đồng Văn (Hà Giang)', 'Thung lũng Điện Biên'], answerIndex: 0, explanation: 'Rừng ngập mặn Cà Mau và Cần Giờ đóng vai trò "lá phổi xanh" chống xói lở bờ biển rất hiệu quả.' },
  { topic: 'Bản đồ học', prompt: 'Nếu bản đồ có tỉ lệ `1 : 100.000`, khoảng cách `5 cm` đo trên bản đồ tương ứng với bao nhiêu km ngoài thực tế?', options: ['5 km', '50 km', '0,5 km', '500 km'], answerIndex: 0, explanation: '5 cm × 100.000 = 500.000 cm = 5.000 m = 5 km.' }
];

const INFORMATICS_QUESTION_BANK = [
  { topic: 'Hệ nhị phân', prompt: 'Máy tính xử lý và biểu diễn mọi thông tin (số, chữ, ảnh, âm thanh) dưới dạng các dãy ký hiệu nào?', options: ['Hai chữ số 0 và 1 (bit)', 'Thập phân từ 0 đến 9', 'Hệ chữ cái La Mã', 'Hệ 24 chữ cái Latinh'], answerIndex: 0, explanation: 'Hệ nhị phân chỉ gồm hai trạng thái tắt/bật ứng với bit 0 và bit 1.' },
  { topic: 'Đơn vị dữ liệu', prompt: 'Theo chuẩn đơn vị lưu trữ tin học, 1 Byte (B) bằng bao nhiêu bit?', options: ['8 bit', '16 bit', '4 bit', '1024 bit'], answerIndex: 0, explanation: '1 Byte tiêu chuẩn gồm đúng 8 bit; còn 1 Kilobyte (KB) xấp xỉ 1024 Byte.' },
  { topic: 'Phần cứng máy tính', prompt: 'Bộ phận nào được ví như "bộ não" xử lý và điều khiển mọi hoạt động của máy tính?', options: ['CPU (Bộ xử lý trung tâm)', 'RAM (Bộ nhớ trong)', 'Ổ cứng SSD', 'Màn hình & Chuột'], answerIndex: 0, explanation: 'CPU (Central Processing Unit) thực hiện giải mã và xử lý các lệnh chương trình.' },
  { topic: 'Bộ nhớ', prompt: 'Sự khác biệt chính giữa RAM và ổ cứng (SSD/HDD) khi ngắt nguồn điện là gì?', options: ['Dữ liệu trong RAM sẽ bị mất khi tắt máy, ổ cứng vẫn lưu lại', 'Ổ cứng mất hết dữ liệu khi tắt máy', 'RAM lưu trữ phim ảnh vĩnh viễn không bao giờ mất', 'Cả hai đều có tốc độ y hệt nhau'], answerIndex: 0, explanation: 'RAM là bộ nhớ tạm thời (volatile memory), còn SSD/HDD lưu trữ lâu dài.' },
  { topic: 'Bảng tính Excel', prompt: 'Trong Excel / Google Sheets, hàm nào dùng để tính giá trị TRUNG BÌNH CỘNG của vùng A1:A10?', options: ['=AVERAGE(A1:A10)', '=SUM(A1:A10)', '=MAX(A1:A10)', '=COUNT(A1:A10)'], answerIndex: 0, explanation: 'AVERAGE tính trung bình cộng; SUM tính tổng; MAX tìm giá trị lớn nhất; COUNT đếm ô chứa số.' },
  { topic: 'Bảng tính Excel', prompt: 'Để cố định địa chỉ ô B2 khi sao chép công thức trong Excel (địa chỉ tuyệt đối), ta viết thế nào?', options: ['$B$2', '#B#2', '@B@2', '&B&2'], answerIndex: 0, explanation: 'Ký hiệu dấu đô la "$" trước tên cột và số hàng ($B$2) giữ nguyên tham chiếu khi kéo công thức.' },
  { topic: 'Thuật toán', prompt: 'Thuật toán tìm kiếm nhị phân (Binary Search) chỉ hoạt động chính xác khi danh sách đầu vào thỏa điều kiện nào?', options: ['Đã được sắp xếp tăng dần hoặc giảm dần', 'Chỉ chứa toàn số chẵn', 'Có ít hơn 10 phần tử', 'Chứa các phần tử ngẫu nhiên lộn xộn'], answerIndex: 0, explanation: 'Tìm kiếm nhị phân chia đôi liên tiếp dựa vào thứ tự đã sắp xếp của danh sách.' },
  { topic: 'Lập trình Python', prompt: 'Kết quả in ra màn hình của đoạn mã Python: `x = 7; print(x // 2, x % 2)` là gì?', options: ['3 1', '3.5 1', '3 3', '4 1'], answerIndex: 0, explanation: 'Toán tử "//" chia lấy phần nguyên (7 // 2 = 3), toán tử "%" chia lấy phần dư (7 % 2 = 1).' },
  { topic: 'Lập trình Scratch', prompt: 'Trong Scratch, nhóm lệnh màu cam chứa "Nếu ... thì ...", "Lặp lại ... lần" thuộc nhóm nào?', options: ['Điều khiển (Control)', 'Chuyển động (Motion)', 'Cảm biến (Sensing)', 'Hiển thị (Looks)'], answerIndex: 0, explanation: 'Khối lệnh điều khiển luồng rẽ nhánh và vòng lặp nằm ở mục Control.' },
  { topic: 'Web & HTML', prompt: 'Trong ngôn ngữ HTML, thẻ nào dùng để tạo một siêu liên kết (hyperlink) dẫn tới trang web khác?', options: ['<a href="...">', '<img src="...">', '<p>...</p>', '<br>'], answerIndex: 0, explanation: 'Thẻ <a> (anchor) kết hợp thuộc tính href xác định địa chỉ đích của liên kết.' },
  { topic: 'Mạng & Internet', prompt: 'Giao thức HTTPS an toàn hơn HTTP ở điểm cốt lõi nào?', options: ['Mã hóa dữ liệu truyền đi giữa trình duyệt và máy chủ', 'Không cần kết nối Wi-Fi vẫn vào web được', 'Tự động tăng tốc độ CPU lên gấp đôi', 'Ẩn toàn bộ hình ảnh trên trang web'], answerIndex: 0, explanation: 'HTTPS dùng lớp mã hóa TLS/SSL giúp bảo mật mật khẩu và thông tin cá nhân trên đường truyền.' },
  { topic: 'An toàn thông tin', prompt: 'Hành động nào sau đây giúp bảo vệ tài khoản học tập trực tuyến AN TOÀN nhất?', options: ['Đặt mật khẩu mạnh (chữ hoa, thường, số, ký tự) và không chia sẻ mã OTP', 'Dùng ngày sinh 123456 cho mọi tài khoản để dễ nhớ', 'Nhấn ngay vào link lạ trúng thưởng để nhận quà', 'Lưu mật khẩu trên máy tính công cộng ở quán net'], answerIndex: 0, explanation: 'Mật khẩu mạnh kết hợp bảo vệ OTP tránh nguy cơ bị chiếm đoạt tài khoản.' },
  { topic: 'Phím tắt thông dụng', prompt: 'Tổ hợp phím Ctrl + Z (trên Windows) trong hầu hết phần mềm soạn thảo có tác dụng gì?', options: ['Hoàn tác thao tác vừa thực hiện (Undo)', 'Lưu tệp tin nhanh (Save)', 'Sao chép vùng đang chọn (Copy)', 'In văn bản (Print)'], answerIndex: 0, explanation: 'Ctrl+Z là Undo; Ctrl+S là Save; Ctrl+C là Copy; Ctrl+V là Paste.' },
  { topic: 'Hệ điều hành', prompt: 'Phần mềm nào dưới đây là một Hệ điều hành mã nguồn mở phổ biến?', options: ['Linux (Ubuntu)', 'Microsoft Word', 'Google Chrome', 'Adobe Photoshop'], answerIndex: 0, explanation: 'Linux là hệ điều hành mã nguồn mở; Word, Chrome, Photoshop là phần mềm ứng dụng.' },
  { topic: 'Đạo đức số', prompt: 'Khi sử dụng hình ảnh hoặc bài viết của người khác vào bài thuyết trình học tập, học sinh cần làm gì?', options: ['Ghi rõ nguồn trích dẫn và tôn trọng bản quyền tác giả', 'Xóa tên tác giả đi để nhận là của mình', 'Tùy ý chỉnh sửa sai sự thật rồi phát tán', 'Không cần hỏi hay ghi nguồn vì trên mạng là miễn phí'], answerIndex: 0, explanation: 'Ghi rõ nguồn trích dẫn thể hiện sự trung thực và tuân thủ Luật Sở hữu trí tuệ.' },
  { topic: 'Thiết bị ngoại vi', prompt: 'Thiết bị nào sau đây vừa có chức năng nhập dữ liệu vừa có chức năng xuất dữ liệu?', options: ['Màn hình cảm ứng (Touchscreen)', 'Máy in (Printer)', 'Chuột máy tính (Mouse)', 'Bàn phím (Keyboard)'], answerIndex: 0, explanation: 'Màn hình cảm ứng vừa hiển thị hình ảnh ra ngoài vừa nhận thao tác chạm từ người dùng.' },
  { topic: 'An toàn mạng', prompt: 'Tấn công "Phishing" (Giả mạo lừa đảo trên mạng) thường thực hiện bằng thủ đoạn nào?', options: ['Gửi tin nhắn/email giả mạo ngân hàng, trường học kèm link giả để đánh cắp mật khẩu', 'Quét virus miễn phí cho máy tính', 'Nâng cấp dung lượng RAM từ xa', 'Tạo bản sao lưu dữ liệu vào ổ USB'], answerIndex: 0, explanation: 'Cần kiểm tra kỹ tên miền URL chính xác trước khi nhập bất kỳ mật khẩu hay mã OTP nào.' },
  { topic: 'Định dạng tệp', prompt: 'Phần mở rộng tệp nào dưới đây đại diện cho hình ảnh nền trong suốt hỗ trợ chuẩn web phổ biến?', options: ['.png (Portable Network Graphics)', '.mp3', '.docx', '.xlsx'], answerIndex: 0, explanation: 'PNG hỗ trợ kênh alpha (nền trong suốt) không mất dữ liệu; MP3 là âm thanh; DOCX là Word.' },
  { topic: 'Lập trình Python', prompt: 'Kiểu dữ liệu `list` trong Python được khai báo bằng cặp dấu ngoặc nào?', options: ['Dấu ngoặc vuông [ ]', 'Dấu ngoặc nhọn { } chỉ tập hợp', 'Dấu nháy đơn \' \'', 'Dấu ngoặc góc < >'], answerIndex: 0, explanation: 'Ví dụ: `diem = [8, 9, 10]` tạo một danh sách có thể thêm/sửa phần tử.' },
  { topic: 'Hệ cơ số', prompt: 'Số thập phân `10` khi chuyển sang hệ nhị phân (cơ số 2) viết là dãy bit nào?', options: ['1010', '1100', '1001', '1110'], answerIndex: 0, explanation: '1×8 + 0×4 + 1×2 + 0×1 = 10 ⇒ hệ nhị phân là 1010.' },
  { topic: 'Mạng máy tính', prompt: 'Địa chỉ IP phiên bản 4 (IPv4) phổ biến gồm 4 nhóm số ngăn cách bởi dấu chấm, mỗi số nằm trong khoảng:', options: ['Từ 0 đến 255', 'Từ 1 đến 1000', 'Từ 0 đến 99', 'Từ 100 đến 500'], answerIndex: 0, explanation: 'IPv4 gồm 32 bit chia thành 4 octet (mỗi octet 8 bit biểu diễn giá trị từ 0 đến 255).' },
  { topic: 'Trí tuệ nhân tạo', prompt: 'Khi sử dụng trợ lý AI học tập (như Robert Raumania) để hỗ trợ làm bài, thái độ sử dụng đúng đắn nhất là:', options: ['Hiểu từng bước giải, tự làm lại để nắm bản chất và đối chiếu kiểm lỗi sai', 'Chép y nguyên không cần đọc hiểu', 'Chia sẻ mật khẩu cá nhân của bạn bè cho AI xem', 'Tin 100% mà không kiểm tra lại phép tính'], answerIndex: 0, explanation: 'AI là công cụ hướng dẫn tư duy và rà soát lỗi sai giúp bạn tiến bộ nhanh hơn.' },
  { topic: 'Quản lý RAM', prompt: 'Vì sao việc mở hàng chục tab video/ảnh độ phân giải cao cùng lúc dễ làm trình duyệt ăn nhiều RAM và giật lag?', options: ['Mỗi tab phải cấp phát bộ nhớ lưu DOM, cache hình ảnh giải mã và tiến trình JS riêng', 'Vì màn hình sẽ tự tăng độ dày lên', 'Do bàn phím truyền quá nhiều chữ cái', 'Vì ổ đĩa CD bị quay ngược'], answerIndex: 0, explanation: 'Đóng bớt tab thừa, dọn ảnh nền lớn và bật chế độ Potato Machine giúp giải phóng RAM đáng kể!' },
  { topic: 'Soạn thảo & Trình chiếu', prompt: 'Phím chức năng nào trong PowerPoint dùng để bắt đầu trình chiếu ngay từ slide đầu tiên?', options: ['Phím F5', 'Phím Esc', 'Tổ hợp Ctrl + W', 'Phím Caps Lock'], answerIndex: 0, explanation: 'F5 bắt đầu trình chiếu từ trang đầu; Shift + F5 trình chiếu từ slide hiện tại.' }
];

const CIVICS_QUESTION_BANK = [
  { topic: 'Phẩm chất đạo đức', prompt: 'Đức tính tôn trọng sự thật, tôn trọng lẽ phải, không gian dối trong học tập và cuộc sống là biểu hiện của:', options: ['Trung thực', 'Khoan dung', 'Khiêm tốn', 'Chí công vô tư'], answerIndex: 0, explanation: 'Trung thực giúp xây dựng niềm tin, sự tự trọng và môi trường học đường lành mạnh.' },
  { topic: 'Tình bạn & Đoàn kết', prompt: 'Khi bạn cùng lớp vô tình mắc lỗi với mình và đã thành thật xin lỗi, thái độ ứng xử nào thể hiện sự khoan dung?', options: ['Bỏ qua, góp ý nhẹ nhàng giúp bạn tiến bộ', 'Kể xấu bạn khắp lớp để trả đũa', 'Cắt đứt quan hệ và tẩy chay bạn vĩnh viễn', 'Ghi hận chờ cơ hội châm chọc lại'], answerIndex: 0, explanation: 'Khoan dung là rộng lòng tha thứ cho người khác khi họ biết hối cải và sửa chữa.' },
  { topic: 'Kỷ luật & Pháp luật', prompt: 'Khi tham gia giao thông bằng xe đạp điện hoặc xe máy điện, học sinh bắt buộc phải thực hiện quy định nào?', options: ['Đội mũ bảo hiểm đạt chuẩn, cài quai đúng quy cách và đi đúng làn', 'Chở ba người miễn không vượt đèn đỏ', 'Đi hàng ba vừa đi vừa đùa giỡn cho vui', 'Chỉ cần đội mũ khi nhìn thấy cảnh sát giao thông'], answerIndex: 0, explanation: 'Đội mũ bảo hiểm cài quai đúng quy cách bảo vệ tính mạng và tuân thủ Luật Giao thông đường bộ.' },
  { topic: 'Phòng chống bạo lực', prompt: 'Khi chứng kiến bạn học bị bắt nạt hoặc cô lập trên mạng xã hội, em nên làm gì?', options: ['Báo ngay cho GVCN/nhà trường/phụ huynh và động viên bạn', 'Quay video tung lên mạng để câu lượt xem', 'Làm ngơ coi như không liên quan đến mình', 'Hùa theo bình luận chế giễu bạn'], answerIndex: 0, explanation: 'Thông báo kịp thời tới thầy cô, gia đình giúp ngăn chặn bạo lực học đường và bảo vệ bạn.' },
  { topic: 'Trách nhiệm công dân', prompt: 'Không phân biệt đối xử vì hoàn cảnh gia đình, công tâm giải quyết việc chung theo lợi ích tập thể là phẩm chất gì?', options: ['Chí công vô tư', 'Năng động sáng tạo', 'Tự lập', 'Lịch sự tế nhị'], answerIndex: 0, explanation: 'Chí công vô tư là đặt lợi ích chung lên trên lợi ích riêng, không thiên vị.' },
  { topic: 'Quản lý thời gian', prompt: 'Cách nào giúp học sinh quản lý thời gian hiệu quả nhất trong tuần học?', options: ['Lập thời gian biểu rõ ràng, ưu tiên việc quan trọng làm trước', 'Chơi game hết buổi tối rồi gần sáng mới làm bài', 'Làm nhiều việc cùng lúc không cần kế hoạch', 'Đợi sát ngày kiểm tra mới học dồn'], answerIndex: 0, explanation: 'Sắp xếp thứ tự ưu tiên giúp học tập hiệu quả và vẫn có thời gian nghỉ ngơi hợp lý.' },
  { topic: 'Bảo vệ môi trường', prompt: 'Hành động thiết thực nào của học sinh góp phần bảo vệ môi trường tại trường học?', options: ['Phân loại rác đúng nơi quy định, tiết kiệm điện nước', 'Vứt vỏ bánh kẹo xuống gầm bàn vì có bác lao công dọn', 'Bật điều hòa và quạt hết cỡ rồi bỏ đi chơi thể thao', 'Xả rác nhựa ra sân trường khi tan học'], answerIndex: 0, explanation: 'Giữ vệ sinh chung và tiết kiệm năng lượng là trách nhiệm công dân bảo vệ Trái Đất xanh.' },
  { topic: 'Quyền trẻ em', prompt: 'Theo Luật Trẻ em Việt Nam, mọi trẻ em đều có nhóm quyền cơ bản nào sau đây?', options: ['Quyền được sống, bảo vệ, phát triển và tham gia', 'Chỉ có quyền vui chơi không cần học tập', 'Quyền tự ý bỏ học đi làm kiếm tiền dưới 14 tuổi', 'Quyền xâm phạm thư từ cá nhân của bạn bè'], answerIndex: 0, explanation: 'Công ước Quốc tế và Luật Trẻ em Việt Nam bảo đảm 4 nhóm quyền cốt lõi gắn với bổn phận học sinh.' },
  { topic: 'Di sản văn hóa', prompt: 'Việc giữ gìn di tích lịch sử, trang phục truyền thống và tiếng nói dân tộc là thể hiện:', options: ['Bảo vệ và phát huy di sản văn hóa dân tộc', 'Tư tưởng bảo thủ lạc hậu', 'Chống lại hội nhập quốc tế', 'Chỉ là nhiệm vụ riêng của ngành du lịch'], answerIndex: 0, explanation: 'Mỗi học sinh có trách nhiệm trân trọng, gìn giữ bản sắc văn hóa Việt Nam.' },
  { topic: 'Phòng chống tệ nạn', prompt: 'Trước lời rủ rê dùng thử thuốc lá điện tử hay chất kích thích lạ, học sinh cần ứng xử ra sao?', options: ['Kiên quyết từ chối dứt khoát và rời khỏi nơi đó ngay', 'Thử một lần cho biết vì sợ bạn chê nhát', 'Giấu giếm giữ hộ cho bạn mang vào trường', 'Mua giúp bạn để lấy lòng tin'], answerIndex: 0, explanation: 'Thuốc lá điện tử và chất gây nghiện gây hại nghiêm trọng tới não bộ và tương lai.' },
  { topic: 'Sống tự lập', prompt: 'Biểu hiện nào chứng tỏ học sinh biết sống tự lập phù hợp lứa tuổi?', options: ['Tự giác học bài, sắp xếp góc học tập và làm việc nhà vừa sức', 'Mọi việc đều đợi bố mẹ làm giúp mới chịu', 'Tự ý rời nhà đi chơi xa không xin phép gia đình', 'Không nghe bất kỳ lời khuyên nào của thầy cô'], answerIndex: 0, explanation: 'Tự lập là chủ động tự làm những công việc của bản thân và tự tin vượt khó.' },
  { topic: 'Dân chủ & Kỷ luật', prompt: 'Phát biểu ý kiến xây dựng lớp học trong giờ sinh hoạt cuối tuần là biểu hiện của:', options: ['Thực hiện quyền dân chủ trong tập thể', 'Gây rối mất trật tự lớp học', 'Vi phạm nội quy trường học', 'Thể hiện sự ích kỷ cá nhân'], answerIndex: 0, explanation: 'Dân chủ đúng đắn luôn đi đôi với kỷ luật và tinh thần xây dựng tập thể.' },
  { topic: 'Gia đình văn hóa', prompt: 'Bổn phận quan trọng của con cháu đối với ông bà, cha mẹ là gì?', options: ['Hiếu thảo, kính trọng, lễ phép và chăm chỉ học tập', 'Chỉ đòi hỏi mua sắm đồ đắt tiền', 'Cãi lại khi bố mẹ góp ý sai sót', 'Phó mặc mọi việc gia đình cho người lớn'], answerIndex: 0, explanation: 'Hiếu thảo là truyền thống đạo lý tốt đẹp hàng đầu của gia đình Việt Nam.' },
  { topic: 'Quyền & Nghĩa vụ lao động', prompt: 'Lao động của học sinh khi tham gia trực nhật lớp, lao động công ích trường học mang ý nghĩa gì?', options: ['Rèn luyện kỹ năng, ý thức tập thể và yêu quý thành quả lao động', 'Là hình phạt nặng nề đối với học sinh', 'Lãng phí thời gian học các môn văn hóa', 'Không có giá trị gì cho tương lai'], answerIndex: 0, explanation: 'Lao động vừa sức giúp học sinh trưởng thành, biết quý trọng sức lao động.' },
  { topic: 'Hòa bình & Hợp tác', prompt: 'Thế hệ trẻ Việt Nam ngày nay đóng góp vào xây dựng hòa bình, hữu nghị bằng cách nào?', options: ['Chủ động học ngoại ngữ, tri thức và tôn trọng sự đa dạng văn hóa', 'Kỳ thị các dân tộc và văn hóa khác biệt', 'Khuyến khích xung đột trên không gian mạng', 'Từ chối giao lưu học hỏi bạn bè quốc tế'], answerIndex: 0, explanation: 'Tinh thần tôn trọng, hợp tác giúp cộng đồng thế giới phát triển bền vững.' },
  { topic: 'Lý tưởng sống', prompt: 'Mục tiêu đúng đắn nhất trong lý tưởng sống của học sinh thời đại mới là gì?', options: ['Học tập tốt, rèn đạo đức và cống hiến cho gia đình, quê hương', 'Sống hưởng thụ không cần mục tiêu phấn đấu', 'Tìm mọi cách nổi tiếng bất chấp đúng sai', 'Đổ lỗi hoàn cảnh mỗi khi gặp thất bại'], answerIndex: 0, explanation: 'Lý tưởng cao đẹp giúp bạn trẻ định hướng hành động và sống có ích mỗi ngày.' },
  { topic: 'Văn hóa ứng xử', prompt: 'Khi trò chuyện trong nhóm Chat lớp hoặc Forum trường học, hành vi nào thể hiện công dân số văn minh?', options: ['Dùng lời lẽ lịch sự, tôn trọng thầy cô bạn bè, không spam hay công kích cá nhân', 'Đăng ảnh dìm hàng bạn cùng lớp để câu tương tác', 'Gửi tin nhắn rác liên tục làm trôi thông báo của lớp', 'Tung tin đồn chưa kiểm chứng gây hoang mang'], answerIndex: 0, explanation: 'Không gian mạng vẫn là môi trường tập thể, đòi hỏi tinh thần tôn trọng và trách nhiệm.' },
  { topic: 'Phòng tránh tai nạn', prompt: 'Khi gặp sự cố rò rỉ khí gas trong bếp, việc TUYỆT ĐỐI KHÔNG ĐƯỢC LÀM là gì?', options: ['Bật bật lửa, bấm công tắc điện hay nghe điện thoại tại chỗ (gây tia lửa điện cháy nổ)', 'Khóa ngay van bình gas', 'Mở toang tất cả cửa sổ, cửa chính cho thông thoáng', 'Rời khỏi khu vực nguy hiểm và báo người lớn'], answerIndex: 0, explanation: 'Tia lửa nhỏ từ công tắc đèn cũng có thể kích nổ hỗn hợp khí gas trong phòng kín.' },
  { topic: 'Tiết kiệm & Liêm khiết', prompt: 'Nhặt được chiếc ví hoặc điện thoại bạn học đánh rơi ở sân trường, học sinh nên làm gì?', options: ['Giao nộp lại cho thầy cô Tổng phụ trách hoặc Ban Giám hiệu để trả người mất', 'Giữ làm của riêng vì không ai nhìn thấy', 'Đòi người mất phải trả tiền thưởng lớn mới trả', 'Vứt vào thùng rác cho đỡ phiền'], answerIndex: 0, explanation: 'Hành động trả lại của rơi thể hiện đức tính thật thà, liêm khiết đáng quý.' },
  { topic: 'Tôn trọng sự đa dạng', prompt: 'Ứng xử nào thể hiện sự tôn trọng bạn cùng lớp có hoàn cảnh hoặc khuyết tật thể chất?', options: ['Thân thiện, sẵn sàng hỗ trợ đúng lúc và tuyệt đối không trêu chọc khuyết điểm của bạn', 'Đặt biệt danh chế giễu khiến bạn tổn thương', 'Không cho bạn tham gia hoạt động tập thể nào', 'Xa lánh nói xấu sau lưng'], answerIndex: 0, explanation: 'Mọi học sinh đều bình đẳng về quyền học tập, hòa nhập và được tôn trọng nhân phẩm.' },
  { topic: 'Quản lý tài chính', prompt: 'Cách chi tiêu thông minh với tiền lì xì hoặc tiền tiêu vặt của học sinh là gì?', options: ['Lập kế hoạch trích tiết kiệm trước, chỉ mua đồ dùng thực sự cần thiết', 'Tiêu sạch ngay trong một ngày cho bạn bè ngưỡng mộ', 'Vay mượn thêm để mua đồ chơi đắt tiền vượt khả năng', 'Không cần phân biệt món cần và món muốn'], answerIndex: 0, explanation: 'Thói quen quản lý tài chính sớm giúp tự lập và biết trân trọng công sức lao động của cha mẹ.' },
  { topic: 'An toàn thông tin', prompt: 'Tại sao không nên tự ý chụp ảnh bài kiểm tra hay thông tin riêng tư của người khác đăng công khai khi chưa xin phép?', options: ['Vì đó là xâm phạm quyền riêng tư và dữ liệu cá nhân được pháp luật bảo vệ', 'Vì máy ảnh sẽ bị hỏng ống kính', 'Vì làm vậy khiến tốc độ Wi-Fi chậm lại', 'Không có vấn đề gì vì ai cũng thích lên mạng'], answerIndex: 0, explanation: 'Pháp luật bảo vệ quyền hình ảnh cá nhân, danh dự và bí mật đời tư của mỗi công dân.' },
  { topic: 'Đoàn kết tập thể', prompt: 'Tinh thần "Tương thân tương ái" trong lớp học được thể hiện rõ nhất qua việc:', options: ['Chia sẻ vở ghi cho bạn khi bạn ốm nghỉ học, cùng hỗ trợ nhau tiến bộ', 'Giấu giếm tài liệu hay vì sợ bạn điểm cao hơn mình', 'Cười nhạo khi bạn phát biểu nhầm trước lớp', 'Bỏ mặc công việc trực nhật chung cho lớp trưởng'], answerIndex: 0, explanation: 'Sự sẻ chia giúp tập thể lớp gắn bó vững mạnh và cùng nhau đạt kết quả tốt.' },
  { topic: 'Pháp luật học đường', prompt: 'Tất cả học sinh phải chấp hành nghiêm quy định nào về bảo vệ tài sản chung của nhà trường?', options: ['Giữ gìn bàn ghế, bảng đen, thiết bị phòng học sạch đẹp, không vẽ bậy phá hoại', 'Tự ý khắc tên bằng compa lên mặt bàn gỗ', 'Đá mạnh vào cửa kính phòng học khi giờ ra chơi', 'Xé trang giấy từ sách thư viện công cộng'], answerIndex: 0, explanation: 'Bảo vệ cơ sở vật chất nhà trường là bảo vệ môi trường học tập cho chính mình và thế hệ sau.' }
];

const TECHNOLOGY_QUESTION_BANK = [
  { topic: 'Vẽ kỹ thuật', prompt: 'Trong phép chiếu vuông góc trên bản vẽ kỹ thuật, ba hình chiếu cơ bản của vật thể gồm:', options: ['Hình chiếu đứng, hình chiếu bằng, hình chiếu cạnh', 'Hình chiếu trước, hình chiếu sau, hình chiếu chéo', 'Hình chiếu tròn, hình chiếu vuông, hình chiếu tâm', 'Hình chiếu phối cảnh và mặt cắt ngang'], answerIndex: 0, explanation: 'Hình chiếu đứng nhìn từ trước, hình chiếu bằng từ trên xuống và hình chiếu cạnh từ trái sang.' },
  { topic: 'An toàn điện', prompt: 'Mạng điện sinh hoạt phổ biến trong các hộ gia đình ở Việt Nam hiện nay có điện áp định mức là:', options: ['220V — tần số 50Hz', '110V — tần số 60Hz', '380V — tần số 50Hz', '24V — dòng một chiều'], answerIndex: 0, explanation: 'Lưới điện sinh hoạt chuẩn Việt Nam dùng điện xoay chiều một pha 220V, tần số 50Hz.' },
  { topic: 'Thiết bị điện', prompt: 'Thiết bị nào tự động ngắt mạch điện khi xảy ra hiện tượng quá tải hoặc ngắn mạch để bảo vệ an toàn?', options: ['Aptomat (CB)', 'Công tắc hai cực thường', 'Ổ cắm điện nhiều lỗ', 'Bóng đèn sợi đốt'], answerIndex: 0, explanation: 'Aptomat có khả năng tự ngắt tức thời khi dòng điện vượt mức cho phép.' },
  { topic: 'An toàn điện', prompt: 'Khi thấy người thân bị điện giật chạm vào dây dẫn hở, việc đầu tiên bạn PHẢI làm là:', options: ['Ngắt ngay nguồn điện (cầu dao/aptomat) hoặc dùng vật cách điện khô gạt dây ra', 'Lập tức dùng tay không kéo mạnh nạn nhân ra', 'Tạt thẳng nước vào người nạn nhân', 'Chạm trực tiếp vào tay nạn nhân để xem mạch đập'], answerIndex: 0, explanation: 'Tuyệt đối không chạm tay trần vào người đang dính điện; phải ngắt nguồn điện trước tiên.' },
  { topic: 'Trồng trọt', prompt: 'Đất trồng có cấu tạo ba thành phần cơ bản nào giúp cây sinh trưởng tốt?', options: ['Phần rắn (chất khoáng/mùn), phần lỏng (nước) và phần khí', 'Chỉ gồm cát và đá vôi', 'Chỉ gồm phân bón hóa học và nước mưa', 'Phần kim loại, nhựa và đất sét'], answerIndex: 0, explanation: 'Rễ cây cần chất dinh dưỡng khoáng trong đất, độ ẩm nước và oxy ở phần khí để hô hấp.' },
  { topic: 'Cơ khí', prompt: 'Trong bộ truyền động ăn khớp bằng hai bánh răng, nếu bánh dẫn (Z1 = 20 răng) quay với tốc độ 100 vòng/phút truyền sang bánh bị dẫn (Z2 = 40 răng), tốc độ bánh bị dẫn là:', options: ['50 vòng/phút', '200 vòng/phút', '100 vòng/phút', '25 vòng/phút'], answerIndex: 0, explanation: 'Tỉ số truyền i = n1/n2 = Z2/Z1 = 40/20 = 2 ⇒ n2 = 100 : 2 = 50 vòng/phút.' },
  { topic: 'Vật liệu cơ khí', prompt: 'Kim loại nào dẫn điện, dẫn nhiệt tốt và rất phổ biến dùng làm lõi dây dẫn điện dân dụng?', options: ['Đồng (Cu) và Nhôm (Al)', 'Gang xám và Thép không gỉ', 'Chì và Thủy ngân', 'Kẽm nguyên chất giòn'], answerIndex: 0, explanation: 'Đồng và nhôm có điện trở suất thấp, độ dẻo cao nên rất phù hợp làm dây dẫn.' },
  { topic: 'Chế biến & Dinh dưỡng', prompt: 'Phương pháp nấu ăn nào giúp giữ lại nhiều Vitamin tan trong nước của rau củ hơn cả?', options: ['Hấp nhanh bằng hơi nước hoặc luộc nước sôi vừa đủ chín', 'Đun sôi kỹ thật lâu rồi đổ bỏ phần nước', 'Thái thật vụn và ngâm nước muối nhiều giờ trước khi nấu', 'Hâm đi hâm lại nhiều lần qua nhiều ngày'], answerIndex: 0, explanation: 'Vitamin C và nhóm B rất dễ phân hủy bởi nhiệt cao lâu dài và hòa tan mất vào nước.' },
  { topic: 'Trồng trọt', prompt: 'Biện pháp nào thân thiện với môi trường nhất trong phòng trừ sâu bệnh hại cây trồng?', options: ['Áp dụng phòng trừ tổng hợp IPM (thiên địch, giống kháng bệnh)', 'Phun thuốc trừ sâu hóa học nồng độ thật đặc hàng ngày', 'Đốt sạch toàn bộ thảm thực vật quanh vườn', 'Bón gấp ba lần lượng phân đạm hóa học'], answerIndex: 0, explanation: 'IPM kết hợp biện pháp sinh học, canh tác hợp lý để hạn chế tồn dư hóa chất độc hại.' },
  { topic: 'Năng lượng tái tạo', prompt: 'Nguồn năng lượng nào sau đây được xếp vào nhóm NĂNG LƯỢNG TÁI TẠO sạch?', options: ['Năng lượng Mặt Trời và Năng lượng Gió', 'Than đá khai thác hầm lò', 'Dầu mỏ hóa thạch', 'Khí đốt thiên nhiên không tái tạo'], answerIndex: 0, explanation: 'Năng lượng mặt trời, gió, thủy triều có khả năng tái tạo tự nhiên và ít phát thải CO₂.' },
  { topic: 'Bản vẽ nhà', prompt: 'Bản vẽ thể hiện rõ kích thước chiều dài, chiều rộng các phòng, vị trí cửa đi và nội thất ngôi nhà nhìn từ trên xuống gọi là:', options: ['Mặt bằng', 'Mặt đứng', 'Mặt cắt dọc', 'Hình chiếu trục đo'], answerIndex: 0, explanation: 'Mặt bằng là hình cắt bằng quan trọng nhất giúp hình dung bố trí các phòng trong ngôi nhà.' },
  { topic: 'Chi tiết máy', prompt: 'Bu lông và đai ốc ghép với nhau nhờ loại chi tiết nào dưới đây?', options: ['Mối ghép bằng ren (tháo lắp được)', 'Mối ghép bằng hàn (không tháo được)', 'Mối ghép bằng đinh tán cố định', 'Mối ghép dán keo nhiệt'], answerIndex: 0, explanation: 'Ren cho phép tháo lắp và siết chặt chi tiết máy dễ dàng nhiều lần.' },
  { topic: 'Nuôi thủy sản', prompt: 'Yếu tố môi trường nước nào cực kỳ quan trọng giúp tôm cá hô hấp khỏe mạnh trong ao nuôi?', options: ['Hàm lượng Oxy hòa tan (DO) đầy đủ', 'Nước càng đục bùn càng tốt', 'Nhiệt độ nước thay đổi đột ngột 15°C mỗi giờ', 'Xả trực tiếp nước thải sinh hoạt vào ao'], answerIndex: 0, explanation: 'Quạt nước sục khí giúp bổ sung oxy hòa tan, tránh tình trạng cá nổi đầu do ngạt.' },
  { topic: 'Tiết kiệm điện', prompt: 'Cách sử dụng tủ lạnh và điều hòa nào giúp tiết kiệm điện năng gia đình?', options: ['Đặt điều hòa 26–27°C, đóng kín cửa và vệ sinh lưới lọc định kỳ', 'Mở tủ lạnh liên tục để làm mát cả phòng bếp', 'Bật điều hòa 16°C ngay cả khi ngoài trời mát mẻ', 'Chọn thiết bị công suất quá lớn gấp 3 lần nhu cầu phòng'], answerIndex: 0, explanation: 'Mỗi độ tăng hợp lý trên máy lạnh và bảo dưỡng lưới lọc giúp giảm đáng kể điện năng tiêu thụ.' },
  { topic: 'Bóng đèn chiếu sáng', prompt: 'Loại đèn nào hiện nay có hiệu suất phát sáng cao nhất và tiết kiệm điện vượt trội?', options: ['Đèn LED', 'Đèn sợi đốt (dây tóc vonfram)', 'Đèn dầu hỏa', 'Đèn halogen nhiệt cao'], answerIndex: 0, explanation: 'Đèn LED chuyển hóa điện thành quang năng rất hiệu quả, tuổi thọ cao và ít tỏa nhiệt.' },
  { topic: 'Chăn nuôi', prompt: 'Biện pháp chủ động phòng bệnh truyền nhiễm hiệu quả nhất cho vật nuôi là gì?', options: ['Tiêm phòng vắc-xin đầy đủ kết hợp vệ sinh chuồng trại sạch sẽ', 'Chờ vật nuôi ốm nặng mới tìm thuốc chữa', 'Thả rông vật nuôi gần khu rác thải công cộng', 'Không cần cách ly con vật bị ốm khỏi đàn'], answerIndex: 0, explanation: 'Tiêm vắc-xin tạo miễn dịch chủ động giúp ngăn dịch bệnh lây lan trong đàn vật nuôi.' },
  { topic: 'Mạch điện gia đình', prompt: 'Trong mạch điện chiếu sáng gia đình đơn giản, công tắc điều khiển bóng đèn được mắc nối tiếp trên dây nào để an toàn khi sửa chữa?', options: ['Dây pha (dây nóng)', 'Dây trung hòa (dây nguội)', 'Dây tiếp địa xanh-vàng', 'Mắc song song với cầu chì'], answerIndex: 0, explanation: 'Mắc công tắc và cầu chì trên dây pha giúp ngắt hoàn toàn điện áp nguy hiểm khỏi đui đèn khi tắt.' },
  { topic: 'Công nghệ 4.0', prompt: 'Khái niệm "Nhà thông minh" (Smart Home) hoạt động dựa trên kết nối các cảm biến và thiết bị gia dụng qua mạng gì?', options: ['Internet vạn vật (IoT - Internet of Things)', 'Đường ống nước thủy lực', 'Dây cót đồng hồ cơ', 'Sóng siêu âm dưới biển'], answerIndex: 0, explanation: 'IoT cho phép điều khiển đèn, máy lạnh, khóa cửa từ xa và tự động hóa theo ngữ cảnh.' },
  { topic: 'Thiết kế kỹ thuật', prompt: 'Bước đầu tiên quan trọng trong quy trình thiết kế một sản phẩm kỹ thuật mới là gì?', options: ['Xác định rõ vấn đề, nhu cầu thực tế và yêu cầu kỹ thuật của sản phẩm', 'Mua vật liệu đắt tiền về lắp ngẫu nhiên trước', 'Sơn trang trí hộp đựng sản phẩm', 'Bán quảng cáo ngay khi chưa có bản vẽ'], answerIndex: 0, explanation: 'Xác định đúng nhu cầu và tiêu chí giúp phác thảo giải pháp khả thi, tránh lãng phí.' },
  { topic: 'Lâm nghiệp', prompt: 'Vai trò sinh thái cực kỳ quan trọng của rừng phòng hộ đầu nguồn là gì?', options: ['Giữ đất, chống xói mòn, hạn chế lũ quét và điều tiết nguồn nước sông suối', 'Tăng diện tích sa mạc hóa', 'Chỉ dùng để lấy than củi đốt', 'Ngăn không cho mưa rơi xuống đất'], answerIndex: 0, explanation: 'Tán rừng và bộ rễ cây giúp làm chậm dòng chảy nước mưa, bảo vệ vùng hạ du khỏi sạt lở và lũ lụt.' },
  { topic: 'Đo lường điện', prompt: 'Để đo trực tiếp cường độ dòng điện (A) chạy qua một thiết bị mà không cần cắt mạch (dùng kìm), thợ điện dùng dụng cụ nào?', options: ['Ampe kìm (Clamp meter)', 'Thước kẹp cơ khí', 'Nhiệt kế hồng ngoại', 'Cân đồng hồ lò xo'], answerIndex: 0, explanation: 'Ampe kìm đo từ trường quanh dây dẫn để suy ra dòng điện nhanh chóng và an toàn.' },
  { topic: 'Bảo quản nông sản', prompt: 'Vì sao thóc lúa sau khi thu hoạch thường được phơi khô hoặc sấy xuống độ ẩm dưới 13% trước khi nhập kho?', options: ['Để ngăn nấm mốc, mối mọt và hạt tự hô hấp làm hỏng lương thực', 'Để hạt gạo nặng cân hơn gấp đôi', 'Để kích thích hạt nảy mầm nhanh trong kho', 'Để đổi màu hạt sang đen'], answerIndex: 0, explanation: 'Độ ẩm thấp ức chế hoạt động sinh hóa và vi sinh vật, kéo dài thời gian bảo quản.' },
  { topic: 'Cơ khí chế tạo', prompt: 'Mối ghép không tháo được (như khung xe đạp thép, vỏ tàu thủy) thường sử dụng phương pháp gia công nào?', options: ['Hàn (Hàn hồ quang điện / Hàn hơi) hoặc Đinh tán', 'Lắp bằng khóa dán nhám', 'Dùng đai ốc vặn lỏng bằng tay', 'Buộc tạm bằng dây chun'], answerIndex: 0, explanation: 'Mối ghép hàn tạo liên kết nguyên khối chịu lực cao mà không cần tháo rời bộ phận.' },
  { topic: 'Công nghệ sinh học', prompt: 'Kỹ thuật "Nhân giống vô tính bằng nuôi cấy mô tế bào thực vật" có ưu điểm vượt trội nào?', options: ['Tạo hàng loạt cây giống sạch bệnh, đồng đều và giữ nguyên đặc tính quý của cây mẹ', 'Chỉ trồng được ở sa mạc không cần nước', 'Làm mỗi quả mọc ra hình vuông tức thì', 'Không cần sử dụng bất kỳ tế bào thực vật nào'], answerIndex: 0, explanation: 'Nuôi cấy mô giúp nhân nhanh giống hoa lan, chuối cấy mô, keo lai sạch virus với quy mô công nghiệp.' }
];

const ART_QUESTION_BANK = [
  { topic: 'Màu sắc hội họa', prompt: 'Ba màu CƠ BẢN (màu gốc không thể pha từ các màu khác) trong hội họa gồm những màu nào?', options: ['Đỏ — Vàng — Xanh lam', 'Đỏ — Xanh lục — Tím', 'Đen — Trắng — Xám', 'Cam — Xanh lục — Vàng'], answerIndex: 0, explanation: 'Từ 3 màu gốc Đỏ, Vàng, Xanh lam ta có thể pha trộn ra vô số màu bậc hai và bậc ba.' },
  { topic: 'Pha màu thứ cấp', prompt: 'Khi pha trộn hai màu gốc Đỏ và Vàng với tỉ lệ cân đối, ta thu được màu gì?', options: ['Màu Cam', 'Màu Tím', 'Màu Xanh lục', 'Màu Nâu đen'], answerIndex: 0, explanation: 'Đỏ + Vàng = Cam; Vàng + Xanh lam = Xanh lục; Đỏ + Xanh lam = Tím.' },
  { topic: 'Màu sắc hội họa', prompt: 'Nhóm màu nào tạo cảm giác rực rỡ, ấm áp, sôi nổi (như ánh nắng, ngọn lửa)?', options: ['Gam màu nóng (Đỏ, Cam, Vàng)', 'Gam màu lạnh (Xanh lam, Xanh lục, Tím)', 'Gam màu trung tính (Đen, Trắng)', 'Chỉ duy nhất màu Xám bạc'], answerIndex: 0, explanation: 'Gam màu nóng gắn liền với mặt trời, lửa ấm; gam màu lạnh mang lại cảm giác dịu mát.' },
  { topic: 'Màu bổ túc', prompt: 'Cặp màu bổ túc (đứng đối diện nhau trên vòng tròn màu, đặt cạnh nhau sẽ cực kỳ nổi bật) là cặp nào?', options: ['Đỏ và Xanh lục', 'Vàng và Cam', 'Xanh lam và Xanh lục', 'Tím và Đen'], answerIndex: 0, explanation: '3 cặp bổ túc chính là Đỏ – Xanh lục, Vàng – Tím và Cam – Xanh lam.' },
  { topic: 'Tranh dân gian VN', prompt: 'Bức tranh "Đám cưới chuột" và "Gà đại cát" là kiệt tác nổi tiếng của dòng tranh dân gian nào?', options: ['Tranh dân gian Đông Hồ (Bắc Ninh)', 'Tranh sơn mài Bình Dương', 'Tranh lụa hiện đại Pháp', 'Tranh thủy mặc Nhật Bản'], answerIndex: 0, explanation: 'Tranh Đông Hồ in bằng ván khắc gỗ trên giấy dó phủ điệp óng ánh đầy nét dí dỏm dân gian.' },
  { topic: 'Tranh dân gian VN', prompt: 'Vật liệu đặc trưng tạo nên mặt giấy lấp lánh ánh bạc tự nhiên trong tranh Đông Hồ là gì?', options: ['Giấy Dó quét lớp hồ điệp (từ vỏ con điệp biển giã nhỏ)', 'Giấy bạc công nghiệp tráng nhôm', 'Vải bạt ni-lông chống thấm', 'Tấm kính cường lực màu'], answerIndex: 0, explanation: 'Hồ điệp hòa trộn nước hồ nếp quét lên giấy dó tạo sắc sáng đặc trưng có một không hai.' },
  { topic: 'Luật xa gần', prompt: 'Theo quy luật phối cảnh (luật xa gần) trong vẽ tranh phong cảnh, các vật ở xa người xem hơn sẽ:', options: ['Nhỏ dần lại, nhạt màu và chi tiết mờ dần về phía đường chân trời', 'To hơn và sắc nét hơn các vật ở sát trước mặt', 'Giữ nguyên kích thước y hệt vật đứng gần', 'Luôn bay lơ lửng phía dưới mép giấy'], answerIndex: 0, explanation: 'Hai đường song song đi ra xa có xu hướng hội tụ tại điểm tụ trên đường tầm mắt.' },
  { topic: 'Danh họa Việt Nam', prompt: 'Họa sĩ nào nổi tiếng nhất Việt Nam với hàng loạt tác phẩm khắc họa "Phố cổ Hà Nội" trầm mặc?', options: ['Bùi Xuân Phái', 'Tô Ngọc Vân', 'Nguyễn Gia Trí', 'Trần Văn Cẩn'], answerIndex: 0, explanation: '"Phố Phái" là cách gọi trân trọng dành cho di sản tranh phố cổ của họa sĩ Bùi Xuân Phái.' },
  { topic: 'Danh họa Việt Nam', prompt: 'Tác phẩm sơn dầu nổi tiếng "Thiếu nữ bên hoa huệ" (1943) là kiệt tác của họa sĩ nào?', options: ['Tô Ngọc Vân', 'Nguyễn Phan Chánh', 'Nguyễn Sáng', 'Diệp Minh Châu'], answerIndex: 0, explanation: 'Họa sĩ Tô Ngọc Vân nổi danh với nét bút tinh tế khắc họa vẻ đẹp thanh lịch Hà Nội.' },
  { topic: 'Danh họa thế giới', prompt: 'Bức chân dung huyền thoại "Mona Lisa" (Nàng La Gioconda) do danh họa Phục Hưng nào vẽ?', options: ['Leonardo da Vinci', 'Pablo Picasso', 'Vincent van Gogh', 'Claude Monet'], answerIndex: 0, explanation: 'Leonardo da Vinci sáng tác Mona Lisa vào đầu thế kỷ XVI, hiện trưng bày tại bảo tàng Louvre (Pháp).' },
  { topic: 'Danh họa thế giới', prompt: 'Bức tranh "Đêm đầy sao" (The Starry Night) với những nét xoáy rực rỡ là tác phẩm của danh họa nào?', options: ['Vincent van Gogh', 'Michelangelo', 'Salvador Dalí', 'Rembrandt'], answerIndex: 0, explanation: 'Van Gogh (Hà Lan) là bậc thầy trường phái Hậu Ấn tượng với nét cọ giàu cảm xúc mãnh liệt.' },
  { topic: 'Chất liệu mỹ thuật', prompt: 'Loại tranh truyền thống Việt Nam sử dụng nhựa cây sơn ta kết hợp vỏ trứng, son, bạc, vàng mài dưới nước gọi là:', options: ['Tranh sơn mài', 'Tranh phấn tiên', 'Tranh sáp dầu học sinh', 'Tranh ký họa chì than'], answerIndex: 0, explanation: 'Sơn mài Việt Nam là chất liệu độc đáo đòi hỏi công phu mài nhiều lớp để lộ sắc màu ẩn sâu.' },
  { topic: 'Bố cục tranh', prompt: 'Trong trang trí hình vuông hoặc hình tròn cơ bản, nguyên tắc nào giúp họa tiết hài hòa nhất?', options: ['Đối xứng trục, cân bằng mảng chính - mảng phụ', 'Nhét kín toàn bộ hình to bằng nhau không chừa khoảng thở', 'Chỉ vẽ một góc cực nhỏ bỏ trống 90% tờ giấy', 'Dùng toàn bộ chữ viết thay cho hình mảng'], answerIndex: 0, explanation: 'Bố cục trang trí cần sự cân đối, nhịp điệu và nhấn rõ họa tiết trung tâm.' },
  { topic: 'Tỉ lệ cơ thể', prompt: 'Khi vẽ ký họa chân dung khuôn mặt người nhìn thẳng, vị trí đôi mắt nằm khoảng nào của chiều cao đầu?', options: ['Khoảng 1/2 (chính giữa chiều cao từ đỉnh đầu đến cằm)', 'Sát ngay sát mép tóc trên đỉnh trán', 'Nằm ở 1/5 sát dưới cằm', 'Trên hẳn đỉnh hộp sọ'], answerIndex: 0, explanation: 'Đôi mắt thường chia chiều cao đầu làm hai phần gần bằng nhau theo tỉ lệ chuẩn nhân trắc.' },
  { topic: 'Kiến trúc & Điêu khắc', prompt: 'Tượng "Em Thúy" là tác phẩm nổi tiếng bằng đồng/thạch cao của danh họa Việt Nam nào?', options: ['Trần Văn Cẩn', 'Lương Xuân Nhị', 'Bùi Trang Chước', 'Lưu Công Nhân'], answerIndex: 0, explanation: '"Em Thúy" là bức sơn dầu nổi tiếng của họa sĩ Trần Văn Cẩn sáng tác năm 1943 (Bảo vật Quốc gia).' },
  { topic: 'Mỹ thuật ứng dụng', prompt: 'Khi thiết kế áp-phích (poster) cổ động hoặc bìa sách, tiêu chí hàng đầu của chữ tiêu đề là:', options: ['Ngắn gọn, dễ đọc, nổi bật và ăn nhập màu sắc hình ảnh minh họa', 'Viết càng dài càng nhiều chữ siêu nhỏ càng tốt', 'Dùng màu chữ trùng hệt màu nền để ẩn đi', 'Đặt chồng nhiều phông chữ rối rắm lên nhau'], answerIndex: 0, explanation: 'Poster cần truyền tải thông điệp trực quan ngay từ ánh nhìn đầu tiên.' },
  { topic: 'Tranh dân gian VN', prompt: 'Dòng tranh dân gian Hàng Trống (Hà Nội) nổi tiếng thường treo dịp Tết và thờ cúng có kỹ thuật đặc trưng gì?', options: ['In nét đen bằng ván khắc gỗ rồi tô vờn màu phẩm bằng bút lông thủ công', 'Khắc trên đá hoa cương nặng hàng tấn', 'Sơn phun tĩnh điện công nghiệp', 'Vẽ bằng sơn dầu trên vải toan Ý'], answerIndex: 0, explanation: 'Khác tranh Đông Hồ in hết các mảng màu bằng nhiều ván, tranh Hàng Trống chú trọng tô vờn tay tinh xảo.' },
  { topic: 'Điêu khắc cổ VN', prompt: 'Chùa Một Cột (Diên Hựu tự) tại Hà Nội có tạo hình kiến trúc mô phỏng loài hoa biểu tượng nào?', options: ['Hoa Sen vươn lên trên mặt hồ nước vuông', 'Hoa Hồng leo tường', 'Cây Thông Noel', 'Hoa Hướng Dương'], answerIndex: 0, explanation: 'Kiến trúc độc đáo thời Lý (1049) đặt ngôi chùa gỗ trên một trụ đá giữa hồ tựa đóa sen thanh khiết.' },
  { topic: 'Chất liệu màu', prompt: 'Màu nước (Watercolor) phát huy vẻ đẹp đặc trưng trong trẻo, nhẹ nhàng nhờ đặc tính nào?', options: ['Pha loãng với nước tạo độ loang tự nhiên và lớp chồng màu trong suốt', 'Phủ dày cộm không thấm nước như đất sét nung', 'Chỉ vẽ được trên tấm kim loại nung đỏ', 'Khô cứng không bao giờ hòa tan lại bằng nước'], answerIndex: 0, explanation: 'Màu nước tận dụng nền giấy trắng phản chiếu qua các lớp màu mỏng trong trẻo.' },
  { topic: 'Trang trí ứng dụng', prompt: 'Nhịp điệu (Rhythm) trong trang trí đường diềm thường được tạo ra bằng cách nào?', options: ['Lặp đi lặp lại hoặc xen kẽ các họa tiết cân đối theo trục ngang/dọc', 'Vẽ một chấm đen nhỏ ngẫu nhiên ở mép giấy', 'Tẩy sạch toàn bộ trang vẽ', 'Phủ kín một mảng xám đồng nhất'], answerIndex: 0, explanation: 'Sự lặp lại có quy luật về hình và đậm nhạt tạo nhịp điệu uyển chuyển cho họa tiết đường diềm.' },
  { topic: 'Hội họa thế giới', prompt: 'Danh họa Tây Ban Nha Pablo Picasso nổi tiếng thế giới với vai trò đồng sáng lập trường phái nào?', options: ['Trường phái Lập thể (Cubism)', 'Tranh thủy mặc Trung Hoa', 'Nghệ thuật khắc gỗ Nhật Bản Ukiyo-e', 'Kiến trúc Gothic cổ điển'], answerIndex: 0, explanation: 'Trường phái Lập thể phân tách hình khối tự nhiên thành các diện phẳng hình học đa góc nhìn.' },
  { topic: 'Nghệ thuật chữ', prompt: 'Khi tạo dáng kiểu chữ nét đều (Sans-serif) trên khẩu hiệu lớp học, đặc điểm nổi bật là:', options: ['Độ dày các nét chữ trên toàn bộ ký tự bằng nhau, hiện đại và dễ nhìn từ xa', 'Nét đứng cực dày còn nét ngang mảnh như sợi chỉ', 'Tất cả chữ đều viết nghiêng 70 độ dính chùm', 'Không có khoảng cách giữa các từ'], answerIndex: 0, explanation: 'Kiểu chữ nét đều cân đối rõ ràng rất được ưa chuộng trên giao diện số và bảng hiệu.' },
  { topic: 'Tỉ lệ & Sáng tạo', prompt: 'Để tranh tĩnh vật (lọ hoa và quả) có chiều sâu khối 3D sống động, người vẽ cần chú trọng yếu tố nào?', options: ['Phân biệt mảng sáng chính, trung gian, tối và bóng đổ theo một hướng ánh sáng thống nhất', 'Tô toàn bộ mọi vật một màu phẳng duy nhất không viền không bóng', 'Vẽ bóng đổ lung tung về bốn phía cùng lúc', 'Chỉ vẽ đường viền đứt đoạn mờ nhạt'], answerIndex: 0, explanation: 'Tương quan sáng tối (đậm nhạt) là chìa khóa tạo cảm giác khối thực cho tranh tĩnh vật.' },
  { topic: 'Mĩ thuật giao diện', prompt: 'Trong thiết kế giao diện web (UI), việc chọn màu chủ đạo dịu mắt và độ tương phản chữ/nền rõ ràng giúp:', options: ['Người dùng dễ đọc thông tin lâu dài mà không bị mỏi mắt', 'Làm trình duyệt tốn thêm 10 lần RAM', 'Che giấu toàn bộ nút bấm quan trọng', 'Làm văn bản biến mất khi cuộn trang'], answerIndex: 0, explanation: 'Độ tương phản đạt chuẩn và bảng màu hài hòa giúp trải nghiệm đọc dễ chịu hơn hẳn.' }
];

const MUSIC_QUESTION_BANK = [
  { topic: 'Nhạc lý cơ bản', prompt: '7 bậc âm cơ bản trong âm nhạc Việt Nam và quốc tế đọc đúng thứ tự từ thấp đến cao là:', options: ['Đô - Rê - Mi - Pha - Son - La - Si', 'Đô - Mi - Rê - Son - Pha - La - Si', 'La - Si - Đô - Rê - Pha - Mi - Son', 'Si - La - Son - Pha - Mi - Rê - Đô'], answerIndex: 0, explanation: 'Tương ứng với hệ chữ cái Latinh là C - D - E - F - G - A - B.' },
  { topic: 'Trường độ nốt nhạc', prompt: 'Trong nhịp 4/4 (hoặc 2/4 với phách là nốt đen), một hình NỐT TRẮNG có giá trị bằng bao nhiêu phách?', options: ['2 phách (bằng 2 nốt đen)', '1 phách', '4 phách', '1/2 phách'], answerIndex: 0, explanation: 'Tròn = 4 phách; Trắng = 2 phách; Đen = 1 phách; Móc đơn = 1/2 phách.' },
  { topic: 'Trường độ nốt nhạc', prompt: 'Trong ô nhịp 2/4, tổng giá trị trường độ trong mỗi ô nhịp phải bằng:', options: ['2 phách (mỗi phách bằng một nốt đen)', '4 phách (mỗi phách bằng nốt trắng)', '3 phách (mỗi phách bằng nốt móc đơn)', '6 phách (mỗi phách bằng nốt tròn)'], answerIndex: 0, explanation: 'Số chỉ nhịp 2/4: tử số 2 chỉ 2 phách trong 1 ô nhịp, mẫu số 4 chỉ mỗi phách có trường độ 1 nốt đen.' },
  { topic: 'Dấu hóa', prompt: 'Ký hiệu dấu Thăng (#) đặt trước nốt nhạc có tác dụng gì?', options: ['Nâng cao độ nốt nhạc đó lên 1/2 cung', 'Hạ cao độ nốt nhạc đó xuống 1/2 cung', 'Gấp đôi tốc độ bài hát', 'Hủy bỏ dấu lặng của ô nhịp trước'], answerIndex: 0, explanation: 'Dấu Thăng (#) nâng 1/2 cung; dấu Giáng (b) hạ 1/2 cung; dấu Bình trả về cao độ tự nhiên.' },
  { topic: 'Quốc ca Việt Nam', prompt: 'Bài "Tiến quân ca" (Quốc ca nước Cộng hòa Xã hội Chủ nghĩa Việt Nam) do nhạc sĩ nào sáng tác?', options: ['Văn Cao', 'Phạm Tuyên', 'Đỗ Nhuận', 'Hoàng Vân'], answerIndex: 0, explanation: 'Nhạc sĩ Văn Cao sáng tác "Tiến quân ca" cuối năm 1944, trở thành Quốc ca thiêng liêng của dân tộc.' },
  { topic: 'Bài hát học đường', prompt: 'Ca khúc bất hủ về thầy cô giáo "Bụi phấn" ("Khi thầy viết bảng...") là sáng tác của hai nhạc sĩ nào?', options: ['Vũ Hoàng (nhạc) và Lê Văn Lộc (thơ/lời)', 'Trịnh Công Sơn và Nguyễn Ánh 9', 'Phan Huỳnh Điểu và Xuân Quỳnh', 'Lưu Hữu Phước và Huy Cận'], answerIndex: 0, explanation: 'Bài "Bụi phấn" ra đời năm 1982, được chọn trong top ca khúc thiếu nhi và học đường hay nhất.' },
  { topic: 'Âm nhạc cách mạng', prompt: 'Nhạc sĩ nào là tác giả bài hát hân hoan "Như có Bác trong ngày đại thắng" sáng tác đêm 28/4/1975?', options: ['Phạm Tuyên', 'Huy Du', 'Nguyễn Đức Toàn', 'Hoàng Hiệp'], answerIndex: 0, explanation: 'Phạm Tuyên viết ca khúc chỉ trong vài giờ đêm 28/4/1975 và được phát sóng chiều 30/4/1975.' },
  { topic: 'Nhạc cụ dân tộc', prompt: 'Cây đàn truyền thống Việt Nam chỉ có MỘT dây nhưng tạo nên âm thanh da diết độc đáo là:', options: ['Đàn bầu (Độc huyền cầm)', 'Đàn tranh (16 dây)', 'Đàn tì bà (4 dây)', 'Đàn nguyệt (2 dây)'], answerIndex: 0, explanation: 'Đàn bầu sử dụng kỹ thuật nhấn cần rung kết hợp âm bồi để thể hiện đủ các cung bậc.' },
  { topic: 'Di sản UNESCO', prompt: 'Loại hình dân ca nào của vùng quê Bắc Bộ (Bắc Ninh - Bắc Giang) nổi tiếng với lối hát giao duyên liền anh, liền chị?', options: ['Dân ca Quan họ Bắc Ninh', 'Nhã nhạc cung đình Huế', 'Đờn ca tài tử Nam Bộ', 'Bài chòi Trung Bộ'], answerIndex: 0, explanation: 'Quan họ Bắc Ninh được UNESCO vinh danh là Di sản văn hóa phi vật thể đại diện nhân loại (2009).' },
  { topic: 'Âm nhạc Tây Nguyên', prompt: 'Nhạc cụ làm từ các ống tre nứa gõ bằng dùi đặc trưng của đồng bào các dân tộc Tây Nguyên tên là gì?', options: ['Đàn T\'rưng', 'Khèn Mông', 'Đàn Tính Tày', 'Sáo Mèo'], answerIndex: 0, explanation: 'Đàn T\'rưng mô phỏng tiếng suối reo thác đổ của núi rừng đại ngàn Tây Nguyên.' },
  { topic: 'Ký hiệu âm nhạc', prompt: 'Trong bản nhạc, hai chữ viết tắt cường độ `p` (Piano) và `f` (Forte) lần lượt yêu cầu hát/chơi thế nào?', options: ['Hát nhẹ / êm dịu (`p`) và Hát mạnh / vang (`f`)', 'Hát cực nhanh (`p`) và Hát cực chậm (`f`)', 'Ngừng hát hoàn toàn (`p`) và Hát nhỏ dần (`f`)', 'Lặp lại từ đầu (`p`) và Kết thúc (`f`)'], answerIndex: 0, explanation: 'Ký hiệu cường độ dùng tiếng Ý: Piano (p = nhỏ/nhẹ), Forte (f = mạnh).' },
  { topic: 'Giọng hát & Hợp xướng', prompt: 'Trong thanh nhạc kinh điển, giọng nữ cao và giọng nam cao lần lượt được gọi là:', options: ['Soprano (Nữ cao) và Tenor (Nam cao)', 'Alto (Nữ cao) và Bass (Nam cao)', 'Tenor (Nữ cao) và Soprano (Nam cao)', 'Bass (Nữ cao) và Baritone (Nam cao)'], answerIndex: 0, explanation: 'Thứ tự cao đến trầm: Nữ có Soprano → Mezzo-Soprano → Alto; Nam có Tenor → Baritone → Bass.' },
  { topic: 'Âm nhạc cổ điển', prompt: 'Bản "Giao hưởng số 9" (Khúc ca Niềm vui - Ode to Joy) là kiệt tác bất hủ của thiên tài âm nhạc nào?', options: ['Ludwig van Beethoven', 'Wolfgang Amadeus Mozart', 'Johann Sebastian Bach', 'Frédéric Chopin'], answerIndex: 0, explanation: 'Beethoven sáng tác Giao hưởng số 9 khi đã mất gần như hoàn toàn thính giác.' },
  { topic: 'Nhịp điệu', prompt: 'Nhịp 3/4 thường tạo cảm giác uyển chuyển, bồng bềnh đặc trưng của điệu nhảy cổ điển nào?', options: ['Điệu Valse (Waltz — nhịp 1 mạnh, 2-3 nhẹ)', 'Điệu hành khúc quân đội 2/4', 'Nhịp chèo sân đình tự do', 'Nhịp trống chầu 4/4 dồn dập'], answerIndex: 0, explanation: 'Nhịp 3/4 có phách 1 mạnh, phách 2 và 3 nhẹ tạo vòng xoay nhịp nhàng của điệu Valse.' },
  { topic: 'Ký hiệu bản nhạc', prompt: 'Dấu nối (Slur/Tie nối hai nốt cùng cao độ) trong bản nhạc có công dụng gì?', options: ['Cộng dồn trường độ của hai nốt lại với nhau khi ngân vang', 'Bắt buộc đánh ngắt rời thật mạnh từng nốt', 'Tăng cao độ nốt thứ hai lên 1 quãng tám', 'Đảo ngược thứ tự hai ô nhịp'], answerIndex: 0, explanation: 'Dấu nối giúp ngân liền hơi xuyên suốt giá trị cả hai nốt (thậm chí nối qua vạch nhịp).' },
  { topic: 'Khoá nhạc', prompt: 'Khóa nhạc phổ biến nhất đặt ở dòng kẻ thứ 2 từ dưới lên, dùng để đọc cao độ phổ thông (khóa G) là:', options: ['Khóa Sol', 'Khóa Pha', 'Khóa Đô trung', 'Khóa Si'], answerIndex: 0, explanation: 'Khóa Sol xác định nốt nằm trên dòng kẻ thứ 2 chính là nốt Sol.' },
  { topic: 'Khuông nhạc', prompt: 'Một khuông nhạc tiêu chuẩn dùng để ghi chép cao độ các nốt nhạc gồm mấy dòng kẻ và mấy khe?', options: ['5 dòng kẻ song song và 4 khe (đếm từ dưới lên trên)', '4 dòng kẻ và 5 khe', '6 dòng kẻ và 5 khe', '3 dòng kẻ và 2 khe'], answerIndex: 0, explanation: 'Khuông nhạc có 5 dòng 4 khe song song cách đều nhau, tính thứ tự từ dòng/khe dưới lên trên.' },
  { topic: 'Nhạc cụ gõ VN', prompt: 'Di sản "Không gian văn hóa Cồng chiêng Tây Nguyên" được UNESCO công nhận thuộc loại nhạc cụ nào?', options: ['Nhạc cụ bộ gõ bằng hợp kim đồng (tự thân vang)', 'Nhạc cụ bộ dây gảy', 'Nhạc cụ bộ hơi thổi sáo trúc', 'Nhạc cụ điện tử hiện đại'], answerIndex: 0, explanation: 'Cồng chiêng gắn bó mật thiết với đời sống lễ hội của đồng bào các dân tộc Tây Nguyên.' },
  { topic: 'Âm nhạc thế giới', prompt: 'Thiên tài âm nhạc Áo Wolfgang Amadeus Mozart nổi tiếng ở thời kỳ nào của lịch sử âm nhạc châu Âu?', options: ['Thời kỳ Cổ điển (Classical - thế kỷ XVIII)', 'Thời kỳ Nhạc Jazz hiện đại thế kỷ XXI', 'Thời kỳ Tiền sử đồ đá', 'Kỷ nguyên Rock điện tử thập niên 1990'], answerIndex: 0, explanation: 'Mozart cùng Haydn và Beethoven là ba đại diện tiêu biểu nhất của trường phái Cổ điển Viên.' },
  { topic: 'Trường độ nốt nhạc', prompt: 'Giá trị của MỘT dấu chấm dôi đặt ngay bên phải một nốt nhạc (như nốt Trắng chấm dôi) có tác dụng gì?', options: ['Tăng thêm một nửa (1/2) trường độ của chính nốt đứng trước nó', 'Giảm một nửa trường độ của nốt nhạc', 'Ngắt âm thanh dừng hẳn không hát', 'Tăng cao độ lên 1 cung'], answerIndex: 0, explanation: 'Ví dụ: Nốt Trắng (2 phách) + dấu chấm dôi (+1 phách) = 3 phách (đủ 1 ô nhịp 3/4).' },
  { topic: 'Dân ca Việt Nam', prompt: 'Câu hát "Người ở đừng về" ngọt ngào sâu lắng thuộc làn điệu dân ca nào nổi tiếng vùng Kinh Bắc?', options: ['Quan họ Bắc Ninh', 'Hò ví dặm Nghệ Tĩnh', 'Lý ngựa ô Nam Bộ', 'Hát Xoan Phú Thọ'], answerIndex: 0, explanation: 'Nhiều làn điệu Quan họ đối đáp tinh tế thể hiện tình cảm quý trọng bạn tri âm.' },
  { topic: 'Ký hiệu bản nhạc', prompt: 'Hai vạch đứng kèm hai dấu chấm đặt cuối một đoạn nhạc gọi là dấu gì?', options: ['Dấu nhắc lại (quay lại hát/đàn từ đầu đoạn)', 'Dấu kết thúc hoàn toàn tức thì', 'Dấu tăng tốc độ gấp 3 lần', 'Dấu hóa bất thường'], answerIndex: 0, explanation: 'Dấu nhắc lại báo hiệu người biểu diễn quay về dấu mở nhắc lại tương ứng (hoặc đầu bài).' },
  { topic: 'Nhạc cụ giao hưởng', prompt: 'Trong dàn nhạc giao hưởng chuẩn, cây đàn nào nhỏ nhất và có âm vực cao thánh thót thuộc bộ Dây kéo vĩ?', options: ['Đàn Violin (Vĩ cầm)', 'Đàn Contrabass (Đại vĩ cầm)', 'Kèn Trombone (bộ Đồng)', 'Trống Timpani (bộ Gõ)'], answerIndex: 0, explanation: 'Bộ Dây kéo vĩ từ cao xuống trầm gồm: Violin → Viola → Cello → Contrabass.' },
  { topic: 'Tư thế hát', prompt: 'Để hát rõ lời, đúng cao độ và giữ hơi khỏe trong giờ Âm nhạc tập thể, học sinh cần chú ý:', options: ['Ngồi/đứng thẳng lưng, lấy hơi sâu bằng bụng và lắng nghe hòa giọng chung', 'Gào thật to át hết giọng bạn bên cạnh', 'Cúi gằm cổ xuống bàn để lấy hơi', 'Nín thở hoàn toàn suốt cả bài hát'], answerIndex: 0, explanation: 'Tư thế thẳng, lấy hơi hoành cách mô và lắng nghe tiết tấu giúp bài hát truyền cảm và hài hòa.' }
];

const MINIGAME_BANKS = {
  physics: PHYSICS_QUESTION_BANK,
  chemistry: CHEMISTRY_QUESTION_BANK,
  biology: BIOLOGY_QUESTION_BANK,
  english: ENGLISH_QUESTION_BANK,
  literature: LITERATURE_QUESTION_BANK,
  history: HISTORY_QUESTION_BANK,
  geography: GEOGRAPHY_QUESTION_BANK,
  informatics: INFORMATICS_QUESTION_BANK,
  civics: CIVICS_QUESTION_BANK,
  technology: TECHNOLOGY_QUESTION_BANK,
  art: ART_QUESTION_BANK,
  music: MUSIC_QUESTION_BANK
};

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
  math: { id: 'math', name: 'Giải Toán Thần Tốc', subject: 'Toán học', group: 'tn', iconName: 'math', questionCount: 8, timeLimitSec: 120 },
  physics: { id: 'physics', name: 'Đấu Trường Vật Lí', subject: 'Vật lí', group: 'tn', iconName: 'physics', questionCount: 8, timeLimitSec: 120 },
  chemistry: { id: 'chemistry', name: 'Phòng Thí Nghiệm Hóa', subject: 'Hóa học', group: 'tn', iconName: 'chemistry', questionCount: 8, timeLimitSec: 120 },
  biology: { id: 'biology', name: 'Khám Phá Sinh Học', subject: 'Sinh học', group: 'tn', iconName: 'biology', questionCount: 8, timeLimitSec: 120 },
  english: { id: 'english', name: 'Đấu Trường Tiếng Anh', subject: 'Tiếng Anh', group: 'tn', iconName: 'english', questionCount: 8, timeLimitSec: 120 },
  literature: { id: 'literature', name: 'Chinh Phục Ngữ Văn', subject: 'Ngữ văn', group: 'xh', iconName: 'literature', questionCount: 8, timeLimitSec: 120 },
  history: { id: 'history', name: 'Dòng Chảy Lịch Sử', subject: 'Lịch sử', group: 'xh', iconName: 'history', questionCount: 8, timeLimitSec: 120 },
  geography: { id: 'geography', name: 'Khám Phá Địa Lý', subject: 'Địa lý', group: 'xh', iconName: 'geography', questionCount: 8, timeLimitSec: 120 },
  civics: { id: 'civics', name: 'Công Dân Gương Mẫu', subject: 'GDCD', group: 'xh', iconName: 'civics', questionCount: 8, timeLimitSec: 120 },
  informatics: { id: 'informatics', name: 'Đấu Trường Tin Học', subject: 'Tin học', group: 'tech', iconName: 'informatics', questionCount: 8, timeLimitSec: 120 },
  technology: { id: 'technology', name: 'Sáng Tạo Công Nghệ', subject: 'Công nghệ', group: 'tech', iconName: 'technology', questionCount: 8, timeLimitSec: 120 },
  art: { id: 'art', name: 'Sắc Màu Mĩ Thuật', subject: 'Mĩ thuật (Vẽ)', group: 'art', iconName: 'art', questionCount: 8, timeLimitSec: 120 },
  music: { id: 'music', name: 'Giai Điệu Âm Nhạc', subject: 'Âm nhạc', group: 'art', iconName: 'music', questionCount: 8, timeLimitSec: 120 }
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
      .sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'vi', { numeric: true, sensitivity: 'base' }));

    const weekInfo = getLongMxWeekInfo(now);
    const weekendStatus = getDailyMinigameStatus(now);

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

// ===== API MINIGAME TRONG TUẦN — RANDOM MỖI NGÀY (13 MÔN HỌC ĐẦY ĐỦ) =====
router.get('/minigames/status', async (req, res) => {
  try {
    const db = getDB();
    const status = getDailyMinigameStatus();
    const myUid = req.session?.user?.uid || '';
    const openSet = new Set(status.todayGameIds);

    const boardSnap = await db.ref(`entertainmentMinigames/${status.weekKey}`).once('value');
    const boardRaw = boardSnap.val() || {};

    const games = Object.values(VALID_GAMES)
      .map(g => {
        const gameEntries = Object.values(boardRaw[g.id] || {})
          .filter(Boolean)
          .sort((a, b) => (b.bestScore - a.bestScore) || (a.bestTimeSec - b.bestTimeSec) || String(a.name || '').localeCompare(String(b.name || ''), 'vi', { sensitivity: 'base' }));

        const myRecord = myUid && boardRaw[g.id]?.[myUid] ? boardRaw[g.id][myUid] : null;
        return {
          ...g,
          isOpenToday: openSet.has(g.id),
          leaderboard: gameEntries.slice(0, 5),
          totalPlayers: gameEntries.length,
          myBestScore: myRecord?.bestScore ?? null,
          myPlays: myRecord?.plays ?? 0
        };
      })
      .sort((a, b) => String(a.subject || '').localeCompare(String(b.subject || ''), 'vi', { sensitivity: 'base' }));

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

  const status = getDailyMinigameStatus();
  if (!status.todayGameIds.includes(gameId)) {
    return res.status(403).json({
      success: false,
      code: 'NOT_TODAY_RANDOM',
      status,
      message: `Hôm nay (${status.vietnamDayName}) môn ${gameMeta.subject} tạm nghỉ — hãy chọn 6 môn đang mở hôm nay nhé!`
    });
  }

  const questions = gameId === 'math'
    ? buildMathQuestions(gameMeta.questionCount)
    : buildCuratedGameRound(MINIGAME_BANKS[gameId] || [], gameMeta.questionCount);

  const now = Date.now();
  const roundToken = sealRoundPayload({
    gameId,
    uid: req.session.user.uid,
    dailyKey: status.dailyKey,
    weekKey: status.weekKey,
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

  const status = getDailyMinigameStatus();
  const startedDayStatus = getDailyMinigameStatus(Number(payload.startedAt || Date.now()));
  const allowedToday = status.todayGameIds.includes(gameId) || startedDayStatus.todayGameIds.includes(gameId);
  if (!allowedToday) {
    return res.status(403).json({
      success: false,
      code: 'NOT_TODAY_RANDOM',
      message: 'Môn minigame này hôm nay chưa mở!'
    });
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
    const boardWeekKey = payload.weekKey || status.weekKey;
    const [uSnap, prevSnap] = await Promise.all([
      db.ref(`users/${uid}`).once('value'),
      db.ref(`entertainmentMinigames/${boardWeekKey}/${gameId}/${uid}`).once('value')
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

    await db.ref(`entertainmentMinigames/${boardWeekKey}/${gameId}/${uid}`).set({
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

// ===== API NGHE NHẠC HỌC ĐƯỜNG (PLAYLIST CHUNG LỚP TỪ LINK YOUTUBE / AUDIO) =====
const VALID_MUSIC_CATEGORIES = new Set(['Lo-Fi / Học bài', 'Nhạc trẻ / Chill', 'Nhạc không lời', 'Khác']);

const parseMusicUrl = parseMusicSourceUrl;

router.get('/music', async (req, res) => {
  try {
    const db = getDB();
    const [musicSnap, likesSnap] = await Promise.all([
      db.ref('entertainmentMusic').limitToLast(100).once('value'),
      db.ref('entertainmentMusicLikes').once('value')
    ]);
    const rawTracks = Object.values(musicSnap.val() || {}).filter(t => t && t.kind !== 'synth');
    const likesRaw = likesSnap.val() || {};
    const myUid = req.session?.user?.uid || '';

    const tracks = rawTracks
      .sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'vi', { numeric: true, sensitivity: 'base' }))
      .map(t => {
        const lMap = likesRaw[t.id] || {};
        return {
          ...t,
          builtin: false,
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

// ===== API YOUTUBE GIẢI TRÍ (XEM NHANH & CHIA SẺ VIDEO TRONG MỤC GIẢI TRÍ) =====
const VALID_YT_ENT_CATEGORIES = new Set([
  'Hài hước / Vlog',
  'Âm nhạc / MV',
  'Khoa học / Khám phá',
  'Game / Esport',
  'Học tập & Kỹ năng',
  'Thể thao / Giải trí'
]);

function parseYouTubeEntUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) {
    return {
      youtubeId: s,
      youtubeUrl: `https://www.youtube.com/watch?v=${s}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${s}/hqdefault.jpg`
    };
  }
  const u = new URL(s);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error('Link YouTube phải bắt đầu bằng https://');
  }
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
  let videoId = '';
  if (host === 'youtu.be') {
    videoId = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') {
      videoId = u.searchParams.get('v') || '';
    } else if (
      u.pathname.startsWith('/embed/') ||
      u.pathname.startsWith('/shorts/') ||
      u.pathname.startsWith('/live/')
    ) {
      videoId = u.pathname.split('/')[2] || '';
    }
  }
  if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    throw new Error('Link hoặc ID YouTube không hợp lệ! (VD: https://www.youtube.com/watch?v=... hoặc https://youtu.be/...)');
  }
  return {
    youtubeId: videoId,
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  };
}

const YT_SEARCH_CACHE = new Map();
const YT_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;

function readYtText(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (typeof obj.content === 'string') return obj.content;
  if (Array.isArray(obj.runs)) return obj.runs.map(r => (r && r.text) || '').join('');
  return '';
}

function extractYtVideosFromInitialData(root, limit = 18) {
  const out = [];
  const seen = new Set();
  if (!root || typeof root !== 'object') return out;
  const stack = [root];

  while (stack.length && out.length < limit) {
    const cur = stack.pop();
    if (!cur || typeof cur !== 'object') continue;

    if (Array.isArray(cur)) {
      for (let i = cur.length - 1; i >= 0; i--) {
        if (cur[i] && typeof cur[i] === 'object') stack.push(cur[i]);
      }
      continue;
    }

    const vr = cur.videoRenderer || cur.compactVideoRenderer || cur.gridVideoRenderer;
    if (vr && typeof vr.videoId === 'string' && /^[a-zA-Z0-9_-]{6,20}$/.test(vr.videoId)) {
      const id = vr.videoId;
      if (!seen.has(id)) {
        const title = readYtText(vr.title).trim();
        if (title) {
          seen.add(id);
          out.push({
            id: `ytsearch_${id}`,
            youtubeId: id,
            title,
            channelOrAuthor: readYtText(vr.ownerText || vr.shortBylineText || vr.longBylineText).trim() || 'YouTube',
            durationText: readYtText(vr.lengthText).trim(),
            viewCountText: readYtText(vr.shortViewCountText || vr.viewCountText).trim(),
            publishedText: readYtText(vr.publishedTimeText).trim(),
            thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
            source: 'youtube-search'
          });
          if (out.length >= limit) break;
        }
      }
    }

    const lk = cur.lockupViewModel;
    if (lk && typeof lk.contentId === 'string' && /^[a-zA-Z0-9_-]{6,20}$/.test(lk.contentId) &&
        (!lk.contentType || String(lk.contentType).includes('VIDEO'))) {
      const id = lk.contentId;
      if (!seen.has(id)) {
        const metaVm = lk.metadata?.lockupMetadataViewModel;
        const title = readYtText(metaVm?.title).trim();
        if (title) {
          seen.add(id);
          const rows = metaVm?.metadata?.contentMetadataViewModel?.metadataRows || [];
          const rowTexts = rows.map(r => (r?.metadataParts || []).map(p => readYtText(p?.text)).filter(Boolean).join(' • ')).filter(Boolean);
          out.push({
            id: `ytsearch_${id}`,
            youtubeId: id,
            title,
            channelOrAuthor: rowTexts[0] || 'YouTube',
            durationText: '',
            viewCountText: rowTexts[1] || '',
            publishedText: '',
            thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
            source: 'youtube-search'
          });
          if (out.length >= limit) break;
        }
      }
    }

    const keys = Object.keys(cur);
    for (let i = keys.length - 1; i >= 0; i--) {
      const val = cur[keys[i]];
      if (val && typeof val === 'object') stack.push(val);
    }
  }
  return out;
}

function extractYtInitialDataFromHtml(html) {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = html.indexOf('{', idx + marker.length);
    if (start === -1) continue;
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else {
        if (ch === '"') inStr = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            return JSON.parse(html.slice(start, i + 1));
          }
        }
      }
    }
  }
  return null;
}

async function fetchYouTubeSearchResults(rawQuery, limit = 18) {
  const q = String(rawQuery || '').trim().slice(0, 100) || 'nhạc lofi chill học bài việt nam';
  const cacheKey = q.toLowerCase();
  const cached = YT_SEARCH_CACHE.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < YT_SEARCH_CACHE_TTL_MS) {
    return { videos: cached.videos, source: 'youtube-cache' };
  }

  let videos = [];
  const fetchFn = typeof fetch === 'function' ? fetch : null;
  if (fetchFn) {
    const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    if (apiKey) {
      try {
        const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&safeSearch=strict&maxResults=${limit}&q=${encodeURIComponent(q)}&key=${encodeURIComponent(apiKey)}`;
        const r = await fetchFn(apiUrl, { signal: AbortSignal.timeout(7000) });
        if (r.ok) {
          const d = await r.json();
          videos = (d.items || []).filter(it => it?.id?.videoId).map(it => ({
            id: `ytsearch_${it.id.videoId}`,
            youtubeId: it.id.videoId,
            title: it.snippet?.title || 'YouTube Video',
            channelOrAuthor: it.snippet?.channelTitle || 'YouTube',
            durationText: '',
            viewCountText: '',
            publishedText: '',
            thumbnailUrl: it.snippet?.thumbnails?.high?.url || `https://i.ytimg.com/vi/${it.id.videoId}/hqdefault.jpg`,
            youtubeUrl: `https://www.youtube.com/watch?v=${it.id.videoId}`,
            source: 'youtube-api'
          }));
        }
      } catch {}
    }

    if (!videos.length) {
      try {
        const r = await fetchFn('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8'
          },
          body: JSON.stringify({
            context: { client: { clientName: 'WEB', clientVersion: '2.20241120.01.00', hl: 'vi', gl: 'VN' } },
            query: q,
            params: 'EgIQAQ=='
          }),
          signal: AbortSignal.timeout(7500)
        });
        if (r.ok) {
          const json = await r.json();
          videos = extractYtVideosFromInitialData(json, limit);
        }
      } catch {}
    }

    if (!videos.length) {
      try {
        const pageUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=vi&gl=VN&sp=EgIQAQ%253D%253D`;
        const r = await fetchFn(pageUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
            Cookie: 'SOCS=CAI'
          },
          signal: AbortSignal.timeout(7500)
        });
        if (r.ok) {
          const html = await r.text();
          const data = extractYtInitialDataFromHtml(html);
          if (data) videos = extractYtVideosFromInitialData(data, limit);
        }
      } catch {}
    }
  }

  if (videos.length > 0) {
    if (YT_SEARCH_CACHE.size >= 40) {
      const oldestKey = YT_SEARCH_CACHE.keys().next().value;
      if (oldestKey !== undefined) YT_SEARCH_CACHE.delete(oldestKey);
    }
    YT_SEARCH_CACHE.set(cacheKey, { ts: Date.now(), videos });
    return { videos, source: 'youtube-live' };
  }

  return { videos: [], source: 'unavailable' };
}

router.get('/youtube/search', jokeLimiter, async (req, res) => {
  const q = (req.query?.q || '').toString().trim().slice(0, 100) || 'nhạc chill học đường việt nam';
  try {
    const live = await fetchYouTubeSearchResults(q, 18);
    if (live.videos.length > 0) {
      return res.json({ success: true, query: q, source: live.source, videos: live.videos });
    }

    // Dự phòng tìm trong các video YouTube đã lưu trên hệ thống nếu mạng ngoài tạm chặn
    const db = getDB();
    const qLower = q.toLowerCase();
    const [entSnap, lecSnap, musSnap] = await Promise.all([
      db.ref('entertainmentYoutube').limitToLast(60).once('value'),
      db.ref('lectureVideos').limitToLast(60).once('value'),
      db.ref('entertainmentMusic').limitToLast(60).once('value')
    ]);
    const pool = [
      ...Object.values(entSnap.val() || {}),
      ...Object.values(lecSnap.val() || {}),
      ...Object.values(musSnap.val() || {})
    ].filter(x => x && x.youtubeId);

    const seenIds = new Set();
    const matched = [];
    for (const item of pool) {
      if (seenIds.has(item.youtubeId)) continue;
      const hay = `${item.title || ''} ${item.category || ''} ${item.channelOrAuthor || ''} ${item.artist || ''} ${item.subject || ''}`.toLowerCase();
      if (!req.query?.q || hay.includes(qLower)) {
        seenIds.add(item.youtubeId);
        matched.push({
          id: item.id || `ytlocal_${item.youtubeId}`,
          youtubeId: item.youtubeId,
          title: item.title || 'Video YouTube',
          channelOrAuthor: item.channelOrAuthor || item.artist || item.teacherOrChannel || 'RMClass',
          durationText: '',
          viewCountText: 'Từ kho lớp học',
          publishedText: '',
          thumbnailUrl: `https://i.ytimg.com/vi/${item.youtubeId}/hqdefault.jpg`,
          youtubeUrl: `https://www.youtube.com/watch?v=${item.youtubeId}`,
          source: 'local-fallback'
        });
      }
    }
    res.json({
      success: true,
      query: q,
      source: 'local-fallback',
      offlineFallback: true,
      videos: matched.slice(0, 18)
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/youtube', async (req, res) => {
  try {
    const db = getDB();
    const [vidSnap, likesSnap] = await Promise.all([
      db.ref('entertainmentYoutube').limitToLast(120).once('value'),
      db.ref('entertainmentYoutubeLikes').once('value')
    ]);
    const raw = Object.values(vidSnap.val() || {}).filter(Boolean);
    const likesRaw = likesSnap.val() || {};
    const myUid = req.session?.user?.uid || '';

    const videos = raw
      .sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'vi', { numeric: true, sensitivity: 'base' }))
      .map(v => {
        const lMap = likesRaw[v.id] || {};
        return {
          ...v,
          likeCount: Object.keys(lMap).length,
          hasLiked: Boolean(myUid && lMap[myUid])
        };
      });

    res.json({ success: true, videos });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/youtube', requireAuth, jokeLimiter, async (req, res) => {
  const title = (req.body?.title || '').toString().trim().slice(0, 140);
  const category = VALID_YT_ENT_CATEGORIES.has(req.body?.category) ? req.body.category : 'Hài hước / Vlog';
  const channelOrAuthor = (req.body?.channelOrAuthor || '').toString().trim().slice(0, 80);
  const note = (req.body?.note || '').toString().trim().slice(0, 400);
  const rawUrl = (req.body?.youtubeUrl || '').toString().trim();

  if (!title || !rawUrl) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập Tiêu đề và Link/ID YouTube!' });
  }

  let parsed;
  try {
    parsed = parseYouTubeEntUrl(rawUrl);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  try {
    const db = getDB();
    const uSnap = await db.ref(`users/${req.session.user.uid}`).once('value');
    const uData = uSnap.val() || {};
    const ref = db.ref('entertainmentYoutube').push();
    const item = {
      id: ref.key,
      title,
      category,
      channelOrAuthor: channelOrAuthor || 'YouTube Giải Trí',
      note,
      youtubeId: parsed.youtubeId,
      youtubeUrl: parsed.youtubeUrl,
      thumbnailUrl: parsed.thumbnailUrl,
      addedByUid: req.session.user.uid,
      addedByName: uData.nickname || uData.fullName || req.session.user.fullName || req.session.user.email,
      createdAt: Date.now()
    };
    await ref.set(item);
    res.json({ success: true, video: { ...item, likeCount: 0, hasLiked: false } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/youtube/:id/like', requireAuth, jokeLimiter, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const uid = req.session.user.uid;
    const ref = db.ref(`entertainmentYoutubeLikes/${req.params.id}/${uid}`);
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

router.delete('/youtube/:id', requireAuth, validateParams('id'), async (req, res) => {
  try {
    const db = getDB();
    const ref = db.ref(`entertainmentYoutube/${req.params.id}`);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy video YouTube này!' });
    }
    const item = snap.val();
    const isStaff = ['admin', 'modder', 'teacher'].includes(req.session.user.role);
    if (!isStaff && item.addedByUid !== req.session.user.uid) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa video này!' });
    }
    await ref.remove();
    await db.ref(`entertainmentYoutubeLikes/${req.params.id}`).remove();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
