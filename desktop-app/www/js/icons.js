// icons.js — Hệ thống Icon Vector SVG Đa Sắc Rực Rỡ (V.1.5.1 Colorful Redesign)

const RM_ICON_DEFS = {
  // ===== 4 MỤC CHÍNH =====
  hubStudy: {
    stroke: '#1E3A8A',
    accent: '#3B82F6',
    svg: '<path d="M12 3.5L2 8.5 12 13.5l10-5-10-5z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 3.5l10 5-10 5V3.5z" fill="#60A5FA"/><path d="M6 11.2v5c0 2 2.7 3.8 6 3.8s6-1.8 6-3.8v-5" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/><path d="M20.2 9.5v6.2" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/><circle cx="20.2" cy="16.5" r="1.7" fill="#EF4444" stroke="#991B1B" stroke-width="1.2"/>'
  },
  hubClass: {
    stroke: '#065F46',
    accent: '#10B981',
    svg: '<rect x="2.5" y="3.5" width="19" height="13" rx="2.8" fill="#10B981" stroke="#92400E" stroke-width="2.2"/><rect x="4.5" y="5.5" width="15" height="9" rx="1.2" fill="#047857"/><path d="M7 8.8h10M7 12h6" stroke="#FEF08A" stroke-width="2" stroke-linecap="round"/><rect x="14.5" y="11" width="4" height="2" rx="0.6" fill="#FB7185"/><path d="M8.5 20.5l2.5-4m4.5 4l-2.5-4" stroke="#B45309" stroke-width="2.2" stroke-linecap="round"/>'
  },
  hubCommunity: {
    stroke: '#5B21B6',
    accent: '#8B5CF6',
    svg: '<path d="M3 5.5A2.8 2.8 0 0 1 5.8 2.7h8.4A2.8 2.8 0 0 1 17 5.5v5.6a2.8 2.8 0 0 1-2.8 2.8H8.6L4.6 17.2V13.9h1.2A2.8 2.8 0 0 1 3 11.1V5.5z" fill="#8B5CF6" stroke="#4C1D95" stroke-width="1.7" stroke-linejoin="round"/><path d="M10.5 13.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5A2.5 2.5 0 0 1 22 11v4.6a2.5 2.5 0 0 1-2.5 2.5h-1.8v2.8l-3.4-2.8h-3.8" fill="#06B6D4" stroke="#0E7490" stroke-width="1.6" stroke-linejoin="round"/><circle cx="7.5" cy="8.3" r="1.1" fill="#FDE047"/><circle cx="10.2" cy="8.3" r="1.1" fill="#FDE047"/><circle cx="12.9" cy="8.3" r="1.1" fill="#FDE047"/>'
  },
  hubRelax: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#FACC15" stroke="#D97706" stroke-width="1.8"/><circle cx="7.3" cy="13.2" r="1.6" fill="#FB7185" fill-opacity="0.75"/><circle cx="16.7" cy="13.2" r="1.6" fill="#FB7185" fill-opacity="0.75"/><path d="M7.8 9.2l1.6-1.2 1.4 1.2M13.2 9.2l1.4-1.2 1.6 1.2" fill="none" stroke="#78350F" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.6 13.5c1 2.8 2.6 4 4.4 4s3.4-1.2 4.4-4H7.6z" fill="#EF4444" stroke="#991B1B" stroke-width="1.5" stroke-linejoin="round"/>'
  },

  // ===== ĐIỀU HƯỚNG & CHỨC NĂNG CHÍNH =====
  home: {
    stroke: '#1E293B',
    accent: '#F97316',
    svg: '<path d="M4.5 11.2V19.5A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-8.3L12 5l-7.5 6.2z" fill="#FEF08A" stroke="#CA8A04" stroke-width="1.7" stroke-linejoin="round"/><path d="M2.2 11.5L12 3l9.8 8.5" fill="none" stroke="#EF4444" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="9.6" y="14" width="4.8" height="7" rx="1" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.5"/><circle cx="13" cy="17.5" r="0.7" fill="#FEF08A"/>'
  },
  school: {
    stroke: '#1E3A8A',
    accent: '#60A5FA',
    svg: '<path d="M3 10.8L12 4.2l9 6.6V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.2z" fill="#FDE68A" stroke="#B45309" stroke-width="1.7" stroke-linejoin="round"/><path d="M2.5 11L12 4l9.5 7" fill="none" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="9.5" y="14" width="5" height="7" rx="0.8" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.6"/><circle cx="12" cy="8.5" r="1.4" fill="#F59E0B"/><path d="M5.5 14h2M16.5 14h2" stroke="#0284C7" stroke-width="2" stroke-linecap="round"/>'
  },
  grades: {
    stroke: '#1E40AF',
    accent: '#3B82F6',
    svg: '<rect x="3" y="3.5" width="18" height="17" rx="3" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.9"/><rect x="6.2" y="11.5" width="3" height="6" rx="1" fill="#EF4444"/><rect x="10.5" y="7" width="3" height="10.5" rx="1" fill="#10B981"/><rect x="14.8" y="9" width="3" height="8.5" rx="1" fill="#F59E0B"/>'
  },
  videos: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<rect x="2.5" y="4.5" width="19" height="13.5" rx="3.2" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/><polygon points="9.8,8 16.2,11.2 9.8,14.5" fill="#FEF08A" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round"/><path d="M7.5 21h9" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round"/>'
  },
  conduct: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M12 2.8l2.8 5.6 6.2.9-4.5 4.3 1.1 6.2L12 16.9l-5.6 2.9 1.1-6.2L3 9.3l6.2-.9L12 2.8z" fill="#FACC15" stroke="#D97706" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="11.5" r="2.2" fill="#FFFBEB"/>'
  },
  seating: {
    stroke: '#047857',
    accent: '#34D399',
    svg: '<rect x="3" y="3.5" width="7.8" height="7" rx="1.8" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.6"/><rect x="13.2" y="3.5" width="7.8" height="7" rx="1.8" fill="#10B981" stroke="#065F46" stroke-width="1.6"/><rect x="3" y="13.2" width="7.8" height="7" rx="1.8" fill="#F59E0B" stroke="#B45309" stroke-width="1.6"/><rect x="13.2" y="13.2" width="7.8" height="7" rx="1.8" fill="#EC4899" stroke="#9D174D" stroke-width="1.6"/>'
  },
  seat: {
    stroke: '#065F46',
    accent: '#10B981',
    svg: '<path d="M6.5 11.5V6.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5" fill="#34D399" stroke="#065F46" stroke-width="1.8" stroke-linecap="round"/><rect x="4.5" y="11.8" width="15" height="4.2" rx="1.4" fill="#F59E0B" stroke="#92400E" stroke-width="1.7"/><path d="M7.5 16v3.5m9-3.5v3.5" stroke="#475569" stroke-width="2.1" stroke-linecap="round"/>'
  },
  board: {
    stroke: '#065F46',
    accent: '#10B981',
    svg: '<rect x="2.5" y="3.5" width="19" height="12.5" rx="2.2" fill="#059669" stroke="#D97706" stroke-width="2.1"/><path d="M7 8.5h10M7 12h6" stroke="#FEF08A" stroke-width="2" stroke-linecap="round"/><path d="M8 19.5l2-3.5m6 3.5l-2-3.5" stroke="#92400E" stroke-width="2.1" stroke-linecap="round"/>'
  },
  desk: {
    stroke: '#92400E',
    accent: '#F59E0B',
    svg: '<rect x="3.2" y="5.8" width="17.6" height="4.6" rx="1.4" fill="#F59E0B" stroke="#92400E" stroke-width="1.8"/><path d="M6 10.5v8.5m12-8.5v8.5M6 14h12" stroke="#3B82F6" stroke-width="2.1" stroke-linecap="round"/>'
  },
  chat: {
    stroke: '#5B21B6',
    accent: '#A855F7',
    svg: '<path d="M3.5 5.5A2.8 2.8 0 0 1 6.3 2.7h11.4a2.8 2.8 0 0 1 2.8 2.8v7.2a2.8 2.8 0 0 1-2.8 2.8h-7L5.6 19.5v-4h.7a2.8 2.8 0 0 1-2.8-2.8V5.5z" fill="#8B5CF6" stroke="#4C1D95" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 8h8M8 11.2h5.2" stroke="#FEF08A" stroke-width="2" stroke-linecap="round"/>'
  },
  forum: {
    stroke: '#0369A1',
    accent: '#38BDF8',
    svg: '<rect x="3" y="3.2" width="18" height="17.6" rx="2.8" fill="#F8FAFC" stroke="#0284C7" stroke-width="1.9"/><rect x="6" y="6.4" width="5" height="5" rx="1.2" fill="#F97316" stroke="#C2410C" stroke-width="1.3"/><path d="M13 7.5h4.8M13 10.5h4.8" stroke="#10B981" stroke-width="2" stroke-linecap="round"/><path d="M6 14.5h11.5M6 17.5h8" stroke="#3B82F6" stroke-width="2" stroke-linecap="round"/>'
  },
  jokes: {
    stroke: '#C2410C',
    accent: '#FACC15',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#FDE047" stroke="#EA580C" stroke-width="1.8"/><circle cx="7.2" cy="13.2" r="1.5" fill="#FB7185"/><circle cx="16.8" cy="13.2" r="1.5" fill="#FB7185"/><path d="M7.6 9.5l1.4-1.3 1.5 1.3M13.5 9.5l1.5-1.3 1.4 1.3" fill="none" stroke="#7C2D12" stroke-width="1.9" stroke-linecap="round"/><path d="M7.8 13.8c1.1 2.6 2.5 3.7 4.2 3.7s3.1-1.1 4.2-3.7H7.8z" fill="#EF4444" stroke="#991B1B" stroke-width="1.5" stroke-linejoin="round"/>'
  },
  music: {
    stroke: '#9D174D',
    accent: '#EC4899',
    svg: '<path d="M9 16.5V5.8l10.2-2.2v10.8" fill="none" stroke="#7C3AED" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 9.2l10.2-2.2" stroke="#06B6D4" stroke-width="2.2"/><circle cx="6.5" cy="17.5" r="3" fill="#EC4899" stroke="#9D174D" stroke-width="1.6"/><circle cx="16.7" cy="15.2" r="3" fill="#06B6D4" stroke="#0E7490" stroke-width="1.6"/>'
  },
  games: {
    stroke: '#4338CA',
    accent: '#8B5CF6',
    svg: '<rect x="2.2" y="6.2" width="19.6" height="11.6" rx="5.8" fill="#6366F1" stroke="#312E81" stroke-width="1.8"/><path d="M7.8 9.8v4.4M5.6 12h4.4" stroke="#FACC15" stroke-width="2.2" stroke-linecap="round"/><circle cx="14.8" cy="10.4" r="1.2" fill="#4ADE80"/><circle cx="17.3" cy="12" r="1.2" fill="#FB7185"/><circle cx="14.8" cy="13.6" r="1.2" fill="#38BDF8"/>'
  },

  // ===== MÔN HỌC ĐA SẮC (GỒM LÝ - HÓA - SINH TÁCH RIÊNG) =====
  math: {
    stroke: '#1E3A8A',
    accent: '#2563EB',
    svg: '<rect x="3" y="3" width="8.5" height="8.5" rx="2" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.4"/><rect x="12.5" y="3" width="8.5" height="8.5" rx="2" fill="#10B981" stroke="#065F46" stroke-width="1.4"/><rect x="3" y="12.5" width="8.5" height="8.5" rx="2" fill="#F59E0B" stroke="#B45309" stroke-width="1.4"/><rect x="12.5" y="12.5" width="8.5" height="8.5" rx="2" fill="#EC4899" stroke="#9D174D" stroke-width="1.4"/><path d="M5.5 7.2h3.5M7.25 5.5v3.5M15 7.2h3.5M5.5 16.8h3.5M15 15l3.5 3.5m0-3.5L15 18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>'
  },
  physics: {
    stroke: '#0284C7',
    accent: '#38BDF8',
    svg: '<ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(30 12 12)" fill="none" stroke="#06B6D4" stroke-width="1.9"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-30 12 12)" fill="none" stroke="#8B5CF6" stroke-width="1.9"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(90 12 12)" fill="none" stroke="#3B82F6" stroke-width="1.8"/><circle cx="12" cy="12" r="2.6" fill="#F59E0B" stroke="#B45309" stroke-width="1.4"/><circle cx="18.8" cy="8.2" r="1.3" fill="#EF4444"/><circle cx="5.2" cy="15.8" r="1.3" fill="#10B981"/>'
  },
  chemistry: {
    stroke: '#0F766E',
    accent: '#10B981',
    svg: '<path d="M9 3h6m-4.2 0v5.4L5 17.8A2 2 0 0 0 6.8 20.6h10.4A2 2 0 0 0 19 17.8L13.2 8.4V3" fill="#E0F2FE" stroke="#0369A1" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M6.4 15.2h11.2l1.2 2.4a1.6 1.6 0 0 1-1.5 2.4H6.7a1.6 1.6 0 0 1-1.5-2.4l1.2-2.4z" fill="#10B981"/><circle cx="10.2" cy="17.5" r="1.1" fill="#FDE047"/><circle cx="14.2" cy="17" r="1" fill="#EC4899"/><circle cx="12" cy="6" r="1.1" fill="#F97316"/>'
  },
  biology: {
    stroke: '#15803D',
    accent: '#22C55E',
    svg: '<path d="M19 4c-6.5.2-11.8 3.2-13.6 8.2C4.2 15.5 6 19 9.5 19.8c4.8 1.1 9.5-2.6 10.1-8.5.3-3 .1-5.4-.6-7.3z" fill="#22C55E" stroke="#14532D" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.2 18.8C8.8 14.5 12.2 10.5 18 6.2" stroke="#FEF08A" stroke-width="1.9" stroke-linecap="round"/><path d="M10.5 13.2l3.8-.5M12.5 10.2l3.5.3M8.8 15.8l4 .4" stroke="#BBF7D0" stroke-width="1.6" stroke-linecap="round"/>'
  },
  science: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<path d="M9 3h6m-4 0v5.5L5.2 17.8A2 2 0 0 0 7 20.5h10a2 2 0 0 0 1.8-2.7L13 8.5V3" fill="#CCFBF1" stroke="#0F766E" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M6.8 15h10.4l1 2.2A1.7 1.7 0 0 1 16.6 19.8H7.4a1.7 1.7 0 0 1-1.6-2.6l1-2.2z" fill="#14B8A6"/><circle cx="11" cy="17.2" r="1.2" fill="#FACC15"/><circle cx="14.4" cy="16.5" r="0.9" fill="#EC4899"/>'
  },
  english: {
    stroke: '#1D4ED8',
    accent: '#EC4899',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#3B82F6" stroke="#1E3A8A" stroke-width="1.8"/><path d="M7.5 6.5c2 1 2.8 3.2 1.5 5-1.2 1.6.5 4.2 3 4.8 2 .5 3.6-.8 4.4-2.5.8-1.8 2.8-2 3.2-3.5" fill="#22C55E" fill-opacity="0.9"/><ellipse cx="12" cy="12" rx="4.2" ry="9.2" fill="none" stroke="#DBEAFE" stroke-width="1.5"/><path d="M3.2 12h17.6" stroke="#DBEAFE" stroke-width="1.5"/><circle cx="17.5" cy="6.5" r="2.2" fill="#EF4444" stroke="#FFFFFF" stroke-width="1.2"/>'
  },
  literature: {
    stroke: '#9D174D',
    accent: '#EC4899',
    svg: '<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H12v16.5H5.5A2.5 2.5 0 0 0 3 21.5V5.5z" fill="#FEF3C7" stroke="#9D174D" stroke-width="1.8" stroke-linejoin="round"/><path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H12v16.5h6.5a2.5 2.5 0 0 1 2.5 2V5.5z" fill="#FCE7F3" stroke="#9D174D" stroke-width="1.8" stroke-linejoin="round"/><path d="M14.2 3v7.5l1.6-1.2 1.6 1.2V3" fill="#EF4444" stroke="#991B1B" stroke-width="1.2"/><path d="M6 7.8h3.5M6 11.2h3.5M6 14.5h3.5M14.5 13h3.5" stroke="#6366F1" stroke-width="1.7" stroke-linecap="round"/>'
  },
  history: {
    stroke: '#92400E',
    accent: '#F59E0B',
    svg: '<path d="M2.5 8.5L12 3.5l9.5 5H2.5z" fill="#EF4444" stroke="#991B1B" stroke-width="1.8" stroke-linejoin="round"/><path d="M5.5 10.5v7M9.8 10.5v7M14.2 10.5v7M18.5 10.5v7" stroke="#F59E0B" stroke-width="2.3" stroke-linecap="round"/><rect x="3" y="17.5" width="18" height="3.2" rx="1" fill="#FBBF24" stroke="#92400E" stroke-width="1.6"/>'
  },
  geography: {
    stroke: '#065F46',
    accent: '#10B981',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.8"/><circle cx="12" cy="12" r="6.8" fill="#ECFDF5"/><polygon points="16.2,7.8 13.8,13.6 10.4,10.2" fill="#EF4444" stroke="#991B1B" stroke-width="1.2" stroke-linejoin="round"/><polygon points="7.8,16.2 10.4,10.2 13.8,13.6" fill="#2563EB" stroke="#1E3A8A" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.3" fill="#FACC15"/>'
  },
  informatics: {
    stroke: '#1E293B',
    accent: '#22D3EE',
    svg: '<rect x="2.5" y="3.8" width="19" height="13.8" rx="2.6" fill="#1E293B" stroke="#0284C7" stroke-width="1.9"/><path d="M8.5 8.8L6 10.8l2.5 2" fill="none" stroke="#22D3EE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 8.8l2.5 2-2.5 2" fill="none" stroke="#4ADE80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 8l-2 5.6" stroke="#FB923C" stroke-width="2" stroke-linecap="round"/><path d="M7.5 20.5h9" stroke="#3B82F6" stroke-width="2.4" stroke-linecap="round"/>'
  },
  civics: {
    stroke: '#3730A3',
    accent: '#F59E0B',
    svg: '<path d="M12 3.5v16M6.8 20.5h10.4M4.8 7.5h14.4" stroke="#4338CA" stroke-width="2.1" stroke-linecap="round"/><path d="M4.8 7.5L2.3 13a3 3 0 0 0 5 0L4.8 7.5zm14.4 0L16.7 13a3 3 0 0 0 5 0l-2.5-5.5z" fill="#FACC15" stroke="#B45309" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="4.2" r="1.4" fill="#EF4444"/>'
  },
  technology: {
    stroke: '#C2410C',
    accent: '#F97316',
    svg: '<circle cx="10" cy="10" r="3" fill="#FEF08A" stroke="#C2410C" stroke-width="1.8"/><path d="M10 3l1.1 1.9a5.2 5.2 0 0 1 1.8.7l2-.6 1.2 2-1.5 1.5c.2.6.2 1.2 0 1.8l1.5 1.5-1.2 2-2-.6c-.6.3-1.2.6-1.8.7L10 16.9l-1.1-1.9a5.2 5.2 0 0 1-1.8-.7l-2 .6-1.2-2 1.5-1.5a5.2 5.2 0 0 1 0-1.8L3.9 8.1l1.2-2 2 .6c.6-.3 1.2-.6 1.8-.7L10 3z" fill="#F97316" fill-opacity="0.88" stroke="#9A3412" stroke-width="1.5" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.2" fill="#FFFFFF"/><circle cx="17.2" cy="16.8" r="3.4" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.6"/><circle cx="17.2" cy="16.8" r="1.2" fill="#FEF08A"/>'
  },
  art: {
    stroke: '#9D174D',
    accent: '#F472B6',
    svg: '<path d="M12 3a9 9 0 0 0 0 18c1.7 0 2.6-1 2.6-2.2 0-.6-.2-1.1-.6-1.5-.4-.5-.2-1.3.6-1.3h1.8A4.6 4.6 0 0 0 21 11.4C21 6.7 17 3 12 3z" fill="#FDE68A" stroke="#B45309" stroke-width="1.8"/><circle cx="7.4" cy="10.4" r="1.6" fill="#EF4444"/><circle cx="10.6" cy="7.2" r="1.6" fill="#FACC15" stroke="#CA8A04" stroke-width="0.7"/><circle cx="14.9" cy="8.2" r="1.6" fill="#22C55E"/><circle cx="16.8" cy="12" r="1.5" fill="#3B82F6"/>'
  },
  admin: {
    stroke: '#B45309',
    accent: '#F59E0B',
    svg: '<path d="M12 2.8l1.6 2.3a6.5 6.5 0 0 1 2.4 1l2.7-.7 1.4 2.4-1.9 2.1c.2.7.2 1.5 0 2.2l1.9 2.1-1.4 2.4-2.7-.7c-.7.4-1.5.8-2.4 1L12 21.2l-1.6-2.3a6.5 6.5 0 0 1-2.4-1l-2.7.7-1.4-2.4 1.9-2.1a6.5 6.5 0 0 1 0-2.2L3.9 9.8l1.4-2.4 2.7.7c.7-.4 1.5-.8 2.4-1L12 2.8z" fill="#F59E0B" stroke="#92400E" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4" fill="#FEF08A" stroke="#1E40AF" stroke-width="1.7"/>'
  },
  install: {
    stroke: '#1E40AF',
    accent: '#38BDF8',
    svg: '<rect x="5.8" y="2.5" width="12.4" height="19" rx="2.8" fill="#3B82F6" stroke="#1E3A8A" stroke-width="1.8"/><rect x="7.6" y="4.5" width="8.8" height="13" rx="1.2" fill="#EFF6FF"/><path d="M12 7v6.2m0 0l-2.6-2.6M12 13.2l2.6-2.6" stroke="#10B981" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="19.3" r="1" fill="#FEF08A"/>'
  },

  // ===== VAI TRÒ & NGƯỜI DÙNG =====
  student: {
    stroke: '#1D4ED8',
    accent: '#38BDF8',
    svg: '<path d="M12 4.2L2.5 8.8 12 13.4l9.5-4.6-9.5-4.6z" fill="#3B82F6" stroke="#1E3A8A" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.5 11v4.8c0 1.8 2.5 3.3 5.5 3.3s5.5-1.5 5.5-3.3V11" fill="#FACC15" stroke="#B45309" stroke-width="1.7" stroke-linecap="round"/><path d="M20 9.5v5.5" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/>'
  },
  teacher: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<circle cx="12" cy="7.5" r="3.5" fill="#FDBA74" stroke="#9A3412" stroke-width="1.7"/><path d="M4.5 20c.8-3.6 3.5-5.4 7.5-5.4s6.7 1.8 7.5 5.4" fill="#14B8A6" stroke="#0F766E" stroke-width="1.8" stroke-linecap="round"/><path d="M9.8 15l2.2 3 2.2-3" fill="#EF4444"/>'
  },
  modder: {
    stroke: '#C2410C',
    accent: '#F97316',
    svg: '<path d="M12 2.8l7.5 3.2v5.4c0 4.6-3.2 8.2-7.5 9.8-4.3-1.6-7.5-5.2-7.5-9.8V6L12 2.8z" fill="#F97316" stroke="#9A3412" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12l2.1 2.1L15.2 10" fill="none" stroke="#FEF08A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  crown: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M3.2 18h17.6L19.2 7.2l-4.2 4L12 4.8 9 11.2l-4.2-4L3.2 18z" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13.5" r="1.4" fill="#EF4444"/><circle cx="7.5" cy="14" r="1.1" fill="#3B82F6"/><circle cx="16.5" cy="14" r="1.1" fill="#10B981"/>'
  },
  user: {
    stroke: '#1E40AF',
    accent: '#3B82F6',
    svg: '<circle cx="12" cy="8" r="3.6" fill="#FDBA74" stroke="#9A3412" stroke-width="1.6"/><path d="M4.8 19.8c.8-3.6 3.5-5.3 7.2-5.3s6.4 1.7 7.2 5.3" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.8" stroke-linecap="round"/>'
  },
  users: {
    stroke: '#1D4ED8',
    accent: '#60A5FA',
    svg: '<circle cx="9" cy="8" r="3.1" fill="#FDBA74" stroke="#9A3412" stroke-width="1.5"/><path d="M3.2 19.6c.7-3.1 2.9-4.6 5.8-4.6s5.1 1.5 5.8 4.6" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.7" stroke-linecap="round"/><circle cx="16.8" cy="9.4" r="2.4" fill="#FDE68A" stroke="#B45309" stroke-width="1.4"/><path d="M16.5 14.8c2.2.3 3.7 1.6 4.2 4.2" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round"/>'
  },

  // ===== TRẠNG THÁI, CÔNG CỤ & HỌC TẬP =====
  subjects: {
    stroke: '#4338CA',
    accent: '#818CF8',
    svg: '<path d="M4.5 5A2.5 2.5 0 0 1 7 2.5h12.5v16.5H7a2.5 2.5 0 0 0-2.5 2.5V5z" fill="#6366F1" stroke="#312E81" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 19A2.5 2.5 0 0 1 7 16.5h12.5v3.2H7a1.5 1.5 0 0 1-1.5-1.5" fill="#FEF3C7"/><path d="M8.5 7h7M8.5 10.5h5" stroke="#FDE047" stroke-width="1.9" stroke-linecap="round"/>'
  },
  semester: {
    stroke: '#0369A1',
    accent: '#38BDF8',
    svg: '<rect x="3.5" y="4.5" width="17" height="16" rx="2.8" fill="#FFFFFF" stroke="#0284C7" stroke-width="1.8"/><path d="M3.5 7.3A2.8 2.8 0 0 1 6.3 4.5h11.4a2.8 2.8 0 0 1 2.8 2.8V9.5h-17V7.3z" fill="#EF4444"/><path d="M8 2.5v3.5M16 2.5v3.5" stroke="#1E293B" stroke-width="2.1" stroke-linecap="round"/><circle cx="8.5" cy="13.5" r="1.2" fill="#3B82F6"/><circle cx="12" cy="13.5" r="1.2" fill="#10B981"/><circle cx="15.5" cy="13.5" r="1.2" fill="#F59E0B"/>'
  },
  trophy: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M6.8 4h10.4v5.2a5.2 5.2 0 0 1-10.4 0V4z" fill="#FACC15" stroke="#B45309" stroke-width="1.8"/><path d="M6.8 5.8H3.8v2.7A2.6 2.6 0 0 0 6.4 11h.4M17.2 5.8h3v2.7A2.6 2.6 0 0 1 17.6 11h-.4M12 14.4v4.6M8.2 19.8h7.6" fill="none" stroke="#D97706" stroke-width="2" stroke-linecap="round"/><polygon points="12,5.8 12.7,7.5 14.5,7.7 13.1,8.8 13.5,10.5 12,9.5 10.5,10.5 10.9,8.8 9.5,7.7 11.3,7.5" fill="#FEF9C3"/>'
  },
  medal: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M7.5 3l3.2 6.2M16.5 3l-3.2 6.2" stroke="#EF4444" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="14.2" r="5.5" fill="#FACC15" stroke="#B45309" stroke-width="1.8"/><circle cx="12" cy="14.2" r="2.8" fill="#FEF08A"/>'
  },
  report: {
    stroke: '#DC2626',
    accent: '#EF4444',
    svg: '<path d="M12 3.2L2.3 19.6h19.4L12 3.2z" fill="#EF4444" stroke="#991B1B" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.4v4.6M12 16.8h.01" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>'
  },
  warning: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M12 3.2L2.3 19.6h19.4L12 3.2z" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.4v4.6M12 16.8h.01" stroke="#78350F" stroke-width="2.3" stroke-linecap="round"/>'
  },
  key: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<circle cx="8" cy="14.2" r="4.2" fill="#FACC15" stroke="#B45309" stroke-width="1.8"/><circle cx="7.4" cy="14.6" r="1.3" fill="#FFFBEB"/><path d="M11.2 11L19 3.2m-2.5 2.5l2.5 2.5m-4.5-.5l2 2" stroke="#D97706" stroke-width="2.2" stroke-linecap="round"/>'
  },
  lock: {
    stroke: '#B91C1C',
    accent: '#F87171',
    svg: '<path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="#475569" stroke-width="2.2"/><rect x="4.8" y="10.2" width="14.4" height="10.4" rx="2.6" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/><circle cx="12" cy="15" r="1.4" fill="#FEF08A"/>'
  },
  unlock: {
    stroke: '#047857',
    accent: '#34D399',
    svg: '<path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.8" fill="none" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><rect x="4.8" y="10.2" width="14.4" height="10.4" rx="2.6" fill="#10B981" stroke="#065F46" stroke-width="1.8"/><circle cx="12" cy="15" r="1.4" fill="#FEF08A"/>'
  },
  maintenance: {
    stroke: '#C2410C',
    accent: '#F97316',
    svg: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.2 2.2-2.2-2.2 2.2-2.2z" fill="#F97316" stroke="#9A3412" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  offline: {
    stroke: '#1E40AF',
    accent: '#38BDF8',
    svg: '<path d="M18.5 16.5A4 4 0 0 0 17 8.8 5.5 5.5 0 0 0 6.5 7.2M4 11.2A4 4 0 0 0 6 18.5h11.5" fill="#93C5FD" stroke="#1D4ED8" stroke-width="1.9" stroke-linecap="round"/><path d="M3.5 3.5l17 17" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round"/>'
  },
  sync: {
    stroke: '#0F766E',
    accent: '#2DD4BF',
    svg: '<path d="M18.5 15.5a3.8 3.8 0 0 0-1-7.4 5.4 5.4 0 0 0-10.5-1.4A4.2 4.2 0 0 0 6 15" fill="#CCFBF1" stroke="#0D9488" stroke-width="1.9" stroke-linecap="round"/><path d="M9.5 16l2.5-2.5L14.5 16M12 13.5V20" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  tag: {
    stroke: '#4338CA',
    accent: '#818CF8',
    svg: '<path d="M11.5 3.5H5a1.5 1.5 0 0 0-1.5 1.5v6.5l8.3 8.3a1.8 1.8 0 0 0 2.5 0l5.5-5.5a1.8 1.8 0 0 0 0-2.5L11.5 3.5z" fill="#EC4899" stroke="#9D174D" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.4" fill="#FEF08A"/>'
  },
  clock: {
    stroke: '#0369A1',
    accent: '#38BDF8',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.9"/><path d="M12 6.8v5.4l3.6 2.1" fill="none" stroke="#EF4444" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="12" r="1.2" fill="#1E40AF"/>'
  },
  pin: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<path d="M15 4l5 5-3.5 3.5.5 4.5-4.5-4.5-4 4-.5-2-3.5 3.5 3.5-3.5-2-.5 4-4-4.5-4.5 4.5.5L15 4z" fill="#EF4444" stroke="#991B1B" stroke-width="1.6" stroke-linejoin="round"/>'
  },
  about: {
    stroke: '#0284C7',
    accent: '#38BDF8',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.8"/><path d="M12 10.5v5.5M12 7.5h.01" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>'
  },
  check: {
    stroke: '#15803D',
    accent: '#22C55E',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#22C55E" stroke="#15803D" stroke-width="1.8"/><path d="M8.3 12.2l2.4 2.4 5-5" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  cross: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/><path d="M8.8 8.8l6.4 6.4m0-6.4l-6.4 6.4" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>'
  },
  bell: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M6 10a6 6 0 1 1 12 0c0 4 1.8 5.5 2.5 6.5h-17C4.2 15.5 6 14 6 10z" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0" fill="#EF4444" stroke="#991B1B" stroke-width="1.6" stroke-linecap="round"/>'
  },
  megaphone: {
    stroke: '#1D4ED8',
    accent: '#3B82F6',
    svg: '<path d="M3 11v2a1 1 0 0 0 1 1h2l4 5V5L6 10H4a1 1 0 0 0-1 1zm7-4.5L19 4v16l-9-2.5" fill="#F97316" stroke="#9A3412" stroke-width="1.8" stroke-linejoin="round"/><rect x="3" y="10" width="4" height="4" fill="#3B82F6"/>'
  },
  edit: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/><path d="M14.5 4.5l5 5-2 2-5-5 2-2z" fill="#EF4444"/><path d="M3 16l5 5H3v-5z" fill="#3B82F6"/>'
  },
  refresh: {
    stroke: '#0284C7',
    accent: '#38BDF8',
    svg: '<path d="M20 11a8 8 0 0 0-14-4.8" fill="none" stroke="#2563EB" stroke-width="2.3" stroke-linecap="round"/><path d="M4 13a8 8 0 0 0 14 4.8" fill="none" stroke="#10B981" stroke-width="2.3" stroke-linecap="round"/><path d="M16.5 4.5l3.5 2-2.5 3" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 19.5L4 17.5l2.5-3" fill="none" stroke="#10B981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  download: {
    stroke: '#1D4ED8',
    accent: '#38BDF8',
    svg: '<path d="M12 4v10m0 0l-4-4m4 4l4-4" fill="none" stroke="#2563EB" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 18.5h16" stroke="#10B981" stroke-width="2.4" stroke-linecap="round"/>'
  },
  book: {
    stroke: '#1D4ED8',
    accent: '#3B82F6',
    svg: '<path d="M2.5 5.5A2.5 2.5 0 0 1 5 3h5.5a2.5 2.5 0 0 1 1.5.5A2.5 2.5 0 0 1 13.5 3H19a2.5 2.5 0 0 1 2.5 2.5V18a2 2 0 0 1-2 2h-6a2.5 2.5 0 0 0-1.5.8 2.5 2.5 0 0 0-1.5-.8h-6a2 2 0 0 1-2-2V5.5z" fill="#60A5FA" stroke="#1E40AF" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 3.5v17" stroke="#FEF08A" stroke-width="2"/>'
  },
  ruler: {
    stroke: '#047857',
    accent: '#FACC15',
    svg: '<path d="M4 17l13-13 3 3-13 13-3-3z" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 11.5l1.5 1.5M12.5 8.5l1.5 1.5M6.5 14.5l1.5 1.5" stroke="#1E293B" stroke-width="1.9" stroke-linecap="round"/>'
  },
  palette: {
    stroke: '#BE123C',
    accent: '#F43F5E',
    svg: '<path d="M12 3a9 9 0 1 0 0 18c1.7 0 2.5-1.1 2.5-2.2 0-.6-.2-1.1-.5-1.5-.4-.5-.1-1.3.6-1.3h1.7A4.7 4.7 0 0 0 21 11.3C21 6.7 17 3 12 3z" fill="#FDE68A" stroke="#B45309" stroke-width="1.8"/><circle cx="7.5" cy="11" r="1.5" fill="#EF4444"/><circle cx="10" cy="7.5" r="1.5" fill="#FACC15"/><circle cx="14.5" cy="7.5" r="1.5" fill="#22C55E"/><circle cx="16.5" cy="11.5" r="1.5" fill="#3B82F6"/>'
  },
  play: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<polygon points="7,5 19,12 7,19" fill="#EF4444" stroke="#991B1B" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  pause: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="#F59E0B" stroke="#B45309" stroke-width="1.6"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.6"/>'
  },
  prev: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<polygon points="18,6 9,12 18,18" fill="#14B8A6" stroke="#0F766E" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 6v12" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/>'
  },
  next: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<polygon points="6,6 15,12 6,18" fill="#14B8A6" stroke="#0F766E" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 6v12" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/>'
  },
  repeat: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<path d="M4 11V8a3 3 0 0 1 3-3h12l-2.5-2.5" fill="none" stroke="#10B981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 13v3a3 3 0 0 1-3 3H5l2.5 2.5" fill="none" stroke="#06B6D4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  volume: {
    stroke: '#0F766E',
    accent: '#06B6D4',
    svg: '<polygon points="4,10 8,10 13,5.5 13,18.5 8,14 4,14" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="#10B981" stroke-width="2.2" stroke-linecap="round"/><path d="M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/>'
  },
  folder: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M3 6.5A2 2 0 0 1 5 4.5h4.2l2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11z" fill="#FACC15" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  globe: {
    stroke: '#0369A1',
    accent: '#38BDF8',
    svg: '<circle cx="12" cy="12" r="9.2" fill="#38BDF8" stroke="#0369A1" stroke-width="1.8"/><path d="M8 6.5c1.5 1 2 3 1 4.5s.5 3.5 2.5 4 3.5-.5 4-2" fill="#22C55E"/><ellipse cx="12" cy="12" rx="4" ry="9.2" fill="none" stroke="#E0F2FE" stroke-width="1.5"/><path d="M3.2 12h17.6" stroke="#E0F2FE" stroke-width="1.5"/>'
  },
  sliders: {
    stroke: '#1D4ED8',
    accent: '#3B82F6',
    svg: '<path d="M4 7h16M4 12h16M4 17h16" stroke="#64748B" stroke-width="2.1" stroke-linecap="round"/><circle cx="9" cy="7" r="2.4" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.5"/><circle cx="15" cy="12" r="2.4" fill="#10B981" stroke="#065F46" stroke-width="1.5"/><circle cx="10" cy="17" r="2.4" fill="#F59E0B" stroke="#B45309" stroke-width="1.5"/>'
  },
  sparkles: {
    stroke: '#7C3AED',
    accent: '#FACC15',
    svg: '<path d="M12 2.8l1.8 4.6L18.4 9l-4.6 1.8L12 15.4l-1.8-4.6L5.6 9l4.6-1.8L12 2.8z" fill="#FACC15" stroke="#D97706" stroke-width="1.6" stroke-linejoin="round"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="#EC4899" stroke="#9D174D" stroke-width="1.2" stroke-linejoin="round"/>'
  },
  star: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<path d="M12 2.8l2.8 5.6 6.2.9-4.5 4.3 1.1 6.2L12 16.9l-5.6 2.9 1.1-6.2L3 9.3l6.2-.9L12 2.8z" fill="#FACC15" stroke="#D97706" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  bolt: {
    stroke: '#B45309',
    accent: '#FACC15',
    svg: '<polygon points="13,2.5 5,13.5 11,13.5 10,21.5 19,10 13,10" fill="#FACC15" stroke="#EA580C" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  flag: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<path d="M5 21V4" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><path d="M5 5h12.5l-2.2 4 2.2 4H5z" fill="#EF4444" stroke="#991B1B" stroke-width="1.6" stroke-linejoin="round"/>'
  },
  bug: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<ellipse cx="12" cy="13.5" rx="4.8" ry="5.5" fill="#EF4444" stroke="#7F1D1D" stroke-width="1.8"/><path d="M9.5 8a2.5 2.5 0 0 1 5 0" fill="#1E293B"/><path d="M4 11h3.5M16.5 11H20M4.5 16l3-1M19.5 16l-3-1M12 8v11" stroke="#1E293B" stroke-width="1.9" stroke-linecap="round"/><circle cx="10" cy="12.5" r="0.9" fill="#FEF08A"/><circle cx="14" cy="15" r="0.9" fill="#FEF08A"/>'
  },
  lightbulb: {
    stroke: '#B45309',
    accent: '#FDE047',
    svg: '<path d="M8.5 14.5C7 13.3 6 11.5 6 9.5a6 6 0 1 1 12 0c0 2-1 3.8-2.5 5-.6.5-1 1.2-1 2h-5c0-.8-.4-1.5-1-2z" fill="#FDE047" stroke="#D97706" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 17.5h6M10 20.5h4" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/>'
  },
  rocket: {
    stroke: '#1E40AF',
    accent: '#EF4444',
    svg: '<path d="M12 2.8c3.6 2 5.6 6 5.6 10.6l-3 3h-5.2l-3-3C6.4 8.8 8.4 4.8 12 2.8z" fill="#F8FAFC" stroke="#1D4ED8" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="9.8" r="1.8" fill="#38BDF8" stroke="#0369A1" stroke-width="1.3"/><path d="M6.4 13.4L3.8 16.6l2.6 1.2M17.6 13.4l2.6 3.2-2.6 1.2" fill="#EF4444" stroke="#991B1B" stroke-width="1.5" stroke-linejoin="round"/><path d="M10.5 16.5l1.5 4 1.5-4" fill="#F59E0B"/>'
  },
  table: {
    stroke: '#15803D',
    accent: '#22C55E',
    svg: '<rect x="3" y="4" width="18" height="16" rx="2.2" fill="#FFFFFF" stroke="#16A34A" stroke-width="1.8"/><rect x="3" y="4" width="18" height="5.5" rx="2" fill="#22C55E"/><path d="M3 14.5h18M9.5 9.5v10.5M15.5 9.5v10.5" stroke="#86EFAC" stroke-width="1.8"/>'
  },
  file: {
    stroke: '#1D4ED8',
    accent: '#60A5FA',
    svg: '<path d="M6 3h8.5L18.5 7v14H6V3z" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3v4.5h4.5" fill="#93C5FD" stroke="#2563EB" stroke-width="1.5"/><path d="M9 12h6M9 16h4" stroke="#10B981" stroke-width="2" stroke-linecap="round"/>'
  },
  laptop: {
    stroke: '#1E40AF',
    accent: '#38BDF8',
    svg: '<rect x="4" y="4.8" width="16" height="11.2" rx="2" fill="#38BDF8" stroke="#1E40AF" stroke-width="1.8"/><path d="M6.5 8.5h11v5h-11z" fill="#EFF6FF"/><path d="M2 18.8h20" stroke="#475569" stroke-width="2.4" stroke-linecap="round"/>'
  },
  mobile: {
    stroke: '#065F46',
    accent: '#34D399',
    svg: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.4" fill="#10B981" stroke="#065F46" stroke-width="1.8"/><rect x="8.2" y="4.6" width="7.6" height="12.2" rx="1" fill="#ECFDF5"/><circle cx="12" cy="18.8" r="1" fill="#FEF08A"/>'
  },
  wrench: {
    stroke: '#0369A1',
    accent: '#38BDF8',
    svg: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.2 2.2-2.2-2.2 2.2-2.2z" fill="#38BDF8" stroke="#0369A1" stroke-width="1.8" stroke-linejoin="round"/>'
  },
  search: {
    stroke: '#1D4ED8',
    accent: '#60A5FA',
    svg: '<circle cx="10.5" cy="10.5" r="6.5" fill="#DBEAFE" stroke="#2563EB" stroke-width="2"/><path d="M15.5 15.5L20 20" stroke="#F97316" stroke-width="2.6" stroke-linecap="round"/>'
  },
  heart: {
    stroke: '#BE123C',
    accent: '#F43F5E',
    svg: '<path d="M12 20.2s-7.8-4.8-7.8-10.4A4.4 4.4 0 0 1 12 6.8a4.4 4.4 0 0 1 7.8 3c0 5.6-7.8 10.4-7.8 10.4z" fill="#F43F5E" stroke="#BE123C" stroke-width="1.7" stroke-linejoin="round"/><path d="M7.5 8.5a2 2 0 0 1 2-1.2" stroke="#FFE4E6" stroke-width="1.6" stroke-linecap="round"/>'
  },
  mapPin: {
    stroke: '#B91C1C',
    accent: '#EF4444',
    svg: '<path d="M12 21.2s-6.2-5.8-6.2-10.7a6.2 6.2 0 1 1 12.4 0C18.2 15.4 12 21.2 12 21.2z" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/><circle cx="12" cy="10.5" r="2.3" fill="#FEF08A"/>'
  },
  list: {
    stroke: '#1D4ED8',
    accent: '#3B82F6',
    svg: '<path d="M8.5 6.5h11.5M8.5 12h11.5M8.5 17.5h11.5" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round"/><circle cx="4.5" cy="6.5" r="1.4" fill="#EF4444"/><circle cx="4.5" cy="12" r="1.4" fill="#10B981"/><circle cx="4.5" cy="17.5" r="1.4" fill="#F59E0B"/>'
  },
  code: {
    stroke: '#4338CA',
    accent: '#818CF8',
    svg: '<path d="M8 7l-4.5 5L8 17" fill="none" stroke="#2563EB" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 7l4.5 5-4.5 5" fill="none" stroke="#10B981" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.5 5l-3 14" stroke="#F97316" stroke-width="2.2" stroke-linecap="round"/>'
  },
  wifi: {
    stroke: '#059669',
    accent: '#10B981',
    svg: '<path d="M4.5 9.5a11 11 0 0 1 15 0" fill="none" stroke="#3B82F6" stroke-width="2.2" stroke-linecap="round"/><path d="M7.5 13a6.5 6.5 0 0 1 9 0" fill="none" stroke="#10B981" stroke-width="2.2" stroke-linecap="round"/><path d="M10.5 16.5a2 2 0 0 1 3 0" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="19.2" r="1.4" fill="#EF4444"/>'
  },
  banner: {
    stroke: '#1D4ED8',
    accent: '#38BDF8',
    svg: '<rect x="2.5" y="4.5" width="19" height="15" rx="3" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="1.8"/><circle cx="8" cy="9.5" r="2" fill="#FACC15" stroke="#B45309" stroke-width="1.2"/><path d="M4.5 17l5-5 3.6 3.2 2.8-2.6 3.6 4.4H4.5z" fill="#10B981" stroke="#047857" stroke-width="1.4" stroke-linejoin="round"/>'
  },
  wallpaper: {
    stroke: '#0F766E',
    accent: '#14B8A6',
    svg: '<rect x="3" y="3.5" width="18" height="13.5" rx="2.6" fill="#0EA5E9" stroke="#0369A1" stroke-width="1.8"/><path d="M4.5 14.5l4.2-4.2 3.2 2.8 3.3-3.5 4.3 4.9H4.5z" fill="#34D399" stroke="#065F46" stroke-width="1.3" stroke-linejoin="round"/><circle cx="8" cy="7.5" r="1.5" fill="#FDE047"/><path d="M8.5 20.5h7m-3.5-3.5v3.5" stroke="#475569" stroke-width="2.1" stroke-linecap="round"/>'
  },
  headphones: {
    stroke: '#7C3AED',
    accent: '#EC4899',
    svg: '<path d="M4.5 13v-1a7.5 7.5 0 0 1 15 0v1" fill="none" stroke="#7C3AED" stroke-width="2.3" stroke-linecap="round"/><rect x="3" y="12" width="4" height="7" rx="2" fill="#EC4899" stroke="#9D174D" stroke-width="1.6"/><rect x="17" y="12" width="4" height="7" rx="2" fill="#06B6D4" stroke="#0E7490" stroke-width="1.6"/>'
  },
  robot: {
    stroke: '#1D4ED8',
    accent: '#38BDF8',
    svg: '<path d="M12 3v3" stroke="#F59E0B" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="2.6" r="1.4" fill="#EF4444"/><rect x="4" y="6" width="16" height="12.5" rx="3.5" fill="#3B82F6" stroke="#1E3A8A" stroke-width="1.8"/><rect x="6.5" y="9" width="11" height="5.5" rx="2" fill="#0F172A"/><circle cx="9.5" cy="11.8" r="1.3" fill="#38BDF8"/><circle cx="14.5" cy="11.8" r="1.3" fill="#34D399"/><path d="M9 16h6" stroke="#FEF08A" stroke-width="1.8" stroke-linecap="round"/><path d="M2.5 11.5v3M21.5 11.5v3" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/>'
  },
  potato: {
    stroke: '#92400E',
    accent: '#F59E0B',
    svg: '<path d="M12 3.6c4.8 0 8.5 3.6 8.5 8.2 0 5-3.9 8.6-8.7 8.6-4.7 0-8.3-3-8.3-7.6 0-5.1 3.7-9.2 8.5-9.2z" fill="#FCD34D" stroke="#B45309" stroke-width="1.8"/><circle cx="9" cy="9.5" r="1.1" fill="#92400E"/><circle cx="14.2" cy="12" r="1.2" fill="#92400E"/><circle cx="9.5" cy="15" r="0.9" fill="#92400E"/><path d="M15.8 5.2l1.8-2.2M17.6 6.8l2.4-.7" stroke="#22C55E" stroke-width="2" stroke-linecap="round"/>'
  },
  sun: {
    stroke: '#D97706',
    accent: '#FACC15',
    svg: '<circle cx="12" cy="12" r="4.6" fill="#FACC15" stroke="#EA580C" stroke-width="1.8"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" stroke="#F59E0B" stroke-width="2.1" stroke-linecap="round"/>'
  },
  moon: {
    stroke: '#4338CA',
    accent: '#818CF8',
    svg: '<path d="M20.2 14.5A8.2 8.2 0 0 1 9.5 3.8a8.4 8.4 0 1 0 10.7 10.7z" fill="#818CF8" stroke="#3730A3" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16.5" cy="6.5" r="1.2" fill="#FDE047"/>'
  },
  layout: {
    stroke: '#0369A1',
    accent: '#38BDF8',
    svg: '<rect x="3" y="3.5" width="18" height="17" rx="2.6" fill="#EFF6FF" stroke="#0284C7" stroke-width="1.8"/><rect x="5.5" y="6" width="13" height="3.8" rx="1" fill="#3B82F6"/><rect x="5.5" y="11.5" width="5.5" height="6.5" rx="1" fill="#10B981"/><rect x="12.5" y="11.5" width="6" height="6.5" rx="1" fill="#F59E0B"/>'
  },
  ram: {
    stroke: '#047857',
    accent: '#10B981',
    svg: '<rect x="2.5" y="6.5" width="19" height="10" rx="2" fill="#10B981" stroke="#065F46" stroke-width="1.8"/><rect x="5.2" y="9" width="3.5" height="5" rx="0.6" fill="#1E293B"/><rect x="10.2" y="9" width="3.5" height="5" rx="0.6" fill="#1E293B"/><rect x="15.2" y="9" width="3.5" height="5" rx="0.6" fill="#1E293B"/><path d="M5.5 16.5v2.2M9.5 16.5v2.2M14.5 16.5v2.2M18.5 16.5v2.2" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>'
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
