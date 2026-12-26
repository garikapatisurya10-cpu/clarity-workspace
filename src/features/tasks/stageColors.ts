export interface StageColorToken {
  key: string;
  label: string;
  dotClass: string;
  barClass: string;
  badgeClass: string;
  /** Subtle grounded column surface for Kanban */
  columnBgClass: string;
  /** Colorful grounded gradient for Kanban cards ONLY (never used on List view) */
  cardGradientClass: string;
}

export const STAGE_COLORS: StageColorToken[] = [
  {
    key: 'navy',
    label: 'Dark Navy',
    dotClass: 'bg-[#1e3a8a] dark:bg-[#60a5fa]',
    barClass: 'bg-[#1e3a8a] dark:bg-[#3b82f6]',
    badgeClass: 'bg-[#1e3a8a]/12 text-[#1e3a8a] dark:bg-[#1e3a8a]/40 dark:text-[#bfdbfe]',
    columnBgClass: 'bg-[#eef3fb]/80 border-[#1e3a8a]/15 dark:bg-[#10182b]/70 dark:border-[#3b82f6]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#f5f8ff] to-[#e6eeff] border-[#1e3a8a]/20 hover:border-[#1e3a8a]/45 dark:from-[#162038] dark:via-[#141d33] dark:to-[#1a2747] dark:border-[#60a5fa]/25',
  },
  {
    key: 'gold',
    label: 'Antique Gold',
    dotClass: 'bg-[#854d0e] dark:bg-[#fbbf24]',
    barClass: 'bg-[#92610a] dark:bg-[#d97706]',
    badgeClass: 'bg-[#854d0e]/12 text-[#854d0e] dark:bg-[#854d0e]/40 dark:text-[#fde68a]',
    columnBgClass: 'bg-[#faf6ea]/85 border-[#854d0e]/18 dark:bg-[#1f190d]/70 dark:border-[#d97706]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#fdfaf0] to-[#f7eccd] border-[#854d0e]/22 hover:border-[#854d0e]/45 dark:from-[#261f10] dark:via-[#211b0e] dark:to-[#2e2411] dark:border-[#fbbf24]/25',
  },
  {
    key: 'forest',
    label: 'Forest Green',
    dotClass: 'bg-[#14532d] dark:bg-[#4ade80]',
    barClass: 'bg-[#14532d] dark:bg-[#22c55e]',
    badgeClass: 'bg-[#14532d]/12 text-[#14532d] dark:bg-[#14532d]/42 dark:text-[#bbf7d0]',
    columnBgClass: 'bg-[#eef7f1]/85 border-[#14532d]/15 dark:bg-[#0e1c14]/70 dark:border-[#22c55e]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#f3fbf6] to-[#dff3e6] border-[#14532d]/20 hover:border-[#14532d]/45 dark:from-[#12261a] dark:via-[#102117] dark:to-[#163020] dark:border-[#4ade80]/25',
  },
  {
    key: 'crimson',
    label: 'Dark Crimson',
    dotClass: 'bg-[#7f1d1d] dark:bg-[#f87171]',
    barClass: 'bg-[#7f1d1d] dark:bg-[#ef4444]',
    badgeClass: 'bg-[#7f1d1d]/12 text-[#7f1d1d] dark:bg-[#7f1d1d]/42 dark:text-[#fecaca]',
    columnBgClass: 'bg-[#faf0f0]/85 border-[#7f1d1d]/15 dark:bg-[#211111]/70 dark:border-[#ef4444]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#fdf5f5] to-[#f7e2e2] border-[#7f1d1d]/20 hover:border-[#7f1d1d]/45 dark:from-[#291515] dark:via-[#231212] dark:to-[#331818] dark:border-[#f87171]/25',
  },
  {
    key: 'espresso',
    label: 'Espresso Brown',
    dotClass: 'bg-[#5c3a21] dark:bg-[#d4a882]',
    barClass: 'bg-[#5c3a21] dark:bg-[#b8845a]',
    badgeClass: 'bg-[#5c3a21]/12 text-[#5c3a21] dark:bg-[#5c3a21]/45 dark:text-[#e7ccb3]',
    columnBgClass: 'bg-[#f6f1ec]/85 border-[#5c3a21]/15 dark:bg-[#1c1510]/70 dark:border-[#b8845a]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#faf6f2] to-[#efe3d8] border-[#5c3a21]/20 hover:border-[#5c3a21]/45 dark:from-[#241b14] dark:via-[#1f1711] dark:to-[#2c2017] dark:border-[#d4a882]/25',
  },
  {
    key: 'wine',
    label: 'Deep Wine',
    dotClass: 'bg-[#6b1d3a] dark:bg-[#e9a8bf]',
    barClass: 'bg-[#6b1d3a] dark:bg-[#c0567e]',
    badgeClass: 'bg-[#6b1d3a]/12 text-[#6b1d3a] dark:bg-[#6b1d3a]/42 dark:text-[#f5c2d4]',
    columnBgClass: 'bg-[#f8eff2]/85 border-[#6b1d3a]/15 dark:bg-[#1f1117]/70 dark:border-[#c0567e]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#fcf4f7] to-[#f4e0e8] border-[#6b1d3a]/20 hover:border-[#6b1d3a]/45 dark:from-[#26141c] dark:via-[#211118] dark:to-[#301822] dark:border-[#e9a8bf]/25',
  },
  {
    key: 'teal',
    label: 'Deep Teal',
    dotClass: 'bg-[#115e59] dark:bg-[#5eead4]',
    barClass: 'bg-[#115e59] dark:bg-[#14b8a6]',
    badgeClass: 'bg-[#115e59]/12 text-[#115e59] dark:bg-[#115e59]/42 dark:text-[#ccfbf1]',
    columnBgClass: 'bg-[#edf7f6]/85 border-[#115e59]/15 dark:bg-[#0e1d1c]/70 dark:border-[#14b8a6]/20',
    cardGradientClass:
      'bg-gradient-to-br from-white via-[#f2fbfa] to-[#ddf2ef] border-[#115e59]/20 hover:border-[#115e59]/45 dark:from-[#122624] dark:via-[#0f211f] dark:to-[#16302d] dark:border-[#5eead4]/25',
  },
  {
    key: 'slate',
    label: 'Slate',
    dotClass: 'bg-slate-600 dark:bg-slate-400',
    barClass: 'bg-slate-600 dark:bg-slate-400',
    badgeClass: 'bg-slate-600/12 text-slate-700 dark:bg-slate-400/20 dark:text-slate-200',
    columnBgClass: 'bg-slate-100/75 border-slate-300/70 dark:bg-slate-900/50 dark:border-slate-700/60',
    cardGradientClass:
      'bg-gradient-to-br from-white via-slate-50 to-slate-100/90 border-slate-300/75 hover:border-slate-400 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/90 dark:border-slate-700',
  },
];

// Map legacy color keys cleanly so every default stage has a distinct grounded color
const LEGACY_MAP: Record<string, string> = {
  zinc: 'navy',
  blue: 'gold',
  amber: 'gold',
  emerald: 'forest',
  violet: 'wine',
  rose: 'crimson',
};

export function getNextDistinctStageColor(usedColors: string[]): string {
  const normalized = new Set(usedColors.map((c) => LEGACY_MAP[c] ?? c));
  const unused = STAGE_COLORS.find((c) => !normalized.has(c.key));
  return unused ? unused.key : STAGE_COLORS[usedColors.length % STAGE_COLORS.length].key;
}

export function getStageColorToken(colorKey: string): StageColorToken {
  const mapped = LEGACY_MAP[colorKey] ?? colorKey;
  return STAGE_COLORS.find((c) => c.key === mapped) ?? STAGE_COLORS[0];
}

export function getStageDotClass(colorKey: string): string {
  return getStageColorToken(colorKey).dotClass;
}
