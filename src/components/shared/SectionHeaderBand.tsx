import React from 'react';
import { cn } from '@/lib/utils';

interface SectionHeaderBandProps {
  colorFrom: string;
  colorTo: string;
  title: string;
  subtitle: string;
  fontClass: string;
  icon: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Option B Bold Solid Color Header Band with Option 2 Organic Bristle Wave (780ms)
 * GPU-accelerated left-to-right paint stroke with zero layout shift.
 */
export function SectionHeaderBand({
  colorFrom,
  colorTo,
  title,
  subtitle,
  fontClass,
  icon,
  actions,
  className,
}: SectionHeaderBandProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl px-5 py-4 text-white shadow-sm sm:px-6 sm:py-5',
        className,
      )}
      style={{ backgroundColor: `${colorFrom}22` }}
    >
      {/* Organic Bristle Wave Paint Layer */}
      <div
        aria-hidden="true"
        className="clarity-bristle-wave pointer-events-none absolute inset-y-0 left-0 flex"
        style={{ width: 'calc(100% + 56px)' }}
      >
        <div
          className="h-full flex-1"
          style={{ background: `linear-gradient(90deg, ${colorFrom}, ${colorTo})` }}
        />
        <svg
          viewBox="0 0 56 100"
          preserveAspectRatio="none"
          className="-ml-px h-full w-14 shrink-0"
        >
          <path
            d="M0,0 L20,0 C42,14 14,30 38,48 C52,60 16,78 40,100 L0,100 Z"
            fill={colorTo}
          />
        </svg>
      </div>

      {/* Foreground Content — stacks cleanly on mobile (<640px), locked single row on desktop */}
      <div className="clarity-band-content relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <h1
              className={cn(
                fontClass,
                'text-2xl font-bold leading-tight tracking-[-0.02em] text-white sm:text-[26px]',
              )}
            >
              {title}
            </h1>
            <p className="mt-0.5 text-xs leading-snug text-white/80">{subtitle}</p>
          </div>
        </div>

        {actions && <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">{actions}</div>}
      </div>
    </div>
  );
}
