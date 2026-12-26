import { useState } from 'react';
import { ChevronDown, Palette, Shuffle } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { COVER_ART_PRESETS, getCoverArt, getRandomCoverId } from '@/lib/coverArt';
import { cn } from '@/lib/utils';

export function CoverArtSurface({
  coverId,
  fallbackSeed,
  className,
}: {
  coverId?: string;
  fallbackSeed?: string;
  className?: string;
}) {
  const art = getCoverArt(coverId, fallbackSeed);

  return (
    <div
      className={cn('relative overflow-hidden select-none', className)}
      style={{ background: art.background }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 240 120"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <circle cx="48" cy="24" r="56" fill={art.orbA} />
        <circle cx="198" cy="102" r="68" fill={art.orbB} />
        <path
          d="M-20 96 Q 90 54, 260 88"
          fill="none"
          stroke={art.accentLine}
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

export function CoverArtPicker({
  value,
  onChange,
  defaultExpanded = false,
}: {
  value: string;
  onChange: (nextId: string) => void;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const current = getCoverArt(value);

  return (
    <div className="rounded-xl border border-border bg-muted/25">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-accent/40 cursor-pointer rounded-xl"
      >
        <div className="flex items-center gap-2.5">
          <CoverArtSurface
            coverId={value}
            className="h-5 w-8 shrink-0 rounded-md ring-1 ring-black/10 dark:ring-white/10"
          />
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Palette className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Cover artwork</span>
            <span className="font-normal text-muted-foreground">· {current.name}</span>
          </div>
        </div>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-muted-foreground transition-transform duration-200',
            expanded && 'rotate-180',
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="space-y-2.5 border-t border-border/70 px-3.5 pb-3.5 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Choose a minimal theme
                </span>
                <button
                  type="button"
                  onClick={() => onChange(getRandomCoverId())}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                >
                  <Shuffle className="h-3 w-3" />
                  Random
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {COVER_ART_PRESETS.map((preset) => {
                  const selected = preset.id === value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChange(preset.id)}
                      title={preset.name}
                      className={cn(
                        'relative h-7 overflow-hidden rounded-lg transition-all cursor-pointer',
                        selected
                          ? 'scale-[1.04] ring-2 ring-foreground ring-offset-2 ring-offset-card'
                          : 'opacity-85 hover:opacity-100',
                      )}
                    >
                      <CoverArtSurface coverId={preset.id} className="h-full w-full" />
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
