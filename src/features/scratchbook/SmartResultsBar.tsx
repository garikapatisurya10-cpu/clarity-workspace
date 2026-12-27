import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Check, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { toast } from 'sonner';
import { evaluateSmartNoteLine, type SmartNoteResult } from '@/lib/smartNotes';
import { extractNoteLines } from '@/lib/sanitizeHtml';
import { cn } from '@/lib/utils';

interface ResolvedLine {
  key: string;
  source: string;
  result: SmartNoteResult;
}

function MiniMonthPopover({ year, monthIndex }: { year: number; monthIndex: number }) {
  const firstDow = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === monthIndex;
  const todayDate = today.getDate();

  const cells: Array<number | null> = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const monthTitle = new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="w-[228px] space-y-2 p-3">
      <div className="flex items-center justify-between">
        <span className="font-display text-xs font-bold text-foreground">{monthTitle}</span>
        <span className="text-[10px] font-medium text-muted-foreground">{daysInMonth}d</span>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-muted-foreground">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <span key={d} className="py-0.5">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] tabular-nums">
        {cells.map((day, i) => (
          <span
            key={i}
            className={cn(
              'flex h-6 items-center justify-center rounded-md',
              day === null && 'invisible',
              day !== null && 'text-foreground/85',
              isCurrentMonth &&
                day === todayDate &&
                'bg-[#6b1d3a] font-bold text-white dark:bg-[#88254a]',
            )}
          >
            {day ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}

interface SmartResultsBarProps {
  html: string;
  compact?: boolean;
}

/**
 * Automatically surfaces ready-to-copy Smart Note outputs (time zones, dates,
 * relative days, math, and month calendars) as soon as any line in Scratchbook matches.
 * Zero extra clicks required; completely hidden when no line is actionable.
 */
export function SmartResultsBar({ html, compact = false }: SmartResultsBarProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const items = useMemo<ResolvedLine[]>(() => {
    const lines = extractNoteLines(html);
    const out: ResolvedLine[] = [];
    lines.forEach((line, idx) => {
      if (!line) return;
      const res = evaluateSmartNoteLine(line);
      if (res) {
        out.push({ key: `${idx}-${line}`, source: line, result: res });
      }
    });
    return out;
  }, [html]);

  const copyValue = async (key: string, summary: string) => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedKey(key);
      toast.success(`Copied ${summary}`);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 1400);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  return (
    <AnimatePresence initial={false}>
      {items.length > 0 && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Live smart note results"
          className="overflow-hidden border-t border-border/60 bg-card/65 backdrop-blur-xs"
        >
          <div
            className={cn(
              'flex flex-col gap-1 overflow-y-auto',
              compact ? 'max-h-[96px] px-2.5 py-1.5' : 'max-h-[136px] px-4 py-2 sm:px-6',
            )}
          >
            {items.map(({ key, source, result }) => {
              const isCopied = copiedKey === key;

              if (result.kind === 'calendar') {
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="truncate text-muted-foreground">{source}</span>
                    <PopoverPrimitive.Root>
                      <PopoverPrimitive.Trigger asChild>
                        <button
                          type="button"
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#6b1d3a]/25 bg-[#6b1d3a]/10 px-2 py-0.5 font-semibold text-foreground transition-colors hover:bg-[#6b1d3a]/18 dark:border-[#f5c2d4]/25 dark:bg-[#88254a]/25 cursor-pointer"
                        >
                          <CalendarIcon className="h-3 w-3 text-[#6b1d3a] dark:text-[#f5c2d4]" />
                          <span className="tabular-nums">{result.monthLabel}</span>
                        </button>
                      </PopoverPrimitive.Trigger>
                      <PopoverPrimitive.Portal>
                        <PopoverPrimitive.Content
                          align="end"
                          sideOffset={6}
                          collisionPadding={12}
                          className="clarity-select-content z-50 rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl"
                        >
                          <MiniMonthPopover year={result.year} monthIndex={result.monthIndex} />
                        </PopoverPrimitive.Content>
                      </PopoverPrimitive.Portal>
                    </PopoverPrimitive.Root>
                  </div>
                );
              }

              const displayValue = result.secondary
                ? `${result.label} ${result.secondary}`
                : result.label;
              const badge = result.kind === 'time' ? result.badge ?? null : null;

              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="truncate text-muted-foreground">{source}</span>
                  <button
                    type="button"
                    onClick={() => void copyValue(key, result.copyText)}
                    title={`Click to copy ${result.copyText}`}
                    className="group inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border/80 bg-background/85 px-2 py-0.5 font-semibold text-foreground shadow-2xs transition-colors hover:border-[#6b1d3a]/40 hover:bg-accent cursor-pointer tabular-nums"
                  >
                    <span>{displayValue}</span>
                    {badge && (
                      <span className="rounded bg-[#6b1d3a]/12 px-1 py-px text-[9.5px] font-semibold text-[#6b1d3a] dark:bg-[#88254a]/35 dark:text-[#f5c2d4]">
                        {badge}
                      </span>
                    )}
                    {isCopied ? (
                      <Check className="h-2.5 w-2.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-2.5 w-2.5 text-muted-foreground/70 transition-colors group-hover:text-foreground" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
