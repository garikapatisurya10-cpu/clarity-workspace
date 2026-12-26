import type { Habit, HabitLog } from '@/types/models';
import { parseISODate, toISODate, todayISO } from './utils';

export type HabitStatus = 'success' | 'in-progress' | 'on-track' | 'at-limit' | 'exceeded';

export interface HabitEvaluation {
  periodCount: number;
  target: number;
  periodLabel: string;
  status: HabitStatus;
  progressRatio: number; // 0..1
}

/**
 * Returns [startISO, endISO] inclusive for the period containing referenceISO.
 * Weeks start on Monday.
 */
export function getHabitPeriodRange(
  unit: Habit['frequencyUnit'],
  referenceISO: string = todayISO(),
): { startISO: string; endISO: string; label: string } {
  const ref = parseISODate(referenceISO);

  if (unit === 'daily') {
    return { startISO: referenceISO, endISO: referenceISO, label: 'today' };
  }

  if (unit === 'weekly') {
    const day = ref.getDay(); // 0=Sun..6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + diffToMonday);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { startISO: toISODate(start), endISO: toISODate(end), label: 'this week' };
  }

  // monthly
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
  const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
  return { startISO: toISODate(start), endISO: toISODate(end), label: 'this month' };
}

export function evaluateHabit(
  habit: Habit,
  logs: HabitLog[],
  referenceISO: string = todayISO(),
): HabitEvaluation {
  const { startISO, endISO, label } = getHabitPeriodRange(habit.frequencyUnit, referenceISO);
  const periodCount = logs
    .filter((l) => l.habitId === habit.id && l.date >= startISO && l.date <= endISO)
    .reduce((sum, l) => sum + l.count, 0);

  const target = Math.max(habit.polarity === 'bad' ? 0 : 1, habit.targetCount);

  if (habit.polarity === 'good') {
    const status: HabitStatus = periodCount >= target ? 'success' : 'in-progress';
    const progressRatio = target > 0 ? Math.min(1, periodCount / target) : 1;
    return { periodCount, target, periodLabel: label, status, progressRatio };
  }

  // Bad habit: doing it MORE than targetCount is bad
  let status: HabitStatus = 'on-track';
  if (periodCount > target) {
    status = 'exceeded';
  } else if (target > 0 && periodCount === target) {
    status = 'at-limit';
  }
  const progressRatio = target > 0 ? Math.min(1, periodCount / target) : periodCount > 0 ? 1 : 0;
  return { periodCount, target, periodLabel: label, status, progressRatio };
}

export function getLastNDays(n: number, referenceISO: string = todayISO()): Array<{
  iso: string;
  weekdayShort: string;
  dayNum: number;
  isToday: boolean;
}> {
  const ref = parseISODate(referenceISO);
  const result = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - i);
    const iso = toISODate(d);
    result.push({
      iso,
      weekdayShort: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      dayNum: d.getDate(),
      isToday: iso === referenceISO,
    });
  }
  return result;
}

export function formatFrequencyRule(habit: Habit): string {
  const unit =
    habit.frequencyUnit === 'daily'
      ? 'day'
      : habit.frequencyUnit === 'weekly'
        ? 'week'
        : 'month';
  if (habit.polarity === 'bad') {
    if (habit.targetCount === 0) return `Avoid · 0 / ${unit}`;
    return `Max ${habit.targetCount}× / ${unit}`;
  }
  if (habit.frequencyUnit === 'daily' && habit.targetCount === 1) return 'Daily';
  return `${habit.targetCount}× / ${unit}`;
}

export interface HabitDayPoint {
  iso: string;
  weekdayShort: string;
  dayNum: number;
  isToday: boolean;
  count: number;
  onTrack: boolean;
}

export interface Habit14DayAnalytics {
  days: HabitDayPoint[];
  activeDays: number;
  onTrackDays: number;
  totalLogs: number;
  consistencyPct: number;
  currentStreak: number;
  maxDailyCount: number;
}

export function computeHabit14DayAnalytics(
  habit: Habit,
  logs: HabitLog[],
  referenceISO: string = todayISO(),
): Habit14DayAnalytics {
  const last14 = getLastNDays(14, referenceISO);
  const logMap = new Map<string, number>();
  for (const l of logs) {
    if (l.habitId === habit.id) {
      logMap.set(l.date, (logMap.get(l.date) ?? 0) + l.count);
    }
  }

  const dailyLimit =
    habit.frequencyUnit === 'daily' ? Math.max(0, habit.targetCount) : 0;

  const days: HabitDayPoint[] = last14.map((d) => {
    const count = logMap.get(d.iso) ?? 0;
    const onTrack =
      habit.polarity === 'good'
        ? count > 0
        : habit.frequencyUnit === 'daily'
          ? count <= dailyLimit
          : count === 0;
    return { ...d, count, onTrack };
  });

  const activeDays = days.filter((d) => d.count > 0).length;
  const onTrackDays = days.filter((d) => d.onTrack).length;
  const totalLogs = days.reduce((s, d) => s + d.count, 0);
  const consistencyPct = Math.round((onTrackDays / 14) * 100);
  const maxDailyCount = Math.max(1, ...days.map((d) => d.count));

  // Current streak counting backwards from today (if today isn't logged yet for good habit, allow yesterday)
  let currentStreak = 0;
  let startIdx = days.length - 1;
  if (habit.polarity === 'good' && !days[startIdx].onTrack) {
    startIdx -= 1;
  }
  for (let i = startIdx; i >= 0; i--) {
    if (days[i].onTrack) currentStreak += 1;
    else break;
  }

  return {
    days,
    activeDays,
    onTrackDays,
    totalLogs,
    consistencyPct,
    currentStreak,
    maxDailyCount,
  };
}
