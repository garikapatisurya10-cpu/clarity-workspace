import { useEffect, useMemo, useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn, parseISODate, toISODate, todayISO } from '@/lib/utils';

interface DatePickerProps {
  value: string | null; // YYYY-MM-DD or null/""
  onChange: (nextISO: string | null) => void;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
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
];

function formatDisplayDate(iso: string | null): string {
  if (!iso) return '';
  const d = parseISODate(iso);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  clearable = true,
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const today = todayISO();

  const initialRef = useMemo(
    () => (value ? parseISODate(value) : parseISODate(today)),
    [value, today],
  );
  const [viewYear, setViewYear] = useState(initialRef.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialRef.getMonth());

  useEffect(() => {
    if (open) {
      const ref = value ? parseISODate(value) : parseISODate(today);
      setViewYear(ref.getFullYear());
      setViewMonth(ref.getMonth());
    }
  }, [open, value, today]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      cells.push({ iso: toISODate(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ iso: toISODate(d), day, inMonth: true });
    }
    while (cells.length < 42) {
      const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
      const d = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({ iso: toISODate(d), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectISO = (iso: string | null) => {
    onChange(iso);
    setOpen(false);
  };

  const tomorrowISO = () => {
    const d = parseISODate(today);
    d.setDate(d.getDate() + 1);
    return toISODate(d);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <div className={cn('relative flex items-center', className)}>
        <PopoverPrimitive.Trigger asChild>
          <button
            type="button"
            className={cn(
              'flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 text-xs font-semibold shadow-2xs transition-all duration-150 hover:border-ring/70 hover:bg-accent/35 focus:outline-none focus:ring-2 focus:ring-ring/50 cursor-pointer',
              value ? 'text-foreground' : 'text-muted-foreground',
              clearable && value ? 'pr-8' : '',
            )}
          >
            <span className="truncate">{value ? formatDisplayDate(value) : placeholder}</span>
            {!(clearable && value) && (
              <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            )}
          </button>
        </PopoverPrimitive.Trigger>

        {clearable && value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            aria-label="Clear date"
            title="Clear date"
            className="absolute right-2 flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="clarity-select-content z-[70] w-[276px] rounded-2xl border border-border bg-popover p-3.5 text-popover-foreground shadow-2xl ring-1 ring-black/5 dark:ring-white/10 focus:outline-none"
        >
          {/* Month / Year Navigation Header */}
          <div className="mb-3 flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-xs font-bold tracking-tight text-foreground">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((w) => (
              <span key={w} className="py-1 text-[10px] font-bold text-muted-foreground">
                {w}
              </span>
            ))}
          </div>

          {/* 6x7 Day Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((cell) => {
              const selected = value === cell.iso;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => selectISO(cell.iso)}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-all cursor-pointer',
                    selected
                      ? 'bg-primary font-bold text-primary-foreground shadow-xs'
                      : cell.inMonth
                        ? 'text-foreground hover:bg-accent'
                        : 'text-muted-foreground/45 hover:bg-accent/50',
                    isToday && !selected && 'ring-1 ring-foreground/45 font-bold',
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts Footer */}
          <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-border/80 pt-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => selectISO(today)}
                className="rounded-lg bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground transition-colors hover:bg-accent cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => selectISO(tomorrowISO())}
                className="rounded-lg bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground transition-colors hover:bg-accent cursor-pointer"
              >
                Tomorrow
              </button>
            </div>
            {clearable && value && (
              <button
                type="button"
                onClick={() => selectISO(null)}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
