import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, Check, Copy, Eraser, Loader2, Sparkles } from 'lucide-react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { toast } from 'sonner';
import { askLocalLlm, evaluateSmartNoteLine, type SmartNoteResult } from '@/lib/smartNotes';
import { ocrMacClipboardImage, ocrPastedImageBlob } from '@/lib/noteOcr';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { cn } from '@/lib/utils';

const DEFAULT_EXAMPLE =
  '9AM India to Germany\nnext thursday\n15% of 4800\nJanuary';

interface TimeConversionPadProps {
  compact?: boolean;
  autoFocus?: boolean;
}

function MiniMonthCalendar({ year, monthIndex }: { year: number; monthIndex: number }) {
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
    <div className="w-[236px] space-y-2 p-3">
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
                'bg-[#5c3a21] font-bold text-white dark:bg-[#8c5a35]',
            )}
          >
            {day ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TimeConversionPad({ compact = false, autoFocus = false }: TimeConversionPadProps) {
  const { activeSpace, preferences } = usePreferences();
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
  const [llmAnswers, setLlmAnswers] = useState<Record<string, string>>({});
  const [llmLoadingLine, setLlmLoadingLine] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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

  useEffect(() => {
    if (autoFocus) {
      window.setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [autoFocus]);

  const lines = useMemo(() => text.split('\n'), [text]);
  const results = useMemo(() => lines.map((line) => evaluateSmartNoteLine(line)), [lines]);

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

  const runLlmForLine = async (rawLine: string) => {
    const trimmed = rawLine.trim();
    if (!trimmed || llmLoadingLine === trimmed) return;
    setLlmLoadingLine(trimmed);
    try {
      const answer = await askLocalLlm(
        trimmed,
        preferences.localLlmEndpoint,
        preferences.localLlmModel,
      );
      setLlmAnswers((prev) => ({ ...prev, [trimmed]: answer }));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Local LLM unreachable. Start LM Studio or Ollama server.';
      toast.error(msg);
    } finally {
      setLlmLoadingLine(null);
    }
  };

  const insertAtCursor = (inserted: string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => (prev ? `${prev}\n${inserted}` : inserted));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const next = el.value.slice(0, start) + inserted + el.value.slice(end);
    setText(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + inserted.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    const plain = e.clipboardData?.getData('text/plain') ?? '';

    if (imageItem || !plain) {
      e.preventDefault();
      const toastId = toast.loading('Reading text from image...');
      try {
        let extracted = await ocrMacClipboardImage();
        if (!extracted && imageItem) {
          const blob = imageItem.getAsFile();
          if (blob) extracted = await ocrPastedImageBlob(blob);
        }
        if (extracted) {
          insertAtCursor(extracted);
          toast.success('Extracted text from image', { id: toastId });
        } else {
          toast.dismiss(toastId);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : typeof err === 'string'
              ? err
              : 'Could not read text from image';
        toast.error(msg, { id: toastId });
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!preferences.localAiEnabled) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      const el = e.currentTarget;
      const before = el.value.slice(0, el.selectionStart);
      const lineIdx = before.split('\n').length - 1;
      const currentLine = lines[lineIdx] ?? '';
      if (!results[lineIdx] && currentLine.trim()) {
        void runLlmForLine(currentLine);
      }
    }
  };

  const renderResultPill = (res: SmartNoteResult, idx: number) => {
    if (res.kind === 'calendar') {
      return (
        <PopoverPrimitive.Root key={`cal-${res.year}-${res.monthIndex}`}>
          <PopoverPrimitive.Trigger asChild>
            <button
              type="button"
              title={`Open ${res.monthLabel} calendar`}
              className={cn(
                'pointer-events-auto inline-flex h-[20px] max-w-full items-center gap-1 rounded-md border border-border/80 bg-secondary/80 px-2 text-foreground shadow-2xs transition-colors hover:bg-accent cursor-pointer',
                compact ? 'text-[10.5px]' : 'text-[11px]',
              )}
            >
              <CalendarIcon className="h-2.5 w-2.5 shrink-0 text-[#5c3a21] dark:text-[#d4a882]" />
              <span className="truncate font-semibold">{res.monthLabel}</span>
            </button>
          </PopoverPrimitive.Trigger>
          <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
              align="end"
              sideOffset={6}
              collisionPadding={12}
              className="clarity-select-content z-50 rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl ring-1 ring-black/8 dark:ring-white/10"
            >
              <MiniMonthCalendar year={res.year} monthIndex={res.monthIndex} />
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
      );
    }

    return (
      <button
        key={`${res.kind}-${res.copyText}`}
        type="button"
        onClick={() => copyResult(idx, res.copyText)}
        title={`Click to copy (${res.copyText})`}
        className={cn(
          'pointer-events-auto inline-flex h-[20px] max-w-full items-center gap-1 rounded-md border border-border/80 bg-secondary/75 px-2 text-foreground shadow-2xs transition-colors hover:bg-accent cursor-pointer',
          compact ? 'text-[10.5px]' : 'text-[11px]',
        )}
      >
        <span className="truncate font-semibold tabular-nums">{res.label}</span>
        {!compact && res.secondary && (
          <span className="hidden truncate text-[10px] text-muted-foreground sm:inline">
            {res.secondary}
          </span>
        )}
        {res.kind === 'time' && res.badge && (
          <span className="rounded bg-amber-500/15 px-1 text-[9px] font-medium text-amber-700 dark:text-amber-300">
            {res.badge}
          </span>
        )}
        {copiedIndex === idx ? (
          <Check className="h-2.5 w-2.5 shrink-0 text-emerald-500" />
        ) : (
          <Copy className="h-2.5 w-2.5 shrink-0 text-muted-foreground/70" />
        )}
      </button>
    );
  };

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xs',
        compact ? 'min-h-[300px]' : 'min-h-[400px]',
      )}
    >
      {/* Subtle top bar */}
      <div className="flex items-center justify-between border-b border-border/70 px-3.5 py-2 text-[11px] text-muted-foreground">
        <span className="truncate">
          {preferences.localAiEnabled ? (
            <>
              Time, dates, math, months · end with <code className="font-mono">?</code> or{' '}
              <code className="font-mono">⌘↵</code> for Local AI
            </>
          ) : (
            'Time zones, dates, relative days, math, and month calendars'
          )}
        </span>
        {text.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              setText('');
              setLlmAnswers({});
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Eraser className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {/* Antinote-style live split surface: crisp normal-height caret + 60fps inline results */}
      <div className="relative flex flex-1">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={(e) => void handlePaste(e)}
          spellCheck={false}
          placeholder={
            '9AM India to Germany\n27 Dec 2026\nnext thursday\n15% of 4800\nJanuary\nWhat is the capital of Brazil?'
          }
          className={cn(
            'w-full flex-1 resize-none bg-transparent font-sans text-foreground placeholder:text-muted-foreground/45 focus:outline-none',
            compact
              ? 'p-3.5 pr-[156px] text-[13px] leading-[22px]'
              : 'p-4 pr-[164px] text-[14.5px] leading-[24px] sm:p-5 sm:pr-[252px]',
          )}
        />

        {/* Live inline output column aligned 1:1 with each line */}
        <div
          aria-hidden="false"
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 flex flex-col items-end overflow-hidden',
            compact ? 'w-[152px] p-3.5 pl-2' : 'w-[160px] p-4 pl-2 sm:w-[248px] sm:p-5 sm:pl-3',
          )}
        >
          {results.map((res, idx) => {
            const rawLine = lines[idx]?.trim() ?? '';
            const llmAnswer = preferences.localAiEnabled && rawLine ? llmAnswers[rawLine] : undefined;
            const isQuestion =
              preferences.localAiEnabled && !res && rawLine.length > 2 && rawLine.endsWith('?');
            const isLoading = preferences.localAiEnabled && llmLoadingLine === rawLine;

            return (
              <div
                key={idx}
                className={cn(
                  'flex w-full items-center justify-end',
                  compact ? 'h-[22px]' : 'h-[24px]',
                )}
              >
                {res ? (
                  renderResultPill(res, idx)
                ) : llmAnswer ? (
                  <PopoverPrimitive.Root>
                    <PopoverPrimitive.Trigger asChild>
                      <button
                        type="button"
                        className={cn(
                          'pointer-events-auto inline-flex h-[20px] max-w-full items-center gap-1 rounded-md border border-[#5c3a21]/30 bg-[#5c3a21]/10 px-2 text-foreground shadow-2xs transition-colors hover:bg-[#5c3a21]/18 dark:border-[#d4a882]/30 dark:bg-[#5c3a21]/30 cursor-pointer',
                          compact ? 'text-[10.5px]' : 'text-[11px]',
                        )}
                        title="Click to read or copy AI answer"
                      >
                        <Sparkles className="h-2.5 w-2.5 shrink-0 text-[#5c3a21] dark:text-[#d4a882]" />
                        <span className="truncate font-medium">{llmAnswer}</span>
                      </button>
                    </PopoverPrimitive.Trigger>
                    <PopoverPrimitive.Portal>
                      <PopoverPrimitive.Content
                        align="end"
                        sideOffset={6}
                        collisionPadding={12}
                        className="clarity-select-content z-50 w-72 space-y-2 rounded-2xl border border-border bg-popover p-3.5 text-xs text-popover-foreground shadow-2xl"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#5c3a21] dark:text-[#d4a882]">
                            <Sparkles className="h-3 w-3" />
                            Local AI
                          </span>
                          <button
                            type="button"
                            onClick={() => copyResult(idx, llmAnswer)}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                            Copy
                          </button>
                        </div>
                        <p className="leading-relaxed text-foreground">{llmAnswer}</p>
                      </PopoverPrimitive.Content>
                    </PopoverPrimitive.Portal>
                  </PopoverPrimitive.Root>
                ) : isQuestion || isLoading ? (
                  <button
                    type="button"
                    onClick={() => void runLlmForLine(rawLine)}
                    disabled={isLoading}
                    title="Ask Local LLM (LM Studio / Ollama)"
                    className="pointer-events-auto inline-flex h-[20px] items-center gap-1 rounded-md border border-border/80 bg-secondary/70 px-2 text-[10.5px] font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
                  >
                    {isLoading ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-2.5 w-2.5 text-[#5c3a21] dark:text-[#d4a882]" />
                    )}
                    <span>{isLoading ? 'Thinking...' : 'Ask AI'}</span>
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Subtle hint footer */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 bg-muted/25 px-5 py-2.5 text-[11px] text-muted-foreground">
          <span>Try:</span>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            9AM India to Germany
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            27 Dec 2026
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            next thursday
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            15% of 4800
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            multiply 12 by 8
          </code>
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            January
          </code>
        </div>
      )}
    </div>
  );
}
