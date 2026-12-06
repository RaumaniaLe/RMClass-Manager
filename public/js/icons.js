// icons.js — Hệ thống Icon SVG đa sắc đồng bộ cho toàn bộ chức năng RMClass Manager (Release 1.4.3)

const RM_SVG_PATHS = {
  home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  school: '<path d="M3 10l9-6 9 6v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 21v-6h5v6M12 4v3M7 13h2M15 13h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  grades: '<rect x="3" y="4" width="18" height="16" rx="2.5" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><path d="M8 16v-4m4 4V8m4 8v-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  conduct: '<path d="M12 3l2.6 5.3 5.9.8-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.8L12 3z" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  seating: '<rect x="3" y="4" width="7.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="4" width="7.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.7"/><rect x="3" y="13" width="7.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="13" width="7.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.7"/>',
  seat: '<path d="M6 12V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6M4 13h16v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3zm3 4v3m10-3v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  board: '<rect x="2.5" y="4" width="19" height="12" rx="2" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><path d="M7 9.5h10M7 12.5h6M8 19l2-3m6 3l-2-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  desk: '<rect x="4" y="6" width="16" height="4" rx="1.2" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8"/><path d="M6 10v9m12-9v9M6 14h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  chat: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7A2.5 2.5 0 0 1 17.5 15H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 12.5v-7z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 8.5h7M8.5 11.5h4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  forum: '<rect x="3" y="4" width="18" height="16" rx="2.5" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><path d="M7 9h10M7 13h6M7 16.5h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  jokes: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 9.8h.01M15.5 9.8h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M8 14c1.1 2 2.4 2.8 4 2.8s2.9-.8 4-2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  music: '<path d="M4 13a8 8 0 0 1 16 0v4.5a2 2 0 0 1-2 2h-1.5v-6H20M4 13v4.5a2 2 0 0 0 2 2h1.5v-6H4" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  games: '<rect x="2.5" y="7" width="19" height="10" rx="5" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8"/><path d="M8 10v4m-2-2h4m5.5-1h.01M17.5 13h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  math: '<path d="M7 4v16M17 4v16M4 8h6M14 16h6M14.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  science: '<path d="M9 3h6m-4 0v5.2L5.5 17.6A2 2 0 0 0 7.2 20.5h9.6a2 2 0 0 0 1.7-2.9L13 8.2V3" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M8 15h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  english: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 9h17M3.5 15h17" stroke="currentColor" stroke-width="1.5"/>',
  admin: '<circle cx="12" cy="12" r="3" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v2.3m0 14.4v2.3M4.9 4.9l1.6 1.6m11 11l1.6 1.6M2.5 12h2.3m14.4 0h2.3M4.9 19.1l1.6-1.6m11-11l1.6-1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  install: '<rect x="6" y="2.5" width="12" height="19" rx="2.5" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v7m0 0l-3-3m3 3l3-3M10 18h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  student: '<path d="M12 4L3 8.5 12 13l9-4.5L12 4z" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.5 10.5v5c0 1.8 2.5 3.2 5.5 3.2s5.5-1.4 5.5-3.2v-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  teacher: '<circle cx="12" cy="7.5" r="3.2" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8"/><path d="M5 19.5c.8-3.3 3.5-5 7-5s6.2 1.7 7 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  modder: '<path d="M12 3l7 3v5.5c0 4.6-3 8.1-7 9.5-4-1.4-7-4.9-7-9.5V6l7-3z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 12l1.8 1.8 3.5-3.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  crown: '<path d="M3.5 17.5h17L19 7.5l-4.2 3.8L12 5.5 9.2 11.3 5 7.5l-1.5 10z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  subjects: '<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5v-16z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 19A2.5 2.5 0 0 1 7 16.5h12.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  semester: '<rect x="3.5" y="4.5" width="17" height="16" rx="2.5" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8"/><path d="M8 2.5v3.5M16 2.5v3.5M3.5 9.5h17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8"/><path d="M7 6H4v2.5A2.5 2.5 0 0 0 6.5 11H7M17 6h3v2.5A2.5 2.5 0 0 1 17.5 11H17M12 14v5M8.5 19.5h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  report: '<path d="M12 3.5L2.5 19.5h19L12 3.5z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.5v4.5M12 16.8h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  key: '<circle cx="8" cy="14" r="4" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><path d="M11.2 11.2L19 3.5m-2.5 2.5l2.5 2.5m-4.5-.5l2 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  tag: '<path d="M11.5 3.5H5a1.5 1.5 0 0 0-1.5 1.5v6.5l8.3 8.3a1.8 1.8 0 0 0 2.5 0l5.5-5.5a1.8 1.8 0 0 0 0-2.5L11.5 3.5z" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.2" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  pin: '<path d="M15 4l5 5-3.5 3.5.5 4.5-4.5-4.5-4 4-.5-2-3.5 3.5 3.5-3.5-2-.5 4-4-4.5-4.5 4.5.5L15 4z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  about: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8"/><path d="M12 10.5v5.5M12 7.5h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  user: '<circle cx="12" cy="8" r="3.5" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><path d="M5 19.5c.8-3.4 3.4-5 7-5s6.2 1.6 7 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  users: '<circle cx="9" cy="8" r="3" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 19c.6-2.8 2.7-4.2 5.5-4.2s4.9 1.4 5.5 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16.5" cy="9.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16.5 14.8c2 .2 3.5 1.4 4 3.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  check: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 12.2l2.3 2.3 4.8-4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  cross: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8"/><path d="M9 9l6 6m0-6l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  warning: '<path d="M12 3.5L2.5 19.5h19L12 3.5z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.5v4.5M12 16.8h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  bell: '<path d="M6 10a6 6 0 1 1 12 0c0 4 1.8 5.5 2.5 6.5h-17C4.2 15.5 6 14 6 10z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l4 5V5L6 10H4a1 1 0 0 0-1 1zm7-4.5L19 4v16l-9-2.5" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  edit: '<path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12.5 6.5l5 5" stroke="currentColor" stroke-width="1.8"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-4.8M4 13a8 8 0 0 0 14 4.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M16.5 4.5l3.5 2-2.5 3M7.5 19.5L4 17.5l2.5-3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  download: '<path d="M12 4v10m0 0l-4-4m4 4l4-4M4 18.5h16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  book: '<path d="M2.5 5.5A2.5 2.5 0 0 1 5 3h5.5a2.5 2.5 0 0 1 1.5.5A2.5 2.5 0 0 1 13.5 3H19a2.5 2.5 0 0 1 2.5 2.5V18a2 2 0 0 1-2 2h-6a2.5 2.5 0 0 0-1.5.8 2.5 2.5 0 0 0-1.5-.8h-6a2 2 0 0 1-2-2V5.5z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 3.5v17" stroke="currentColor" stroke-width="1.6"/>',
  ruler: '<path d="M4 17l13-13 3 3-13 13-3-3z" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 11.5l1.5 1.5M12.5 8.5l1.5 1.5M6.5 14.5l1.5 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2.5-1.1 2.5-2.2 0-.6-.2-1.1-.5-1.5-.4-.5-.1-1.3.6-1.3h1.7A4.7 4.7 0 0 0 21 11.3C21 6.7 17 3 12 3z" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor"/><circle cx="10" cy="7.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="7.5" r="1.2" fill="currentColor"/><circle cx="16.5" cy="11.5" r="1.2" fill="currentColor"/>',
  play: '<polygon points="7,5 19,12 7,19" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  pause: '<rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8"/>',
  prev: '<polygon points="18,6 9,12 18,18" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 6v12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  next: '<polygon points="6,6 15,12 6,18" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 6v12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  repeat: '<path d="M4 11V8a3 3 0 0 1 3-3h12l-2.5-2.5M20 13v3a3 3 0 0 1-3 3H5l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  volume: '<polygon points="4,10 8,10 13,5.5 13,18.5 8,14 4,14" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  folder: '<path d="M3 6.5A2 2 0 0 1 5 4.5h4.2l2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11z" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  globe: '<circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 12h17" stroke="currentColor" stroke-width="1.6"/>',
  sliders: '<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="7" r="2.2" fill="#fff" stroke="currentColor" stroke-width="1.8"/><circle cx="15" cy="12" r="2.2" fill="#fff" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2.2" fill="#fff" stroke="currentColor" stroke-width="1.8"/>',
  sparkles: '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3zm6.5 11.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  star: '<path d="M12 3l2.6 5.3 5.9.8-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.8L12 3z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  bolt: '<polygon points="13,2.5 5,13.5 11,13.5 10,21.5 19,10 13,10" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  flag: '<path d="M5 21V4m0 1h12l-2 4 2 4H5" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>',
  bug: '<ellipse cx="12" cy="13.5" rx="4.5" ry="5.5" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 8a2.5 2.5 0 0 1 5 0M4 11h3.5M16.5 11H20M4.5 16l3-1M19.5 16l-3-1M12 8v11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  lightbulb: '<path d="M9 17.5h6M10 20.5h4M8.5 14.5C7 13.3 6 11.5 6 9.5a6 6 0 1 1 12 0c0 2-1 3.8-2.5 5-.6.5-1 1.2-1 2h-5c0-.8-.4-1.5-1-2z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  rocket: '<path d="M12 3c3.5 2 5.5 6 5.5 10.5l-3 3h-5l-3-3C6.5 9 8.5 5 12 3z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="10" r="1.5" fill="currentColor"/><path d="M6.5 13.5L4 16.5l2.5 1M17.5 13.5L20 16.5l-2.5 1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><path d="M3 9.5h18M3 14.5h18M9.5 4v16M15.5 4v16" stroke="currentColor" stroke-width="1.6"/>',
  file: '<path d="M6 3h8l4 4v14H6V3z" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v4h4M9 12h6M9 16h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  medal: '<circle cx="12" cy="14" r="5" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 3.5l2.5 5.5M15.5 3.5L13 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.8" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1.8"/><path d="M2 18.5h20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.2 2.2-2.2-2.2 2.2-2.2z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5" fill="currentColor" opacity="0.12" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 15.5L20 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  heart: '<path d="M12 20s-7.5-4.7-7.5-10.2A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 7.5 3C19.5 15.3 12 20 12 20z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  mapPin: '<path d="M12 21s-6-5.7-6-10.5a6 6 0 1 1 12 0C18 15.3 12 21 12 21z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10.5" r="2" fill="currentColor"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  code: '<path d="M8 7l-4.5 5L8 17M16 7l4.5 5-4.5 5M13.5 5l-3 14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  wifi: '<path d="M4.5 9.5a11 11 0 0 1 15 0M7.5 13a6.5 6.5 0 0 1 9 0M10.5 16.5a2 2 0 0 1 3 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="19.2" r="1" fill="currentColor"/>'
};

function rmIcon(name, size = 18, extraClass = '') {
  const inner = RM_SVG_PATHS[name] || RM_SVG_PATHS.about;
  return `<svg class="rm-svg-ico ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

function rmIconBadge(name, tone = 'blue', size = 22) {
  return `<span class="rm-ico-badge tone-${tone}">${rmIcon(name, size)}</span>`;
}

function rmRoleIconName(role) {
  if (role === 'admin') return 'crown';
  if (role === 'modder') return 'modder';
  if (role === 'teacher') return 'teacher';
  return 'student';
}

function rmRoleIcon(role, size = 13) {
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
    const size = parseInt(spec[2] || el.getAttribute('data-size') || '22', 10);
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
