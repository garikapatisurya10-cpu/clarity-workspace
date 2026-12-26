import { useId } from 'react';
import { cn } from '@/lib/utils';
import type { AppSection } from '@/types/models';
import { SECTION_THEMES } from '@/lib/sectionThemes';

export function ClarityLogoMark({
  className,
  section = 'home',
}: {
  className?: string;
  section?: AppSection;
}) {
  const uid = useId();
  const bgId = `cl-bg-${uid}`;
  const accentId = `cl-accent-${uid}`;
  const theme = SECTION_THEMES[section];

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-7 w-7 shrink-0 transition-transform duration-300', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={theme.logoFrom} />
          <stop offset="55%" stopColor="#18181b" />
          <stop offset="100%" stopColor={theme.logoTo} />
        </linearGradient>
        <linearGradient id={accentId} x1="10" y1="9" x2="31" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#f4f4f5" />
          <stop offset="100%" stopColor={theme.accentSoftHex} />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${bgId})`} />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <circle
        cx="20"
        cy="20"
        r="11.2"
        stroke={`url(#${accentId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="53 18"
        transform="rotate(-35 20 20)"
      />
      <path
        d="M20 13.4L22.15 17.85L26.6 20L22.15 22.15L20 26.6L17.85 22.15L13.4 20L17.85 17.85L20 13.4Z"
        fill={`url(#${accentId})`}
      />
    </svg>
  );
}

export function ClarityBrand({
  collapsed = false,
  size = 'default',
  section = 'home',
}: {
  collapsed?: boolean;
  size?: 'default' | 'sm';
  section?: AppSection;
}) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <ClarityLogoMark
        section={section}
        className={size === 'sm' ? 'h-5.5 w-5.5 rounded-md' : 'h-7 w-7'}
      />
      {!collapsed && (
        <span
          className={cn(
            'font-display truncate font-extrabold tracking-[-0.03em] text-foreground',
            size === 'sm' ? 'text-[14px]' : 'text-[17px]',
          )}
        >
          Clarity
        </span>
      )}
    </div>
  );
}
