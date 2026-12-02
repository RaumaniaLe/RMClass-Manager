// utils/weekHelper.js — Tính chu kỳ tuần Thứ 6 -> Thứ 5 & xếp loại trật tự

function toLocalVNDate(ts = Date.now()) {
  // Chuyển sang giờ VN (UTC+7)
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

function formatDM(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}/${m}`;
}

/**
 * Tuần bắt đầu vào Thứ 6 (day=5) và kết thúc vào Thứ 5 (day=4).
 * Trả về { weekKey: 'YYYY-MM-DD', startLabel: 'DD/MM', endLabel: 'DD/MM', label: 'T6 DD/MM - T5 DD/MM' }
 */
function getWeekInfo(ts = Date.now()) {
  const d = toLocalVNDate(ts);
  const day = d.getDay(); // 0=CN..5=T6..6=T7
  const diffFromFriday = (day + 2) % 7;

  const start = new Date(d);
  start.setDate(d.getDate() - diffFromFriday);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  const weekKey = formatYMD(start);
  return {
    weekKey,
    startLabel: formatDM(start),
    endLabel: formatDM(end),
    label: `T6 ${formatDM(start)} → T5 ${formatDM(end)}`
  };
}

/**
 * Lấy danh sách N tuần gần nhất (mặc định 4 tuần để tính xếp loại tháng)
 */
function getRecentWeeks(count = 4, ts = Date.now()) {
  const weeks = [];
  const base = toLocalVNDate(ts);
  for (let i = 0; i < count; i++) {
    const t = new Date(base);
    t.setDate(base.getDate() - i * 7);
    weeks.push(getWeekInfo(t.getTime()));
  }
  return weeks;
}

/**
 * Xếp loại trật tự:
 * >= 90: Tốt | 70-89: Khá | 50-69: TB | 30-49: Yếu | < 30: Kém
 */
function getConductRank(score) {
  const s = Number(score);
  if (s >= 90) return { label: 'Tốt', color: '#2E7D32', badge: 'badge-success' };
  if (s >= 70) return { label: 'Khá', color: '#1565C0', badge: 'badge-primary' };
  if (s >= 50) return { label: 'TB', color: '#F57F17', badge: 'badge-warning' };
  if (s >= 30) return { label: 'Yếu', color: '#E65100', badge: 'badge-warning' };
  return { label: 'Kém', color: '#C62828', badge: 'badge-danger' };
}

module.exports = { getWeekInfo, getRecentWeeks, getConductRank };
