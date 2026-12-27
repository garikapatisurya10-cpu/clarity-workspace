import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { CalendarEvent } from '@/types/models';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

function toIso(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevDate = new Date(year, month - 1, d);
    cells.push({
      iso: toIso(prevDate.getFullYear(), prevDate.getMonth(), d),
      day: d,
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: toIso(year, month, d),
      day: d,
      inCurrentMonth: true,
    });
  }

  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const nextDate = new Date(year, month + 1, d);
    cells.push({
      iso: toIso(nextDate.getFullYear(), nextDate.getMonth(), d),
      day: d,
      inCurrentMonth: false,
    });
  }

  return cells;
}

function formatRelativeDay(selectedIso: string, todayIso: string): string {
  if (selectedIso === todayIso) return 'Today';
  const [sy, sm, sd] = selectedIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const diffDays = Math.round(
    (Date.UTC(sy, sm - 1, sd) - Date.UTC(ty, tm - 1, td)) / 86_400_000,
  );
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 0) return `In ${diffDays}d`;
  return `${Math.abs(diffDays)}d ago`;
}

function formatFullSelected(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface CompactCalendarProps {
  events: CalendarEvent[];
}

export function CompactCalendar({ events }: CompactCalendarProps) {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayIso = toIso(currentYear, currentMonth, now.getDate());

  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(currentMonth);
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [slideDir, setSlideDir] = useState(1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const swipeAccumRef = useRef(0);
  const swipeTimerRef = useRef<number | null>(null);
  const lastSwipeRef = useRef(0);

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  // Index events by exact ISO and by recurring MM-DD so event dots show across any year
  const eventMap = useMemo(() => {
    const exact = new Map<string, CalendarEvent[]>();
    const yearly = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      if (!ev.date) continue;
      if (ev.recurrence === 'yearly') {
        const md = ev.date.slice(5, 10);
        const list = yearly.get(md) ?? [];
        list.push(ev);
        yearly.set(md, list);
      } else {
        const list = exact.get(ev.date) ?? [];
        list.push(ev);
        exact.set(ev.date, list);
      }
    }
    return { exact, yearly };
  }, [events]);

  const getEventsForIso = (iso: string): CalendarEvent[] => {
    const e1 = eventMap.exact.get(iso) ?? [];
    const e2 = eventMap.yearly.get(iso.slice(5, 10)) ?? [];
    return e2.length ? [...e1, ...e2] : e1;
  };

  const stepMonth = (delta: number) => {
    setSlideDir(delta >= 0 ? 1 : -1);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToYear = (targetYear: number) => {
    if (targetYear === viewYear) return;
    setSlideDir(targetYear > viewYear ? 1 : -1);
    setViewYear(targetYear);
  };

  const jumpToToday = () => {
    const curVal = viewYear * 12 + viewMonth;
    const todayVal = currentYear * 12 + currentMonth;
    setSlideDir(todayVal >= curVal ? 1 : -1);
    setViewYear(currentYear);
    setViewMonth(currentMonth);
    setSelectedIso(todayIso);
  };

  // Smooth two-finger horizontal swipe between months (light friction matching Scratchbook)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX > absY && absX > 1) {
        e.preventDefault();
        e.stopPropagation();
        const nowTs = Date.now();
        if (nowTs - lastSwipeRef.current < 420) return;

        swipeAccumRef.current += e.deltaX;
        if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
        swipeTimerRef.current = window.setTimeout(() => {
          swipeAccumRef.current = 0;
        }, 190);

        if (swipeAccumRef.current >= 48) {
          swipeAccumRef.current = 0;
          lastSwipeRef.current = nowTs;
          stepMonth(1);
        } else if (swipeAccumRef.current <= -48) {
          swipeAccumRef.current = 0;
          lastSwipeRef.current = nowTs;
          stepMonth(-1);
        }
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
    };
  }, [viewYear, viewMonth]);

  const isViewingLastYear = viewYear === currentYear - 1;
  const isViewingThisYear = viewYear === currentYear;
  const isViewingTodayMonth = viewYear === currentYear && viewMonth === currentMonth;

  const selectedEvents = getEventsForIso(selectedIso);
  const monthKey = `${viewYear}-${viewMonth}`;

  return (
    <div
      ref={containerRef}
      className="flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card/85 p-3 shadow-2xs"
    >
      {/* Top Month Navigation Header */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            title="Previous month"
            aria-label="Previous month"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1 overflow-hidden text-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={monthKey}
                initial={{ opacity: 0, x: slideDir * 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDir * 14 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="text-[14px] font-bold tracking-tight text-foreground tabular-nums"
              >
                {MONTH_NAMES[viewMonth]} {viewYear}
              </motion.div>
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => stepMonth(1)}
            title="Next month"
            aria-label="Next month"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Year Comparison Strip: Same Month Last Year / This Year / Today */}
        <div className="mt-2.5 flex items-center justify-between gap-1.5">
          <div className="inline-flex flex-1 items-center rounded-lg border border-border/75 bg-background/70 p-0.5 text-[10.5px] font-semibold">
            <button
              type="button"
              onClick={() => jumpToYear(currentYear - 1)}
              className={cn(
                'flex-1 rounded-md px-2 py-1 transition-all cursor-pointer tabular-nums',
                isViewingLastYear
                  ? 'bg-[#854d0e] text-white shadow-2xs dark:bg-[#a16207]'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              title={`Jump to ${MONTH_NAMES[viewMonth]} ${currentYear - 1}`}
            >
              {SHORT_MONTHS[viewMonth]} {currentYear - 1}
            </button>
            <button
              type="button"
              onClick={() => jumpToYear(currentYear)}
              className={cn(
                'flex-1 rounded-md px-2 py-1 transition-all cursor-pointer tabular-nums',
                isViewingThisYear
                  ? 'bg-[#854d0e] text-white shadow-2xs dark:bg-[#a16207]'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              title={`Jump to ${MONTH_NAMES[viewMonth]} ${currentYear}`}
            >
              {SHORT_MONTHS[viewMonth]} {currentYear}
            </button>
          </div>

          <button
            type="button"
            onClick={jumpToToday}
            disabled={isViewingTodayMonth && selectedIso === todayIso}
            title="Jump to Today"
            className="inline-flex h-[28px] shrink-0 items-center gap-1 rounded-lg border border-border/75 bg-background/80 px-2 text-[10.5px] font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Today</span>
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/75"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Animated 6-Row Month Grid */}
        <div className="mt-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={monthKey}
              initial={{ opacity: 0, x: slideDir * 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -slideDir * 18 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-7 gap-1"
            >
              {cells.map((cell) => {
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedIso;
                const dayEvents = getEventsForIso(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      setSelectedIso(cell.iso);
                      if (!cell.inCurrentMonth) {
                        const [y, m] = cell.iso.split('-').map(Number);
                        const targetVal = y * 12 + (m - 1);
                        const curVal = viewYear * 12 + viewMonth;
                        setSlideDir(targetVal >= curVal ? 1 : -1);
                        setViewYear(y);
                        setViewMonth(m - 1);
                      }
                    }}
                    className={cn(
                      'relative flex h-8 flex-col items-center justify-center rounded-lg text-[11.5px] tabular-nums transition-all cursor-pointer',
                      cell.inCurrentMonth
                        ? 'text-foreground hover:bg-accent/70'
                        : 'text-muted-foreground/35 hover:bg-accent/40',
                      isToday &&
                        'bg-[#854d0e] font-bold text-white shadow-2xs hover:bg-[#6b3d0a] dark:bg-[#c28222] dark:text-slate-950 dark:hover:bg-[#d4932f]',
                      isSelected &&
                        !isToday &&
                        'bg-[#854d0e]/12 font-semibold text-[#854d0e] ring-1 ring-[#854d0e]/55 dark:bg-[#e6c27a]/18 dark:text-[#fde68a] dark:ring-[#e6c27a]/60',
                    )}
                  >
                    <span>{cell.day}</span>
                    {dayEvents.length > 0 && (
                      <span
                        className={cn(
                          'absolute bottom-1 h-1 w-1 rounded-full',
                          isToday
                            ? 'bg-white dark:bg-slate-950'
                            : 'bg-[#854d0e] dark:bg-[#e6c27a]',
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Quiet Selected Date & Event Footer */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[10.5px]">
        <div className="flex min-w-0 items-center gap-1.5 text-foreground">
          <CalendarIcon className="h-3 w-3 shrink-0 text-[#854d0e] dark:text-[#e6c27a]" />
          <span className="truncate font-medium">{formatFullSelected(selectedIso)}</span>
          {selectedEvents.length > 0 && (
            <span className="truncate rounded-full bg-[#854d0e]/12 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#854d0e] dark:bg-[#e6c27a]/15 dark:text-[#fde68a]">
              {selectedEvents[0].title}
              {selectedEvents.length > 1 ? ` +${selectedEvents.length - 1}` : ''}
            </span>
          )}
        </div>
        <span className="shrink-0 font-medium text-muted-foreground tabular-nums">
          {formatRelativeDay(selectedIso, todayIso)}
        </span>
      </div>
    </div>
  );
}
