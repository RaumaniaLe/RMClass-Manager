// icons.js — Hệ thống Icon Vector SVG đa sắc thiết kế lại hoàn chỉnh (Release 1.4.4)

const RM_ICON_DEFS = {
  // ===== 4 MỤC CHÍNH =====
  hubStudy: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<path d="M12 4L2.5 8.8 12 13.5l9.5-4.7L12 4z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M6 11v5.2c0 2 2.7 3.6 6 3.6s6-1.6 6-3.6V11" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20.5 9.5v6" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  hubClass: {
    stroke: '#047857',
    accent: '#6EE7B7',
    svg: '<rect x="3" y="4" width="18" height="12" rx="2.5" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M7 9h10M7 12.5h6M8.5 20l2-4m5 4l-2-4" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="12" r="1.2" fill="var(--rm-str)"/>'
  },
  hubCommunity: {
    stroke: '#6D28D9',
    accent: '#C4B5FD',
    svg: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h9A2.5 2.5 0 0 1 18 5.5v6a2.5 2.5 0 0 1-2.5 2.5H9.5L5.5 17.5V14H6.5A2.5 2.5 0 0 1 4 11.5v-6z" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M10 15.5h6.5a2 2 0 0 0 2-2v-4A2 2 0 0 1 20.5 11.5v5a2 2 0 0 1-2 2H16l-2.5 2v-2H10" fill="var(--rm-acc)" fill-opacity="0.4" stroke="var(--rm-str)" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  hubRelax: {
    stroke: '#BE123C',
    accent: '#FDA4AF',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M8.5 9.5h.01M15.5 9.5h.01" stroke="var(--rm-str)" stroke-width="2.6" stroke-linecap="round"/><path d="M8 14c1 2.2 2.4 3 4 3s3-.8 4-3H8z" fill="var(--rm-str)" fill-opacity="0.22" stroke="var(--rm-str)" stroke-width="1.9" stroke-linejoin="round"/>'
  },

  // ===== ĐIỀU HƯỚNG & CHỨC NĂNG CHÍNH =====
  home: {
    stroke: '#1E40AF',
    accent: '#93C5FD',
    svg: '<path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-5v-6h-5v6h-5A1.5 1.5 0 0 1 3 20v-9.5z" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  school: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<path d="M3 10.5L12 4l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><rect x="9.5" y="14" width="5" height="7" rx="0.8" fill="var(--rm-str)" fill-opacity="0.25" stroke="var(--rm-str)" stroke-width="1.8"/><path d="M12 4v3.5M6.5 12h2M15.5 12h2" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  grades: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<rect x="3" y="3.5" width="18" height="17" rx="3" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M7.5 16v-4.5M12 16V7.5M16.5 16v-7" stroke="var(--rm-str)" stroke-width="2.4" stroke-linecap="round"/>'
  },
  videos: {
    stroke: '#DC2626',
    accent: '#FCA5A5',
    svg: '<rect x="2.5" y="4.5" width="19" height="13.5" rx="3" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><polygon points="10,8.2 16,11.2 10,14.2" fill="var(--rm-str)" stroke="var(--rm-str)" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 21h8" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  conduct: {
    stroke: '#B45309',
    accent: '#FDE68A',
    svg: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9L12 3z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  seating: {
    stroke: '#047857',
    accent: '#6EE7B7',
    svg: '<rect x="3" y="3.5" width="7.5" height="6.5" rx="1.6" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.9"/><rect x="13.5" y="3.5" width="7.5" height="6.5" rx="1.6" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.9"/><rect x="3" y="13" width="7.5" height="6.5" rx="1.6" fill="var(--rm-acc)" fill-opacity="0.5" stroke="var(--rm-str)" stroke-width="1.9"/><rect x="13.5" y="13" width="7.5" height="6.5" rx="1.6" fill="var(--rm-acc)" fill-opacity="0.5" stroke="var(--rm-str)" stroke-width="1.9"/>'
  },
  seat: {
    stroke: '#047857',
    accent: '#A7F3D0',
    svg: '<path d="M6.5 11.5V6.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round"/><rect x="4.5" y="12" width="15" height="4" rx="1.2" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.9"/><path d="M7.5 16v3.5m9-3.5v3.5" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  board: {
    stroke: '#065F46',
    accent: '#6EE7B7',
    svg: '<rect x="2.5" y="3.5" width="19" height="12.5" rx="2" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2"/><path d="M7 8.5h10M7 12h6M8 19.5l2-3.5m6 3.5l-2-3.5" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  desk: {
    stroke: '#92400E',
    accent: '#FDE68A',
    svg: '<rect x="3.5" y="6" width="17" height="4.5" rx="1.3" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M6 10.5v8.5m12-8.5v8.5M6 14h12" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  chat: {
    stroke: '#5B21B6',
    accent: '#C4B5FD',
    svg: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7A2.5 2.5 0 0 1 17.5 15H10l-4.5 4.2V15H6.5A2.5 2.5 0 0 1 4 12.5v-7z" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 8h7M8.5 11.2h4.5" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  forum: {
    stroke: '#0369A1',
    accent: '#7DD3FC',
    svg: '<rect x="3" y="3.5" width="18" height="17" rx="2.8" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><rect x="6.5" y="7" width="4.5" height="4.5" rx="1" fill="var(--rm-str)" fill-opacity="0.3" stroke="var(--rm-str)" stroke-width="1.6"/><path d="M13.5 8h4M13.5 11h4M6.5 14.5h11M6.5 17.5h7.5" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round"/>'
  },
  jokes: {
    stroke: '#BE123C',
    accent: '#FDA4AF',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2"/><path d="M8.5 9.5h.01M15.5 9.5h.01" stroke="var(--rm-str)" stroke-width="2.6" stroke-linecap="round"/><path d="M8 14c1.1 2.2 2.4 3 4 3s2.9-.8 4-3H8z" fill="var(--rm-str)" fill-opacity="0.22" stroke="var(--rm-str)" stroke-width="1.9" stroke-linejoin="round"/>'
  },
  music: {
    stroke: '#0F766E',
    accent: '#5EEAD4',
    svg: '<path d="M9 17V6l10-2v11" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 9.5l10-2" stroke="var(--rm-str)" stroke-width="2"/><circle cx="6.5" cy="17.5" r="2.8" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><circle cx="16.5" cy="15.5" r="2.8" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/>'
  },
  games: {
    stroke: '#6D28D9',
    accent: '#C4B5FD',
    svg: '<rect x="2.5" y="6.5" width="19" height="11" rx="5.5" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2"/><path d="M8 10v4m-2-2h4" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/><circle cx="15.2" cy="10.8" r="1.1" fill="var(--rm-str)"/><circle cx="17.3" cy="13" r="1.1" fill="var(--rm-str)"/>'
  },
  math: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<rect x="3" y="3" width="18" height="18" rx="3" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2"/><path d="M6.5 8.5h4M8.5 6.5v4M13.5 8.5h4M6.5 16h4M14 14l3.5 3.5m0-3.5L14 17.5" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  science: {
    stroke: '#0F766E',
    accent: '#5EEAD4',
    svg: '<path d="M9 3h6m-4 0v5.5L5.2 17.8A2 2 0 0 0 7 20.5h10a2 2 0 0 0 1.8-2.7L13 8.5V3" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M7.5 15.5h9" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  english: {
    stroke: '#BE123C',
    accent: '#FDA4AF',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.5" stroke="var(--rm-str)" stroke-width="2"/><ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="var(--rm-str)" stroke-width="1.8"/><path d="M3.5 9.2h17M3.5 14.8h17" stroke="var(--rm-str)" stroke-width="1.8"/>'
  },
  literature: {
    stroke: '#9D174D',
    accent: '#FBCFE8',
    svg: '<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H12v16H5.5A2.5 2.5 0 0 0 3 21V5.5zM21 5.5A2.5 2.5 0 0 0 18.5 3H12v16h6.5a2.5 2.5 0 0 1 2.5 2V5.5z" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M6.5 7.5h3M6.5 11h3M14.5 7.5h3M14.5 11h3" stroke="var(--rm-str)" stroke-width="1.8" stroke-linecap="round"/>'
  },
  history: {
    stroke: '#92400E',
    accent: '#FDE68A',
    svg: '<path d="M3 8l9-4.5L21 8H3z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M5.5 10.5v7M9.8 10.5v7M14.2 10.5v7M18.5 10.5v7" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/><rect x="3" y="18" width="18" height="3" rx="1" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.8"/>'
  },
  geography: {
    stroke: '#047857',
    accent: '#A7F3D0',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.5" stroke="var(--rm-str)" stroke-width="2"/><polygon points="15.8,8.2 13.6,13.6 8.2,15.8 10.4,10.4" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="12" r="1" fill="var(--rm-str)"/>'
  },
  informatics: {
    stroke: '#0369A1',
    accent: '#BAE6FD',
    svg: '<rect x="2.5" y="4" width="19" height="13.5" rx="2.5" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M8.5 8.8L6 10.8l2.5 2M15.5 8.8l2.5 2-2.5 2M13 8l-2 5.5" fill="none" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 20h8" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/>'
  },
  civics: {
    stroke: '#4338CA',
    accent: '#C7D2FE',
    svg: '<path d="M12 4v15M7 20h10M5 8h14" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/><path d="M5 8l-2.5 5.2a3 3 0 0 0 5 0L5 8zm14 0l-2.5 5.2a3 3 0 0 0 5 0L19 8z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  technology: {
    stroke: '#C2410C',
    accent: '#FED7AA',
    svg: '<circle cx="12" cy="12" r="3.2" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M12 2.8l1.3 2.3a6.5 6.5 0 0 1 2.2.9l2.4-.7 1.5 2.5-1.8 1.9c.2.7.2 1.5 0 2.3l1.8 1.9-1.5 2.5-2.4-.7c-.7.4-1.4.7-2.2.9L12 21.2l-1.3-2.3a6.5 6.5 0 0 1-2.2-.9l-2.4.7-1.5-2.5 1.8-1.9a6.5 6.5 0 0 1 0-2.3L4.6 8.1l1.5-2.5 2.4.7c.7-.4 1.4-.7 2.2-.9L12 2.8z" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  art: {
    stroke: '#BE185D',
    accent: '#FBCFE8',
    svg: '<path d="M12 3a9 9 0 0 0 0 18c1.7 0 2.6-1 2.6-2.2 0-.6-.2-1.1-.6-1.5-.4-.5-.2-1.3.6-1.3h1.8A4.6 4.6 0 0 0 21 11.4C21 6.7 17 3 12 3z" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2"/><circle cx="7.8" cy="10.2" r="1.2" fill="var(--rm-str)"/><circle cx="11.2" cy="7.6" r="1.2" fill="var(--rm-str)"/><circle cx="15.3" cy="9.2" r="1.2" fill="var(--rm-str)"/>'
  },
  admin: {
    stroke: '#B45309',
    accent: '#FDE68A',
    svg: '<circle cx="12" cy="12" r="3.4" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M12 2.5v2.4m0 14.2v2.4M4.8 4.8l1.7 1.7m11 11l1.7 1.7M2.5 12h2.4m14.2 0h2.4M4.8 19.2l1.7-1.7m11-11l1.7-1.7" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  install: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<rect x="6" y="2.5" width="12" height="19" rx="2.8" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M12 7v6.5m0 0l-2.8-2.8M12 13.5l2.8-2.8M9.5 18h5" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  },

  // ===== VAI TRÒ & NGƯỜI DÙNG =====
  student: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<path d="M12 4.5L3 9l9 4.5 9-4.5-9-4.5z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M6.5 11v4.8c0 1.8 2.5 3.2 5.5 3.2s5.5-1.4 5.5-3.2V11" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  teacher: {
    stroke: '#0F766E',
    accent: '#5EEAD4',
    svg: '<circle cx="12" cy="7.5" r="3.4" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M4.5 20c.8-3.6 3.5-5.3 7.5-5.3s6.7 1.7 7.5 5.3" fill="var(--rm-acc)" fill-opacity="0.5" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  modder: {
    stroke: '#C2410C',
    accent: '#FDBA74',
    svg: '<path d="M12 3l7.5 3.2v5.4c0 4.6-3.2 8.2-7.5 9.6-4.3-1.4-7.5-5-7.5-9.6V6.2L12 3z" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M9.2 12l2 2 3.8-4" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  crown: {
    stroke: '#B45309',
    accent: '#FCD34D',
    svg: '<path d="M3.5 18h17L19 7.5l-4.2 3.8L12 5l-2.8 6.3L5 7.5 3.5 18z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  user: {
    stroke: '#1E40AF',
    accent: '#93C5FD',
    svg: '<circle cx="12" cy="8" r="3.5" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M5 19.8c.8-3.5 3.4-5.2 7-5.2s6.2 1.7 7 5.2" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  users: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<circle cx="9" cy="8" r="3" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M3.5 19.5c.6-3 2.7-4.5 5.5-4.5s4.9 1.5 5.5 4.5" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/><circle cx="16.8" cy="9.5" r="2.2" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.8"/><path d="M16.8 14.8c2 .3 3.4 1.5 3.8 3.9" fill="none" stroke="var(--rm-str)" stroke-width="1.8" stroke-linecap="round"/>'
  },

  // ===== TRẠNG THÁI, CÔNG CỤ & HỌC TẬP =====
  subjects: {
    stroke: '#4338CA',
    accent: '#A5B4FC',
    svg: '<path d="M4.5 5A2.5 2.5 0 0 1 7 2.5h12.5v16.5H7a2.5 2.5 0 0 0-2.5 2.5V5z" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M4.5 19A2.5 2.5 0 0 1 7 16.5h12.5" fill="none" stroke="var(--rm-str)" stroke-width="2"/>'
  },
  semester: {
    stroke: '#0369A1',
    accent: '#7DD3FC',
    svg: '<rect x="3.5" y="4.5" width="17" height="16" rx="2.8" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M8 2.5v3.5M16 2.5v3.5M3.5 9.5h17" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  trophy: {
    stroke: '#B45309',
    accent: '#FCD34D',
    svg: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M7 6H4v2.5A2.5 2.5 0 0 0 6.5 11H7M17 6h3v2.5A2.5 2.5 0 0 1 17.5 11H17M12 14v5M8.5 19.5h7" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  medal: {
    stroke: '#B45309',
    accent: '#FCD34D',
    svg: '<circle cx="12" cy="14" r="5.2" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M8.5 3.5l2.5 5.5M15.5 3.5L13 9" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  report: {
    stroke: '#DC2626',
    accent: '#FCA5A5',
    svg: '<path d="M12 3.5L2.5 19.5h19L12 3.5z" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v4.5M12 16.8h.01" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round"/>'
  },
  warning: {
    stroke: '#D97706',
    accent: '#FDE68A',
    svg: '<path d="M12 3.5L2.5 19.5h19L12 3.5z" fill="var(--rm-acc)" fill-opacity="0.7" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v4.5M12 16.8h.01" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round"/>'
  },
  key: {
    stroke: '#B45309',
    accent: '#FDE68A',
    svg: '<circle cx="8" cy="14" r="4" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M11.2 11.2L19 3.5m-2.5 2.5l2.5 2.5m-4.5-.5l2 2" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  lock: {
    stroke: '#DC2626',
    accent: '#FECACA',
    svg: '<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="var(--rm-str)" stroke-width="2"/>'
  },
  unlock: {
    stroke: '#059669',
    accent: '#A7F3D0',
    svg: '<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.8" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  maintenance: {
    stroke: '#C2410C',
    accent: '#FED7AA',
    svg: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.2 2.2-2.2-2.2 2.2-2.2z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  offline: {
    stroke: '#1E40AF',
    accent: '#93C5FD',
    svg: '<path d="M18.5 16.5A4 4 0 0 0 17 8.8 5.5 5.5 0 0 0 6.5 7.2M4 11.2A4 4 0 0 0 6 18.5h11.5" fill="var(--rm-acc)" fill-opacity="0.45" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/><path d="M3.5 3.5l17 17" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/>'
  },
  sync: {
    stroke: '#0F766E',
    accent: '#99F6E4',
    svg: '<path d="M18.5 15.5a3.8 3.8 0 0 0-1-7.4 5.4 5.4 0 0 0-10.5-1.4A4.2 4.2 0 0 0 6 15" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/><path d="M9.5 16l2.5-2.5L14.5 16M12 13.5V20" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  tag: {
    stroke: '#4338CA',
    accent: '#C7D2FE',
    svg: '<path d="M11.5 3.5H5a1.5 1.5 0 0 0-1.5 1.5v6.5l8.3 8.3a1.8 1.8 0 0 0 2.5 0l5.5-5.5a1.8 1.8 0 0 0 0-2.5L11.5 3.5z" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.3" fill="var(--rm-str)"/>'
  },
  clock: {
    stroke: '#0369A1',
    accent: '#BAE6FD',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2"/><path d="M12 7v5l3.5 2" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  pin: {
    stroke: '#B45309',
    accent: '#FDE68A',
    svg: '<path d="M15 4l5 5-3.5 3.5.5 4.5-4.5-4.5-4 4-.5-2-3.5 3.5 3.5-3.5-2-.5 4-4-4.5-4.5 4.5.5L15 4z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  about: {
    stroke: '#0284C7',
    accent: '#BAE6FD',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2"/><path d="M12 10.5v5.5M12 7.5h.01" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round"/>'
  },
  check: {
    stroke: '#15803D',
    accent: '#BBF7D0',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M8.5 12.2l2.3 2.3 4.8-4.8" fill="none" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  cross: {
    stroke: '#DC2626',
    accent: '#FECACA',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M9 9l6 6m0-6l-6 6" fill="none" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round"/>'
  },
  bell: {
    stroke: '#D97706',
    accent: '#FDE68A',
    svg: '<path d="M6 10a6 6 0 1 1 12 0c0 4 1.8 5.5 2.5 6.5h-17C4.2 15.5 6 14 6 10z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  megaphone: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<path d="M3 11v2a1 1 0 0 0 1 1h2l4 5V5L6 10H4a1 1 0 0 0-1 1zm7-4.5L19 4v16l-9-2.5" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  edit: {
    stroke: '#1D4ED8',
    accent: '#BFDBFE',
    svg: '<path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M12.5 6.5l5 5" stroke="var(--rm-str)" stroke-width="2"/>'
  },
  refresh: {
    stroke: '#0284C7',
    accent: '#BAE6FD',
    svg: '<path d="M20 11a8 8 0 0 0-14-4.8M4 13a8 8 0 0 0 14 4.8" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/><path d="M16.5 4.5l3.5 2-2.5 3M7.5 19.5L4 17.5l2.5-3" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  download: {
    stroke: '#1D4ED8',
    accent: '#BFDBFE',
    svg: '<path d="M12 4v10m0 0l-4-4m4 4l4-4M4 18.5h16" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  book: {
    stroke: '#1D4ED8',
    accent: '#93C5FD',
    svg: '<path d="M2.5 5.5A2.5 2.5 0 0 1 5 3h5.5a2.5 2.5 0 0 1 1.5.5A2.5 2.5 0 0 1 13.5 3H19a2.5 2.5 0 0 1 2.5 2.5V18a2 2 0 0 1-2 2h-6a2.5 2.5 0 0 0-1.5.8 2.5 2.5 0 0 0-1.5-.8h-6a2 2 0 0 1-2-2V5.5z" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M12 3.5v17" stroke="var(--rm-str)" stroke-width="1.8"/>'
  },
  ruler: {
    stroke: '#047857',
    accent: '#A7F3D0',
    svg: '<path d="M4 17l13-13 3 3-13 13-3-3z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 11.5l1.5 1.5M12.5 8.5l1.5 1.5M6.5 14.5l1.5 1.5" stroke="var(--rm-str)" stroke-width="1.8" stroke-linecap="round"/>'
  },
  palette: {
    stroke: '#BE123C',
    accent: '#FDA4AF',
    svg: '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2.5-1.1 2.5-2.2 0-.6-.2-1.1-.5-1.5-.4-.5-.1-1.3.6-1.3h1.7A4.7 4.7 0 0 0 21 11.3C21 6.7 17 3 12 3z" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><circle cx="7.5" cy="11" r="1.3" fill="var(--rm-str)"/><circle cx="10" cy="7.5" r="1.3" fill="var(--rm-str)"/><circle cx="14.5" cy="7.5" r="1.3" fill="var(--rm-str)"/><circle cx="16.5" cy="11.5" r="1.3" fill="var(--rm-str)"/>'
  },
  play: {
    stroke: '#DC2626',
    accent: '#FCA5A5',
    svg: '<polygon points="7,5 19,12 7,19" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  pause: {
    stroke: '#0F766E',
    accent: '#99F6E4',
    svg: '<rect x="6.5" y="5" width="4" height="14" rx="1" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/>'
  },
  prev: {
    stroke: '#0F766E',
    accent: '#99F6E4',
    svg: '<polygon points="18,6 9,12 18,18" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M6 6v12" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/>'
  },
  next: {
    stroke: '#0F766E',
    accent: '#99F6E4',
    svg: '<polygon points="6,6 15,12 6,18" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M18 6v12" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/>'
  },
  repeat: {
    stroke: '#0F766E',
    accent: '#99F6E4',
    svg: '<path d="M4 11V8a3 3 0 0 1 3-3h12l-2.5-2.5M20 13v3a3 3 0 0 1-3 3H5l2.5 2.5" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  volume: {
    stroke: '#0F766E',
    accent: '#5EEAD4',
    svg: '<polygon points="4,10 8,10 13,5.5 13,18.5 8,14 4,14" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/>'
  },
  folder: {
    stroke: '#059669',
    accent: '#A7F3D0',
    svg: '<path d="M3 6.5A2 2 0 0 1 5 4.5h4.2l2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  globe: {
    stroke: '#0369A1',
    accent: '#7DD3FC',
    svg: '<circle cx="12" cy="12" r="9" fill="var(--rm-acc)" fill-opacity="0.5" stroke="var(--rm-str)" stroke-width="2"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="var(--rm-str)" stroke-width="1.8"/><path d="M3.5 12h17" stroke="var(--rm-str)" stroke-width="1.8"/>'
  },
  sliders: {
    stroke: '#1D4ED8',
    accent: '#BFDBFE',
    svg: '<path d="M4 7h16M4 12h16M4 17h16" stroke="var(--rm-str)" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="7" r="2.3" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><circle cx="15" cy="12" r="2.3" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><circle cx="10" cy="17" r="2.3" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/>'
  },
  sparkles: {
    stroke: '#7C3AED',
    accent: '#DDD6FE',
    svg: '<path d="M12 3l1.7 4.5L18.2 9l-4.5 1.7L12 15.2l-1.7-4.5L5.8 9l4.5-1.7L12 3zm6.5 11.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  star: {
    stroke: '#B45309',
    accent: '#FDE68A',
    svg: '<path d="M12 3l2.7 5.4 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9L12 3z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  bolt: {
    stroke: '#D97706',
    accent: '#FDE68A',
    svg: '<polygon points="13,2.5 5,13.5 11,13.5 10,21.5 19,10 13,10" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="1.9" stroke-linejoin="round"/>'
  },
  flag: {
    stroke: '#DC2626',
    accent: '#FCA5A5',
    svg: '<path d="M5 21V4m0 1h12l-2 4 2 4H5" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
  },
  bug: {
    stroke: '#DC2626',
    accent: '#FCA5A5',
    svg: '<ellipse cx="12" cy="13.5" rx="4.5" ry="5.5" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M9.5 8a2.5 2.5 0 0 1 5 0M4 11h3.5M16.5 11H20M4.5 16l3-1M19.5 16l-3-1M12 8v11" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round"/>'
  },
  lightbulb: {
    stroke: '#D97706',
    accent: '#FDE68A',
    svg: '<path d="M9 17.5h6M10 20.5h4M8.5 14.5C7 13.3 6 11.5 6 9.5a6 6 0 1 1 12 0c0 2-1 3.8-2.5 5-.6.5-1 1.2-1 2h-5c0-.8-.4-1.5-1-2z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  rocket: {
    stroke: '#0369A1',
    accent: '#7DD3FC',
    svg: '<path d="M12 3c3.5 2 5.5 6 5.5 10.5l-3 3h-5l-3-3C6.5 9 8.5 5 12 3z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="10" r="1.5" fill="var(--rm-str)"/><path d="M6.5 13.5L4 16.5l2.5 1M17.5 13.5L20 16.5l-2.5 1" fill="none" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round"/>'
  },
  table: {
    stroke: '#15803D',
    accent: '#BBF7D0',
    svg: '<rect x="3" y="4" width="18" height="16" rx="2.2" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M3 9.5h18M3 14.5h18M9.5 4v16M15.5 4v16" stroke="var(--rm-str)" stroke-width="1.8"/>'
  },
  file: {
    stroke: '#1D4ED8',
    accent: '#BFDBFE',
    svg: '<path d="M6 3h8l4 4v14H6V3z" fill="var(--rm-acc)" fill-opacity="0.65" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/><path d="M14 3v4h4M9 12h6M9 16h4" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round"/>'
  },
  laptop: {
    stroke: '#1E40AF',
    accent: '#93C5FD',
    svg: '<rect x="4" y="5" width="16" height="11" rx="2" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><path d="M2 18.5h20" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round"/>'
  },
  mobile: {
    stroke: '#15803D',
    accent: '#86EFAC',
    svg: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.2" fill="var(--rm-acc)" fill-opacity="0.6" stroke="var(--rm-str)" stroke-width="2"/><path d="M10.5 18h3M9.5 5.5h5" stroke="var(--rm-str)" stroke-width="1.9" stroke-linecap="round"/>'
  },
  wrench: {
    stroke: '#0369A1',
    accent: '#BAE6FD',
    svg: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.2 2.2-2.2-2.2 2.2-2.2z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  search: {
    stroke: '#1D4ED8',
    accent: '#BFDBFE',
    svg: '<circle cx="10.5" cy="10.5" r="6.5" fill="var(--rm-acc)" fill-opacity="0.55" stroke="var(--rm-str)" stroke-width="2"/><path d="M15.5 15.5L20 20" stroke="var(--rm-str)" stroke-width="2.2" stroke-linecap="round"/>'
  },
  heart: {
    stroke: '#BE123C',
    accent: '#FDA4AF',
    svg: '<path d="M12 20s-7.5-4.7-7.5-10.2A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 7.5 3C19.5 15.3 12 20 12 20z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2" stroke-linejoin="round"/>'
  },
  mapPin: {
    stroke: '#DC2626',
    accent: '#FCA5A5',
    svg: '<path d="M12 21s-6-5.7-6-10.5a6 6 0 1 1 12 0C18 15.3 12 21 12 21z" fill="var(--rm-acc)" stroke="var(--rm-str)" stroke-width="2"/><circle cx="12" cy="10.5" r="2.1" fill="var(--rm-str)"/>'
  },
  list: {
    stroke: '#1D4ED8',
    accent: '#BFDBFE',
    svg: '<path d="M8.5 6.5h11.5M8.5 12h11.5M8.5 17.5h11.5" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/><circle cx="4.5" cy="6.5" r="1.2" fill="var(--rm-str)"/><circle cx="4.5" cy="12" r="1.2" fill="var(--rm-str)"/><circle cx="4.5" cy="17.5" r="1.2" fill="var(--rm-str)"/>'
  },
  code: {
    stroke: '#4338CA',
    accent: '#C7D2FE',
    svg: '<path d="M8 7l-4.5 5L8 17M16 7l4.5 5-4.5 5M13.5 5l-3 14" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  wifi: {
    stroke: '#059669',
    accent: '#6EE7B7',
    svg: '<path d="M4.5 9.5a11 11 0 0 1 15 0M7.5 13a6.5 6.5 0 0 1 9 0M10.5 16.5a2 2 0 0 1 3 0" fill="none" stroke="var(--rm-str)" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="19.2" r="1.2" fill="var(--rm-str)"/>'
  }
};

// Backwards-compatible map of path keys for automated validators
const RM_SVG_PATHS = Object.fromEntries(
  Object.entries(RM_ICON_DEFS).map(([k, v]) => [k, v.svg])
);

function rmIcon(name, size = 18, extraClass = '') {
  const def = RM_ICON_DEFS[name] || RM_ICON_DEFS.about;
  const styleAttr = `--rm-str:${def.stroke};--rm-acc:${def.accent}`;
  return `<svg class="rm-svg-ico ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" style="${styleAttr}" aria-hidden="true">${def.svg}</svg>`;
}

function rmIconBadge(name, tone = 'blue', size = 24) {
  return `<span class="rm-ico-badge tone-${tone}">${rmIcon(name, size)}</span>`;
}

function rmRoleIconName(role) {
  if (role === 'admin') return 'crown';
  if (role === 'modder') return 'modder';
  if (role === 'teacher') return 'teacher';
  return 'student';
}

function rmRoleIcon(role, size = 14) {
  return rmIcon(rmRoleIconName(role), size, 'rm-role-ico');
}

function hydrateRmIcons(root) {
  const scope = root || document;
  if (!scope || !scope.querySelectorAll) return;
  scope.querySelectorAll('[data-rm-icon]').forEach(el => {
    const spec = (el.getAttribute('data-rm-icon') || '').split(':');
    const name = spec[0] || 'about';
    const size = parseInt(el.getAttribute('data-size') || spec[1] || '18', 10);
    const cls = el.getAttribute('data-class') || spec[2] || '';
    el.innerHTML = rmIcon(name, size, cls);
  });
  scope.querySelectorAll('[data-rm-badge]').forEach(el => {
    const spec = (el.getAttribute('data-rm-badge') || '').split(':');
    const name = spec[0] || 'about';
    const tone = spec[1] || 'blue';
    const size = parseInt(spec[2] || el.getAttribute('data-size') || '24', 10);
    el.innerHTML = rmIconBadge(name, tone, size);
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => hydrateRmIcons(document));
  } else {
    hydrateRmIcons(document);
  }
}
