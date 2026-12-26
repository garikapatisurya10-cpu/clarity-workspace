import { useEffect, useState } from 'react';
import { Check, Copy, Eraser } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { parseTimeConversion } from '@/lib/timeConversion';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { cn } from '@/lib/utils';

const DEFAULT_EXAMPLE = '9AM CST to EST\n9AM IST to NewYork';

interface TimeConversionPadProps {
  compact?: boolean;
}

export function TimeConversionPad({ compact = false }: TimeConversionPadProps) {
  const { activeSpace } = usePreferences();
  const storageKey = activeSpace === 'work' ? 'clarity-time-pad-work' : 'clarity-time-pad';

  const [text, setText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved !== null ? saved : DEFAULT_EXAMPLE;
    } catch {
      return DEFAULT_EXAMPLE;
    }
  });
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setText(saved !== null ? saved : DEFAULT_EXAMPLE);
    } catch {
      setText(DEFAULT_EXAMPLE);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, text);
    } catch {
      // ignore storage errors
    }
  }, [storageKey, text]);

  const lines = text.split('\n');
  const results = lines.map((line) => parseTimeConversion(line));

  const copyResult = async (index: number, summary: string) => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedIndex(index);
      toast.success(`Copied ${summary}`);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs',
        compact ? 'min-h-[300px]' : 'min-h-[380px]',
      )}
    >
      {/* Subtle top bar */}
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-2 text-[11px] text-muted-foreground">
        <span>Type naturally — one conversion per line</span>
        {text.trim().length > 0 && (
          <button
            type="button"
            onClick={() => setText('')}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Eraser className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {/* Antinote-style live split surface: left typing, right instant inline output */}
      <div className="relative flex flex-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          placeholder={'9AM CST to EST\n9AM IST to NewYork\n3:30pm London to Tokyo\nnow in San Francisco'}
          className={cn(
            'w-full flex-1 resize-none bg-transparent font-sans text-foreground placeholder:text-muted-foreground/45 focus:outline-none',
            compact
              ? 'p-3.5 pr-[148px] text-[13px] leading-[2.15]'
              : 'p-4 pr-[150px] text-[13.5px] leading-[2.15] sm:p-5 sm:pr-[240px] sm:text-[15px] sm:leading-[2.2]',
          )}
        />

        {/* Live inline output column aligned line-by-line */}
        <div
          aria-hidden="false"
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 flex flex-col items-end overflow-hidden',
            compact ? 'w-[144px] p-3.5 pl-2' : 'w-[146px] p-4 pl-2 sm:w-[240px] sm:p-5 sm:pl-3',
          )}
        >
          {results.map((res, idx) => (
            <div
              key={idx}
              className={cn(
                'flex w-full items-center justify-end',
                compact ? 'h-[28px]' : 'h-[29px] sm:h-[33px]',
              )}
            >
              <AnimatePresence mode="wait">
                {res && (
                  <motion.button
                    key={res.summary}
                    type="button"
                    initial={{ opacity: 0, x: 4 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    onClick={() => copyResult(idx, res.summary)}
                    title={`Click to copy (${res.targetZoneLabel})`}
                    className={cn(
                      'pointer-events-auto inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border/80 bg-secondary/75 px-2 py-0.5 text-foreground shadow-2xs transition-colors hover:bg-accent cursor-pointer',
                      compact ? 'text-[11px]' : 'text-xs',
                    )}
                  >
                    <span className="whitespace-nowrap font-semibold tabular-nums">{res.formattedTime}</span>
                    {!compact && res.targetZoneShort && (
                      <span className="hidden text-[10px] text-muted-foreground sm:inline">
                        {res.targetZoneShort}
                      </span>
                    )}
                    {res.dayShiftLabel && (
                      <span className="rounded bg-amber-500/15 px-1 text-[9px] font-medium text-amber-700 dark:text-amber-300">
                        {res.dayShift === 1 ? '+1d' : '-1d'}
                      </span>
                    )}
                    {copiedIndex === idx ? (
                      <Check className="h-3 w-3 shrink-0 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3 shrink-0 text-muted-foreground/70" />
                    )}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>

      {/* Subtle hint footer */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/70 bg-muted/25 px-5 py-2.5 text-[11px] text-muted-foreground">
          <span>Examples:</span>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            9AM CST to EST
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            9AM IST to NewYork
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            14:30 London to Tokyo
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            now in San Francisco
          </code>
        </div>
      )}
    </div>
  );
}
