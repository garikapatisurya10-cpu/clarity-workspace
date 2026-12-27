import type { CalendarEvent } from '@/types/models';
import { diffDays, formatRelativeCountdown, parseISODate, toISODate, todayISO } from './utils';

export interface ResolvedEvent {
  event: CalendarEvent;
  nextDate: string;
  daysUntil: number;
  countdownLabel: string;
  isPast: boolean;
}

function clampDayOfMonth(year: number, monthIndex: number, day: number): Date {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return new Date(year, monthIndex, Math.min(day, lastDay));
}

export function getNextOccurrenceISO(
  event: CalendarEvent,
  referenceISO: string = todayISO(),
): string {
  if (event.recurrence === 'none') {
    return event.date;
  }

  const base = parseISODate(event.date);
  const ref = parseISODate(referenceISO);

  if (event.recurrence === 'yearly') {
    let candidate = clampDayOfMonth(ref.getFullYear(), base.getMonth(), base.getDate());
    if (toISODate(candidate) < referenceISO) {
      candidate = clampDayOfMonth(ref.getFullYear() + 1, base.getMonth(), base.getDate());
    }
    return toISODate(candidate);
  }

  // monthly
  let candidate = clampDayOfMonth(ref.getFullYear(), ref.getMonth(), base.getDate());
  if (toISODate(candidate) < referenceISO) {
    candidate = clampDayOfMonth(ref.getFullYear(), ref.getMonth() + 1, base.getDate());
  }
  return toISODate(candidate);
}

export function resolveEvents(
  events: CalendarEvent[],
  referenceISO: string = todayISO(),
): { upcoming: ResolvedEvent[]; past: ResolvedEvent[] } {
  const upcoming: ResolvedEvent[] = [];
  const past: ResolvedEvent[] = [];

  for (const event of events) {
    const nextDate = getNextOccurrenceISO(event, referenceISO);
    const days = diffDays(referenceISO, nextDate);
    const { label } = formatRelativeCountdown(nextDate, referenceISO);
    const isCompletedOneTime = event.recurrence === 'none' && Boolean(event.completed);
    const resolved: ResolvedEvent = {
      event,
      nextDate,
      daysUntil: days,
      countdownLabel: isCompletedOneTime ? 'Completed' : label,
      isPast: days < 0 || isCompletedOneTime,
    };

    if (days < 0 || isCompletedOneTime) {
      past.push(resolved);
    } else {
      upcoming.push(resolved);
    }
  }

  upcoming.sort((a, b) => a.daysUntil - b.daysUntil || a.event.title.localeCompare(b.event.title));
  past.sort((a, b) => b.daysUntil - a.daysUntil);

  return { upcoming, past };
}
