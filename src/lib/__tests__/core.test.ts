import { describe, expect, it } from 'vitest';
import { parseTimeConversion } from '../timeConversion';
import { computeHabit14DayAnalytics, evaluateHabit } from '../habits';
import { getNextOccurrenceISO, resolveEvents } from '../events';
import { COVER_ART_PRESETS, getCoverArt, getRandomCoverId } from '../coverArt';
import { extractPlainText, sanitizeNoteHtml } from '../sanitizeHtml';
import type { CalendarEvent, Habit, HabitLog } from '@/types/models';

describe('parseTimeConversion', () => {
  // Fixed winter date (no DST in US/EU): Jan 15, 2026
  const winterRef = new Date('2026-01-15T12:00:00Z');

  it('converts 9AM CST to EST accurately', () => {
    const res = parseTimeConversion('9AM CST to EST', winterRef);
    expect(res).not.toBeNull();
    expect(res!.formattedTime).toBe('10:00 AM');
    expect(res!.dayShift).toBe(0);
  });

  it('converts 9AM IST to NewYork accurately (previous day in winter)', () => {
    // 9:00 AM IST (UTC+5:30) = 03:30 UTC = 10:30 PM EST (UTC-5) previous day
    const res = parseTimeConversion('9AM IST to NewYork', winterRef);
    expect(res).not.toBeNull();
    expect(res!.formattedTime).toBe('10:30 PM');
    expect(res!.dayShift).toBe(-1);
    expect(res!.dayShiftLabel).toBe('Yesterday');
  });

  it('converts 11pm PST to IST with next-day rollover', () => {
    // 11:00 PM PST (UTC-8) = 07:00 UTC next day = 12:30 PM IST next day
    const res = parseTimeConversion('11pm PST to IST', winterRef);
    expect(res).not.toBeNull();
    expect(res!.formattedTime).toBe('12:30 PM');
    expect(res!.dayShift).toBe(1);
    expect(res!.dayShiftLabel).toBe('Tomorrow');
  });

  it('handles "now in Tokyo"', () => {
    const res = parseTimeConversion('now in Tokyo', winterRef);
    expect(res).not.toBeNull();
    expect(res!.targetZoneLabel).toBe('Tokyo');
    expect(res!.formattedTime).toBe('9:00 PM');
  });

  it('returns null for normal text lines', () => {
    expect(parseTimeConversion('Buy groceries tomorrow', winterRef)).toBeNull();
    expect(parseTimeConversion('', winterRef)).toBeNull();
  });
});

describe('evaluateHabit', () => {
  const goodWeekly: Habit = {
    id: 'h1',
    title: 'Workout',
    description: '',
    polarity: 'good',
    targetCount: 3,
    frequencyUnit: 'weekly',
    milestoneId: null,
    createdAt: '2026-01-01T00:00:00Z',
  };

  const badWeekly: Habit = {
    id: 'h2',
    title: 'Junk food',
    description: '',
    polarity: 'bad',
    targetCount: 1,
    frequencyUnit: 'weekly',
    milestoneId: null,
    createdAt: '2026-01-01T00:00:00Z',
  };

  it('marks good weekly habit as success when count >= target', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-01-12', count: 1 },
      { id: '2', habitId: 'h1', date: '2026-01-14', count: 2 },
    ];
    const evalRes = evaluateHabit(goodWeekly, logs, '2026-01-15');
    expect(evalRes.periodCount).toBe(3);
    expect(evalRes.status).toBe('success');
  });

  it('flags bad habit as at-limit at 1 and exceeded at 2', () => {
    const atLimit = evaluateHabit(
      badWeekly,
      [{ id: '1', habitId: 'h2', date: '2026-01-14', count: 1 }],
      '2026-01-15',
    );
    expect(atLimit.status).toBe('at-limit');

    const exceeded = evaluateHabit(
      badWeekly,
      [{ id: '1', habitId: 'h2', date: '2026-01-14', count: 2 }],
      '2026-01-15',
    );
    expect(exceeded.status).toBe('exceeded');
  });

  it('computes 14-day habit analytics (rate, active days, streak)', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-01-13', count: 1 },
      { id: '2', habitId: 'h1', date: '2026-01-14', count: 2 },
      { id: '3', habitId: 'h1', date: '2026-01-15', count: 1 },
    ];
    const analytics = computeHabit14DayAnalytics(goodWeekly, logs, '2026-01-15');
    expect(analytics.days).toHaveLength(14);
    expect(analytics.activeDays).toBe(3);
    expect(analytics.totalLogs).toBe(4);
    expect(analytics.currentStreak).toBe(3);
    expect(analytics.consistencyPct).toBe(Math.round((3 / 14) * 100));
  });
});

describe('events recurrence', () => {
  it('rolls yearly events forward when date has passed this year', () => {
    const bday: CalendarEvent = {
      id: 'e1',
      title: 'Birthday',
      date: '1995-01-10',
      recurrence: 'yearly',
      notes: '',
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(getNextOccurrenceISO(bday, '2026-01-15')).toBe('2027-01-10');
    expect(getNextOccurrenceISO(bday, '2026-01-05')).toBe('2026-01-10');
  });

  it('splits upcoming and past one-time events cleanly', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Past trip', date: '2026-01-02', recurrence: 'none', notes: '', createdAt: '' },
      { id: '2', title: 'Dentist', date: '2026-01-20', recurrence: 'none', notes: '', createdAt: '' },
    ];
    const { upcoming, past } = resolveEvents(events, '2026-01-15');
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].event.title).toBe('Dentist');
    expect(past).toHaveLength(1);
    expect(past[0].event.title).toBe('Past trip');
  });
});

describe('coverArt presets', () => {
  it('returns valid preset for random ID and deterministic fallback for seed', () => {
    const id = getRandomCoverId();
    expect(COVER_ART_PRESETS.some((p) => p.id === id)).toBe(true);
    expect(getCoverArt(undefined, 'seed-1').id).toBe(getCoverArt(undefined, 'seed-1').id);
  });
});

describe('sanitizeNoteHtml', () => {
  it('strips unsafe tags/scripts cleanly in non-DOM fallback', () => {
    expect(sanitizeNoteHtml('<script>alert(1)</script>Hello')).toContain('Hello');
    expect(extractPlainText('<b>Bold</b> and <i>Italic</i>')).toBe('Bold and Italic');
  });
});
