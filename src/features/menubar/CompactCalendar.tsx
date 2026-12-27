import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Flag,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { CalendarEvent, Milestone } from '@/types/models';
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
  milestones?: Milestone[];
}

export function CompactCalendar({ events, milestones = [] }: CompactCalendarProps) {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayIso = toIso(currentYear, currentMonth, now.getDate());

  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(currentMonth);
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const [slideDir, setSlideDir] = useState(1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const swipeAccumRef = useRef(0);
  const swipeResetRef = useRef<number | null>(null);
  const gestureLockedRef = useRef(false);
  const lastEventTsRef = useRef(0);

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  // Index events by exact ISO and recurring MM-DD so event dots show across any year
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

  const milestoneMap = useMemo(() => {
    const map = new Map<string, Milestone[]>();
    for (const ms of milestones) {
      if (!ms.targetDate) continue;
      const list = map.get(ms.targetDate) ?? [];
      list.push(ms);
      map.set(ms.targetDate, list);
    }
    return map;
  }, [milestones]);

  const getEventsForIso = (iso: string): CalendarEvent[] => {
    const e1 = eventMap.exact.get(iso) ?? [];
    const e2 = eventMap.yearly.get(iso.slice(5, 10)) ?? [];
    return e2.length ? [...e1, ...e2] : e1;
  };

  const getMilestonesForIso = (iso: string): Milestone[] => {
    return milestoneMap.get(iso) ?? [];
  };

  const stepMonth = (delta: number) => {
    setSlideDir(delta >= 0 ? 1 : -1);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const stepYear = (delta: number) => {
    setSlideDir(delta >= 0 ? 1 : -1);
    setViewYear((y) => y + delta);
  };

  const jumpToToday = () => {
    const curVal = viewYear * 12 + viewMonth;
    const todayVal = currentYear * 12 + currentMonth;
    setSlideDir(todayVal >= curVal ? 1 : -1);
    setViewYear(currentYear);
    setViewMonth(currentMonth);
    setSelectedIso(todayIso);
  };

  // Momentum-locked horizontal swipe: 1 trackpad gesture = strictly 1 month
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
        // Reset gesture lock only after trackpad momentum has paused (> 240ms gap)
        if (nowTs - lastEventTsRef.current > 240) {
          gestureLockedRef.current = false;
          swipeAccumRef.current = 0;
        }
        lastEventTsRef.current = nowTs;

        if (swipeResetRef.current) window.clearTimeout(swipeResetRef.current);
        swipeResetRef.current = window.setTimeout(() => {
          gestureLockedRef.current = false;
          swipeAccumRef.current = 0;
        }, 260);

        if (gestureLockedRef.current) return;

        swipeAccumRef.current += e.deltaX;
        if (swipeAccumRef.current >= 72) {
          swipeAccumRef.current = 0;
          gestureLockedRef.current = true;
          stepMonth(1);
        } else if (swipeAccumRef.current <= -72) {
          swipeAccumRef.current = 0;
          gestureLockedRef.current = true;
          stepMonth(-1);
        }
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (swipeResetRef.current) window.clearTimeout(swipeResetRef.current);
    };
  }, [viewYear, viewMonth]);

  const isViewingTodayMonth = viewYear === currentYear && viewMonth === currentMonth;
  const activeIso = hoveredIso ?? selectedIso;
  const activeEvents = getEventsForIso(activeIso);
  const activeMilestones = getMilestonesForIso(activeIso);
  const monthKey = `${viewYear}-${viewMonth}`;

  return (
    <div
      ref={containerRef}
      className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-card/85 shadow-2xs"
    >
      {/* Clean Single-Row Header: << Prev Year | < Prev Month | Month Year | > Next Month | >> Next Year */}
      <div className="flex items-center justify-between gap-1 border-b border-border/60 bg-card/55 px-2.5 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepYear(-1)}
            title={`Previous year (${MONTH_NAMES[viewMonth]} ${viewYear - 1})`}
            aria-label="Previous year"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer"
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            title="Previous month"
            aria-label="Previous month"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-w-0 flex-1 overflow-hidden text-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={monthKey}
              initial={{ opacity: 0, x: slideDir * 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -slideDir * 14 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="text-[13.5px] font-bold tracking-tight text-foreground tabular-nums"
            >
              {MONTH_NAMES[viewMonth]} {viewYear}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepMonth(1)}
            title="Next month"
            aria-label="Next month"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepYear(1)}
            title={`Next year (${MONTH_NAMES[viewMonth]} ${viewYear + 1})`}
            aria-label="Next year"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 cursor-pointer"
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Calendar Body */}
      <div className="flex flex-1 flex-col justify-center px-3 py-2">
        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/75"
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
                const dayMilestones = getMilestonesForIso(cell.iso);
                const tooltipParts = [
                  ...dayEvents.map((e) => `Event: ${e.title}`),
                  ...dayMilestones.map((m) => `Milestone: ${m.title}`),
                ];
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    title={tooltipParts.length ? tooltipParts.join(' · ') : undefined}
                    onMouseEnter={() => {
                      if (dayEvents.length > 0 || dayMilestones.length > 0) {
                        setHoveredIso(cell.iso);
                      }
                    }}
                    onMouseLeave={() => {
                      setHoveredIso((cur) => (cur === cell.iso ? null : cur));
                    }}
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
                      'relative flex h-9 flex-col items-center justify-center rounded-lg text-[12px] tabular-nums transition-all cursor-pointer',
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
                    {(dayEvents.length > 0 || dayMilestones.length > 0) && (
                      <span className="absolute bottom-1 flex items-center gap-0.5">
                        {dayEvents.length > 0 && (
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              isToday
                                ? 'bg-white dark:bg-slate-950'
                                : 'bg-[#d99b38] dark:bg-[#fde68a]',
                            )}
                          />
                        )}
                        {dayMilestones.length > 0 && (
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rotate-45 rounded-[1px]',
                              isToday
                                ? 'bg-rose-200 dark:bg-rose-950'
                                : 'bg-[#b91c1c] dark:bg-[#f87171]',
                            )}
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Quiet Selected/Hovered Date, Event & Milestone Peek Footer */}
      <div className="flex flex-col gap-1 border-t border-border/50 bg-card/45 px-3 py-1.5 text-[10.5px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 text-foreground">
            <CalendarIcon className="h-3 w-3 shrink-0 text-[#854d0e] dark:text-[#e6c27a]" />
            <span className="truncate font-medium">{formatFullSelected(activeIso)}</span>
          </div>
          {!isViewingTodayMonth || selectedIso !== todayIso ? (
            <button
              type="button"
              onClick={jumpToToday}
              className="shrink-0 rounded-md bg-[#854d0e]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#854d0e] transition-colors hover:bg-[#854d0e]/22 dark:bg-[#e6c27a]/15 dark:text-[#fde68a] cursor-pointer"
            >
              Today
            </button>
          ) : (
            <span className="shrink-0 font-medium text-muted-foreground tabular-nums">
              {formatRelativeDay(activeIso, todayIso)}
            </span>
          )}
        </div>
        {(activeEvents.length > 0 || activeMilestones.length > 0) && (
          <div className="flex flex-wrap items-center gap-1">
            {activeEvents.slice(0, 2).map((ev) => (
              <span
                key={ev.id}
                className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-full bg-[#854d0e]/12 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#854d0e] dark:bg-[#e6c27a]/15 dark:text-[#fde68a]"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#d99b38] dark:bg-[#fde68a]" />
                <span className="truncate">{ev.title}</span>
              </span>
            ))}
            {activeMilestones.slice(0, 2).map((ms) => (
              <span
                key={ms.id}
                className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-full bg-[#7f1d1d]/12 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#991b1b] dark:bg-[#f87171]/15 dark:text-[#fca5a5]"
              >
                <Flag className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{ms.title}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
