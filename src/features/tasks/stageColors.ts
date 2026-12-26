export interface StageColorToken {
  key: string;
  label: string;
  dotClass: string;
  barClass: string;
  badgeClass: string;
}

export const STAGE_COLORS: StageColorToken[] = [
  {
    key: 'zinc',
    label: 'Neutral',
    dotClass: 'bg-zinc-500 dark:bg-zinc-400',
    barClass: 'bg-zinc-400/70 dark:bg-zinc-500/70',
    badgeClass: 'bg-zinc-500/12 text-zinc-700 dark:text-zinc-300',
  },
  {
    key: 'blue',
    label: 'Blue',
    dotClass: 'bg-blue-500',
    barClass: 'bg-blue-500/80',
    badgeClass: 'bg-blue-500/12 text-blue-700 dark:text-blue-300',
  },
  {
    key: 'amber',
    label: 'Amber',
    dotClass: 'bg-amber-500',
    barClass: 'bg-amber-500/80',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  {
    key: 'emerald',
    label: 'Green',
    dotClass: 'bg-emerald-500',
    barClass: 'bg-emerald-500/80',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  {
    key: 'violet',
    label: 'Violet',
    dotClass: 'bg-violet-500',
    barClass: 'bg-violet-500/80',
    badgeClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
  },
  {
    key: 'rose',
    label: 'Rose',
    dotClass: 'bg-rose-500',
    barClass: 'bg-rose-500/80',
    badgeClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
];

export function getStageColorToken(colorKey: string): StageColorToken {
  return STAGE_COLORS.find((c) => c.key === colorKey) ?? STAGE_COLORS[0];
}

export function getStageDotClass(colorKey: string): string {
  return getStageColorToken(colorKey).dotClass;
}
