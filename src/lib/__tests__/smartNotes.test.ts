import { describe, expect, it } from 'vitest';
import { evaluateSmartNoteLine } from '../smartNotes';

describe('Smart Notes Evaluator', () => {
  // Reference date: Sunday, Dec 27, 2026
  const ref = new Date(2026, 11, 27, 12, 0, 0);

  it('converts country-to-country timezones like 9AM India to Germany', () => {
    const res = evaluateSmartNoteLine('9AM India to Germany', ref);
    expect(res).not.toBeNull();
    expect(res?.kind).toBe('time');
    if (res?.kind === 'time') {
      // Dec 27: IST is UTC+5:30, Germany (CET) is UTC+1:00 -> -4h30m -> 4:30 AM
      expect(res.label).toBe('4:30 AM');
      expect(res.time.targetZoneLabel).toBe('Germany');
    }
  });

  it('resolves date to weekday', () => {
    const res = evaluateSmartNoteLine('27 Dec 2026', ref);
    expect(res?.kind).toBe('date-to-day');
    expect(res?.label).toBe('Sunday');

    const iso = evaluateSmartNoteLine('2027-01-01', ref);
    expect(iso?.kind).toBe('date-to-day');
    expect(iso?.label).toBe('Friday');
  });

  it('resolves relative day names to dates', () => {
    const thu = evaluateSmartNoteLine('next thursday', ref);
    expect(thu?.kind).toBe('day-to-date');
    expect(thu?.label).toBe('Dec 31, 2026');

    const inDays = evaluateSmartNoteLine('in 10 days', ref);
    expect(inDays?.kind).toBe('day-to-date');
    expect(inDays?.label).toBe('Jan 6, 2027');
  });

  it('evaluates arithmetic, percentages, and natural word math', () => {
    expect(evaluateSmartNoteLine('250 * 1.18', ref)?.label).toBe('295');
    expect(evaluateSmartNoteLine('15% of 4800', ref)?.label).toBe('720');
    expect(evaluateSmartNoteLine('200 + 18%', ref)?.label).toBe('236');
    expect(evaluateSmartNoteLine('add 45 and 18', ref)?.label).toBe('63');
    expect(evaluateSmartNoteLine('multiply 12 by 8', ref)?.label).toBe('96');
    expect(evaluateSmartNoteLine('divide 100 by 4', ref)?.label).toBe('25');
    expect(evaluateSmartNoteLine('subtract 30 from 120', ref)?.label).toBe('90');
  });

  it('resolves month names to calendar results', () => {
    const jan = evaluateSmartNoteLine('January', ref);
    expect(jan?.kind).toBe('calendar');
    if (jan?.kind === 'calendar') {
      expect(jan.monthIndex).toBe(0);
      expect(jan.year).toBe(2026);
    }

    const feb = evaluateSmartNoteLine('Feb 2027', ref);
    expect(feb?.kind).toBe('calendar');
    if (feb?.kind === 'calendar') {
      expect(feb.monthIndex).toBe(1);
      expect(feb.year).toBe(2027);
    }
  });
});
