import { cn } from '@/lib/utils';

interface IconProps {
  className?: string;
  active?: boolean;
  /** Renders crisp white/translucent emblem for solid colored pills and header bands */
  inverted?: boolean;
}

/** Home — Architectural pitched-roof hearth emblem */
export function HomeIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <path
        d="M3.5 10.8L12 3.8L20.5 10.8V19C20.5 19.83 19.83 20.5 19 20.5H5C4.17 20.5 3.5 19.83 3.5 19V10.8Z"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/20 stroke-current'
            : active
              ? 'fill-slate-800/18 stroke-slate-800 dark:fill-slate-200/20 dark:stroke-slate-100'
              : 'fill-slate-700/8 stroke-slate-600 dark:fill-slate-400/10 dark:stroke-slate-400',
        )}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect
        x="9.5"
        y="13.5"
        width="5"
        height="7"
        rx="1.2"
        className={cn(
          inverted
            ? 'fill-current/25 stroke-current'
            : active
              ? 'fill-slate-800/30 stroke-slate-800 dark:fill-slate-200/30 dark:stroke-slate-100'
              : 'stroke-slate-600 dark:stroke-slate-400',
        )}
        strokeWidth="1.6"
      />
    </svg>
  );
}

/** Tasks — Structured clipboard / checklist card emblem (Dark Navy Blue) */
export function TasksIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <rect
        x="4.5"
        y="4.5"
        width="15"
        height="16.5"
        rx="3.2"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/20 stroke-white'
            : active
              ? 'fill-[#1e3a8a]/22 stroke-[#1e3a8a] dark:fill-[#93b4f8]/24 dark:stroke-[#93b4f8]'
              : 'fill-[#1e3a8a]/10 stroke-[#1e3a8a]/85 dark:fill-[#93b4f8]/10 dark:stroke-[#93b4f8]/80',
        )}
        strokeWidth="1.8"
      />
      <rect
        x="8.5"
        y="2.5"
        width="7"
        height="3.5"
        rx="1.2"
        className={cn(
          inverted
            ? 'fill-white'
            : active
              ? 'fill-[#1e3a8a] dark:fill-[#93b4f8]'
              : 'fill-[#1e3a8a]/85 dark:fill-[#93b4f8]/80',
        )}
      />
      <path
        d="M8.2 12.6L10.6 15L15.8 9.8"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#1e3a8a] dark:stroke-[#bfdbfe]'
              : 'stroke-[#1e3a8a]/85 dark:stroke-[#93b4f8]/80',
        )}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Habits — Botanical sprouting leaf growth emblem (Dark Forest Green) */
export function HabitsIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <path
        d="M12 19.5V11C12 6.8 15.2 4 19.8 4C19.8 8.8 17 12.2 12.4 12.2"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/25 stroke-white'
            : active
              ? 'fill-[#14532d]/26 stroke-[#14532d] dark:fill-[#86c9a0]/26 dark:stroke-[#86c9a0]'
              : 'fill-[#14532d]/12 stroke-[#14532d]/85 dark:fill-[#86c9a0]/12 dark:stroke-[#86c9a0]/80',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 14.8C12 11.4 9.2 9 4.8 9C4.8 12.8 7.2 15.2 11.4 15.2"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/18 stroke-white'
            : active
              ? 'fill-[#14532d]/18 stroke-[#14532d] dark:fill-[#86c9a0]/18 dark:stroke-[#86c9a0]'
              : 'fill-[#14532d]/8 stroke-[#14532d]/80 dark:fill-[#86c9a0]/8 dark:stroke-[#86c9a0]/75',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 19.8H15.5"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#14532d] dark:stroke-[#86c9a0]'
              : 'stroke-[#14532d]/80 dark:stroke-[#86c9a0]/80',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Milestones — Mountain summit peak with planted flag emblem (Dark Crimson Red) */
export function MilestonesIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <path
        d="M3 19.5L10.5 8.5L14.5 14L17 10.8L21 19.5H3Z"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/22 stroke-white'
            : active
              ? 'fill-[#7f1d1d]/24 stroke-[#7f1d1d] dark:fill-[#fca5a5]/24 dark:stroke-[#fca5a5]'
              : 'fill-[#7f1d1d]/10 stroke-[#7f1d1d]/85 dark:fill-[#fca5a5]/10 dark:stroke-[#fca5a5]/80',
        )}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 8.5V3.5L14.8 5L10.5 6.5"
        className={cn(
          inverted
            ? 'fill-white/40 stroke-white'
            : active
              ? 'fill-[#7f1d1d]/40 stroke-[#7f1d1d] dark:fill-[#fca5a5]/40 dark:stroke-[#fca5a5]'
              : 'fill-[#7f1d1d]/20 stroke-[#7f1d1d]/85 dark:fill-[#fca5a5]/20 dark:stroke-[#fca5a5]/80',
        )}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Events — Desk calendar tear-off page with star highlight (Antique Gold) */
