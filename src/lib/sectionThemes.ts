import type { AppSection } from '@/types/models';

export interface SectionTheme {
  id: AppSection;
  label: string;
  shortLabel: string;
  accentHex: string;
  accentSoftHex: string;
  fontClass: string;
  /** Solid grounded-color active pill in sidebar (Option C) */
  solidPillClass: string;
  /** Subtle overall workspace canvas surface tint per section (Option C) */
  canvasBgClass: string;
  /** Subtle sidebar surface tint per section (Option C) */
  sidebarBgClass: string;
  /** Bold solid grounded-color header band on section pages (Option B) */
  headerBandClass: string;
  /** Clean crisp white/frosted primary button for inside the colored header band */
  headerBtnClass: string;
  /** Primary section CTA button outside header band */
  ctaClass: string;
  /** Mobile active tab tint */
  mobilePillBgClass: string;
  mobilePillTextClass: string;
  logoFrom: string;
  logoTo: string;
}

export const SECTION_THEMES: Record<AppSection, SectionTheme> = {
  home: {
    id: 'home',
    label: 'Home',
    shortLabel: 'Home',
    accentHex: '#1e293b',
    accentSoftHex: '#cbd5e1',
    fontClass: 'font-display',
    solidPillClass: 'bg-slate-800 text-white shadow-sm dark:bg-slate-200 dark:text-slate-900',
    canvasBgClass: 'bg-[#fafafa] dark:bg-[#0e0e10]',
    sidebarBgClass: 'bg-[#f4f4f6] dark:bg-[#131316]',
    headerBandClass: 'bg-slate-800 text-white',
    headerBtnClass: 'bg-white text-slate-900 hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900',
    mobilePillBgClass: 'bg-slate-800/12 dark:bg-slate-200/15',
    mobilePillTextClass: 'text-slate-900 dark:text-slate-100',
    logoFrom: '#334155',
    logoTo: '#0f172a',
  },
  tasks: {
    id: 'tasks',
    label: 'Tasks',
    shortLabel: 'Tasks',
    accentHex: '#1e3a8a',
    accentSoftHex: '#93b4f8',
    fontClass: 'font-[family-name:var(--font-tasks)]',
    solidPillClass: 'bg-[#1e3a8a] text-white shadow-sm dark:bg-[#2749a8] dark:text-white',
    canvasBgClass: 'bg-[#f6f8fc] dark:bg-[#0d1018]',
    sidebarBgClass: 'bg-[#eef2f9] dark:bg-[#111521]',
    headerBandClass: 'bg-gradient-to-r from-[#1e3a8a] to-[#172e6e] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#1e3a8a] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#1e3a8a] text-white hover:bg-[#172e6e] dark:bg-[#2a4db3] dark:hover:bg-[#3459c7]',
    mobilePillBgClass: 'bg-[#1e3a8a]/12 dark:bg-[#1e3a8a]/40',
    mobilePillTextClass: 'text-[#1e3a8a] dark:text-[#bfdbfe]',
    logoFrom: '#1e3a8a',
    logoTo: '#0f172a',
  },
  habits: {
    id: 'habits',
    label: 'Habits',
    shortLabel: 'Habits',
    accentHex: '#14532d',
    accentSoftHex: '#86c9a0',
    fontClass: 'font-[family-name:var(--font-habits)]',
    solidPillClass: 'bg-[#14532d] text-white shadow-sm dark:bg-[#1b6b3b] dark:text-white',
    canvasBgClass: 'bg-[#f5faf7] dark:bg-[#0c1410]',
    sidebarBgClass: 'bg-[#edf5f0] dark:bg-[#101b15]',
    headerBandClass: 'bg-gradient-to-r from-[#14532d] to-[#0f3f22] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#14532d] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#14532d] text-white hover:bg-[#0f4022] dark:bg-[#1b6e3d] dark:hover:bg-[#22844a]',
    mobilePillBgClass: 'bg-[#14532d]/12 dark:bg-[#14532d]/45',
    mobilePillTextClass: 'text-[#14532d] dark:text-[#bbf7d0]',
    logoFrom: '#14532d',
    logoTo: '#052e16',
  },
  milestones: {
    id: 'milestones',
    label: 'Milestones',
    shortLabel: 'Goals',
    accentHex: '#7f1d1d',
    accentSoftHex: '#e5989b',
    fontClass: 'font-[family-name:var(--font-milestones)]',
    solidPillClass: 'bg-[#7f1d1d] text-white shadow-sm dark:bg-[#992424] dark:text-white',
    canvasBgClass: 'bg-[#fbf7f5] dark:bg-[#160e0e]',
    sidebarBgClass: 'bg-[#f4ece9] dark:bg-[#1d1212]',
    headerBandClass: 'bg-gradient-to-r from-[#7f1d1d] to-[#631515] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#7f1d1d] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#7f1d1d] text-white hover:bg-[#661717] dark:bg-[#992424] dark:hover:bg-[#b02b2b]',
    mobilePillBgClass: 'bg-[#7f1d1d]/12 dark:bg-[#7f1d1d]/45',
    mobilePillTextClass: 'text-[#7f1d1d] dark:text-[#fecaca]',
    logoFrom: '#7f1d1d',
    logoTo: '#450a0a',
  },
  events: {
    id: 'events',
    label: 'Events',
    shortLabel: 'Events',
    accentHex: '#854d0e',
    accentSoftHex: '#e6c27a',
    fontClass: 'font-[family-name:var(--font-events)]',
    solidPillClass: 'bg-[#854d0e] text-white shadow-sm dark:bg-[#a16207] dark:text-white',
    canvasBgClass: 'bg-[#fcfaf4] dark:bg-[#16130b]',
    sidebarBgClass: 'bg-[#f5f0e4] dark:bg-[#1d180e]',
    headerBandClass: 'bg-gradient-to-r from-[#854d0e] to-[#6b3d0a] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#854d0e] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#854d0e] text-white hover:bg-[#6b3d0b] dark:bg-[#a16207] dark:hover:bg-[#b8730c]',
    mobilePillBgClass: 'bg-[#854d0e]/14 dark:bg-[#854d0e]/42',
    mobilePillTextClass: 'text-[#854d0e] dark:text-[#fde68a]',
    logoFrom: '#92610a',
    logoTo: '#422006',
  },
  summary: {
    id: 'summary',
    label: 'Summary',
    shortLabel: 'Brief',
    accentHex: '#2e2252',
    accentSoftHex: '#c4b5fd',
    fontClass: 'font-display',
    solidPillClass: 'bg-[#2e2252] text-white shadow-sm dark:bg-[#3f2f70] dark:text-white',
    canvasBgClass: 'bg-[#f7f6fb] dark:bg-[#0f0d16]',
    sidebarBgClass: 'bg-[#efedf7] dark:bg-[#14111f]',
    headerBandClass: 'bg-gradient-to-r from-[#2e2252] to-[#21183c] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#2e2252] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#2e2252] text-white hover:bg-[#241a42] dark:bg-[#46347c] dark:hover:bg-[#554096]',
    mobilePillBgClass: 'bg-[#2e2252]/14 dark:bg-[#2e2252]/50',
    mobilePillTextClass: 'text-[#2e2252] dark:text-[#ddd6fe]',
    logoFrom: '#2e2252',
    logoTo: '#161029',
  },
  time: {
    id: 'time',
    label: 'Smart Notes',
    shortLabel: 'Smart',
    accentHex: '#5c3a21',
    accentSoftHex: '#d4a882',
    fontClass: 'font-[family-name:var(--font-time)]',
    solidPillClass: 'bg-[#5c3a21] text-white shadow-sm dark:bg-[#754a2b] dark:text-white',
    canvasBgClass: 'bg-[#faf7f4] dark:bg-[#14100d]',
    sidebarBgClass: 'bg-[#f2ece6] dark:bg-[#1b1511]',
    headerBandClass: 'bg-gradient-to-r from-[#5c3a21] to-[#462b18] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#5c3a21] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#5c3a21] text-white hover:bg-[#472c19] dark:bg-[#754a2b] dark:hover:bg-[#8c5a35]',
    mobilePillBgClass: 'bg-[#5c3a21]/12 dark:bg-[#5c3a21]/45',
    mobilePillTextClass: 'text-[#5c3a21] dark:text-[#e7ccb3]',
    logoFrom: '#5c3a21',
    logoTo: '#29170b',
  },
  scratchbook: {
    id: 'scratchbook',
    label: 'Scratchbook',
    shortLabel: 'Notes',
    accentHex: '#6b1d3a',
    accentSoftHex: '#df9db6',
    fontClass: 'font-[family-name:var(--font-comic)]',
    solidPillClass: 'bg-[#6b1d3a] text-white shadow-sm dark:bg-[#88254a] dark:text-white',
    canvasBgClass: 'bg-[#faf7f8] dark:bg-[#140e11]',
    sidebarBgClass: 'bg-[#f3ecee] dark:bg-[#1b1216]',
    headerBandClass: 'bg-gradient-to-r from-[#6b1d3a] to-[#52152c] text-white shadow-sm',
    headerBtnClass: 'bg-white text-[#6b1d3a] hover:bg-white/90 shadow-xs',
    ctaClass: 'bg-[#6b1d3a] text-white hover:bg-[#54162d] dark:bg-[#88254a] dark:hover:bg-[#9e2c57]',
    mobilePillBgClass: 'bg-[#6b1d3a]/12 dark:bg-[#6b1d3a]/42',
    mobilePillTextClass: 'text-[#6b1d3a] dark:text-[#f5c2d4]',
    logoFrom: '#6b1d3a',
    logoTo: '#2e0b18',
  },
};