export function EventsIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <rect
        x="3.5"
        y="5"
        width="17"
        height="15.5"
        rx="3.5"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/20 stroke-white'
            : active
              ? 'fill-[#92610a]/22 stroke-[#854d0e] dark:fill-[#e6c27a]/24 dark:stroke-[#e6c27a]'
              : 'fill-[#92610a]/10 stroke-[#854d0e]/85 dark:fill-[#e6c27a]/10 dark:stroke-[#e6c27a]/80',
        )}
        strokeWidth="1.8"
      />
      <path
        d="M3.5 9.5H20.5M8 3.2V6.2M16 3.2V6.2"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#854d0e] dark:stroke-[#e6c27a]'
              : 'stroke-[#854d0e]/85 dark:stroke-[#e6c27a]/80',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M12 12L12.95 14L15 14.3L13.5 15.7L13.85 17.8L12 16.8L10.15 17.8L10.5 15.7L9 14.3L11.05 14L12 12Z"
        className={cn(
          inverted
            ? 'fill-white'
            : active
              ? 'fill-[#854d0e] dark:fill-[#fde68a]'
              : 'fill-[#854d0e]/85 dark:fill-[#e6c27a]/80',
        )}
      />
    </svg>
  );
}

/** Summary — Editorial morning brief newspaper/digest page (Deep Midnight Indigo) */
export function SummaryIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="3.5"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/20 stroke-white'
            : active
              ? 'fill-[#2e2252]/22 stroke-[#2e2252] dark:fill-[#c4b5fd]/22 dark:stroke-[#c4b5fd]'
              : 'fill-[#2e2252]/10 stroke-[#2e2252]/85 dark:fill-[#c4b5fd]/10 dark:stroke-[#c4b5fd]/80',
        )}
        strokeWidth="1.8"
      />
      <path
        d="M7.5 8.5H16.5M7.5 12H16.5M7.5 15.5H12.5"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#2e2252] dark:stroke-[#ddd6fe]'
              : 'stroke-[#2e2252]/85 dark:stroke-[#c4b5fd]/80',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Time — Classic horology pocket-watch dial with crown (Rich Espresso Brown) */
export function TimeIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <path
        d="M9.5 2.8H14.5M12 2.8V5"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#5c3a21] dark:stroke-[#d4a882]'
              : 'stroke-[#5c3a21]/85 dark:stroke-[#d4a882]/80',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle
        cx="12"
        cy="13"
        r="7.8"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/20 stroke-white'
            : active
              ? 'fill-[#5c3a21]/22 stroke-[#5c3a21] dark:fill-[#d4a882]/22 dark:stroke-[#d4a882]'
              : 'fill-[#5c3a21]/10 stroke-[#5c3a21]/85 dark:fill-[#d4a882]/10 dark:stroke-[#d4a882]/80',
        )}
        strokeWidth="1.8"
      />
      <path
        d="M12 9V13L14.8 14.8"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#5c3a21] dark:stroke-[#e7ccb3]'
              : 'stroke-[#5c3a21]/85 dark:stroke-[#d4a882]/80',
        )}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Scratchbook — Classic fountain-pen nib emblem (Deep Wine Ink) */
export function ScratchbookIcon({ className, active, inverted }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn('h-4 w-4 shrink-0', className)}>
      <path
        d="M14.5 3.5L20.5 9.5L13 17L5 19L7 11L14.5 3.5Z"
        className={cn(
          'transition-colors',
          inverted
            ? 'fill-white/22 stroke-white'
            : active
              ? 'fill-[#6b1d3a]/24 stroke-[#6b1d3a] dark:fill-[#e9a8bf]/24 dark:stroke-[#e9a8bf]'
              : 'fill-[#6b1d3a]/10 stroke-[#6b1d3a]/85 dark:fill-[#e9a8bf]/10 dark:stroke-[#e9a8bf]/80',
        )}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M5 19L11.2 12.8"
        className={cn(
          inverted
            ? 'stroke-white'
            : active
              ? 'stroke-[#6b1d3a] dark:stroke-[#f5c2d4]'
              : 'stroke-[#6b1d3a]/85 dark:stroke-[#e9a8bf]/80',
        )}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle
        cx="12.2"
        cy="11.8"
        r="1.3"
        className={cn(
          inverted
            ? 'fill-white'
            : active
              ? 'fill-[#6b1d3a] dark:fill-[#f5c2d4]'
              : 'fill-[#6b1d3a]/85 dark:fill-[#e9a8bf]/80',
        )}
      />
    </svg>
  );
}
