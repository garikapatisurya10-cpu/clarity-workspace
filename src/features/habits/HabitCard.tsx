import { Check, Minus, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { useWorkspace } from '@/data/DataProvider';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { computeHabit14DayAnalytics, evaluateHabit, formatFrequencyRule, getLastNDays } from '@/lib/habits';
import { cn, todayISO } from '@/lib/utils';
import { CoverArtSurface } from '@/components/shared/CoverArt';
import type { Habit } from '@/types/models';

interface HabitCardProps {
  habit: Habit;
  milestoneTitle?: string;
  eventTitle?: string;
  onOpenDetails: () => void;
}

export function HabitCard({ habit, milestoneTitle, eventTitle, onOpenDetails }: HabitCardProps) {
  const { habitLogs, milestones, events, setHabitLogCount } = useWorkspace();
  const resolvedMilestoneTitle =
    milestoneTitle ?? (habit.milestoneId ? milestones.find((m) => m.id === habit.milestoneId)?.title : undefined);
  const resolvedEventId =
    habit.eventId ?? (habit.milestoneId ? milestones.find((m) => m.id === habit.milestoneId)?.eventId : undefined);
  const resolvedEventTitle =
    eventTitle ?? (resolvedEventId ? events.find((e) => e.id === resolvedEventId)?.title : undefined);
  const { triggerFeedback } = useFeedbackBurst();
  const today = todayISO();
  const days = getLastNDays(7, today);
  const evaluation = evaluateHabit(habit, habitLogs, today);
  const analytics14 = computeHabit14DayAnalytics(habit, habitLogs, today);

  const countForDate = (iso: string) =>
    habitLogs.find((l) => l.habitId === habit.id && l.date === iso)?.count ?? 0;

  const todayCount = countForDate(today);

  const adjustCount = async (e: React.MouseEvent, iso: string, delta: number) => {
    e.stopPropagation();
    const prev = countForDate(iso);
    const next = Math.max(0, prev + delta);
    await setHabitLogCount(habit.id, iso, next);
    if (iso === today && delta > 0) {
      if (habit.polarity === 'good') {
        const nextPeriodCount = evaluation.periodCount + delta;
        if (nextPeriodCount >= evaluation.target) {
          triggerFeedback({ kind: 'celebrate', color: '#14532d', label: 'Habit goal met!' });
        } else {
          triggerFeedback({ kind: 'celebrate', color: '#14532d', label: 'Great momentum!' });
        }
        toast.success(`Logged "${habit.title}"`, {
          action: {
            label: 'Undo',
            onClick: () => {
              void setHabitLogCount(habit.id, iso, prev);
            },
          },
        });
      } else {
        const nextPeriodCount = evaluation.periodCount + delta;
        const exceeded = nextPeriodCount > evaluation.target;
        triggerFeedback({
          mode: 'bad-habit',
          color: exceeded ? '#7f1d1d' : '#854d0e',
          label: exceeded ? "Don't Give Up — Reset Cleanly" : 'Mindful Check-In',
        });
        toast.warning(`Recorded "${habit.title}"`, {
          action: {
            label: 'Undo',
            onClick: () => {
              void setHabitLogCount(habit.id, iso, prev);
            },
          },
        });
      }
    }
  };

  const toggleDate = async (e: React.MouseEvent, iso: string) => {
    e.stopPropagation();
    const current = countForDate(iso);
    const next = current > 0 ? 0 : 1;
    await setHabitLogCount(habit.id, iso, next);
    if (next > 0) {
      if (habit.polarity === 'good') {
        triggerFeedback({ kind: 'celebrate', color: '#14532d', label: 'Habit logged!' });
      } else {
        triggerFeedback({ kind: 'notice', color: '#991b1b', label: 'Take notice' });
      }
    }
  };

  const statusBadge = () => {
    switch (evaluation.status) {
      case 'success':
        return <Badge variant="success">Completed</Badge>;
      case 'in-progress':
        return (
          <Badge variant="outline">
            {evaluation.periodCount}/{evaluation.target} {evaluation.periodLabel}
          </Badge>
        );
      case 'on-track':
        return <Badge variant="success">On track</Badge>;
      case 'at-limit':
        return <Badge variant="warning">At limit</Badge>;
      case 'exceeded':
        return <Badge variant="destructive">Exceeded</Badge>;
    }
  };

  const progressColor =
    evaluation.status === 'exceeded'
      ? 'bg-red-500'
      : evaluation.status === 'at-limit'
        ? 'bg-amber-500'
        : evaluation.status === 'success' || evaluation.status === 'on-track'
          ? 'bg-emerald-500'
          : 'bg-foreground/75';

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      role="button"
      tabIndex={0}
      onClick={onOpenDetails}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetails();
        }
      }}
      className="group rounded-2xl border border-border bg-card p-5 shadow-2xs transition-all duration-200 hover:-translate-y-[2px] hover:border-ring/60 hover:shadow-md hover:ring-1 hover:ring-foreground/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
    >
      {/* Card Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <CoverArtSurface
            coverId={habit.coverId}
            fallbackSeed={habit.id}
            className="h-11 w-11 shrink-0 rounded-2xl shadow-2xs ring-1 ring-black/5 dark:ring-white/10"
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-display truncate text-[16px] font-bold tracking-[-0.015em] text-foreground">
              {habit.title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="whitespace-nowrap font-medium">{formatFrequencyRule(habit)}</span>
              <span className="text-border">·</span>
              <span className="whitespace-nowrap font-semibold tabular-nums text-foreground/75">
                {analytics14.consistencyPct}% (14d)
              </span>
              {(resolvedEventTitle || resolvedMilestoneTitle) && (
                <span className="inline-flex max-w-[200px] items-center gap-1 truncate text-[11px] font-medium text-muted-foreground/85">
                  {resolvedEventTitle && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#854d0e]/75 dark:bg-[#e6c27a]/75" />
                      <span className="truncate">{resolvedEventTitle}</span>
                    </span>
                  )}
                  {resolvedEventTitle && resolvedMilestoneTitle && (
                    <span className="opacity-40">/</span>
                  )}
                  {resolvedMilestoneTitle && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7f1d1d]/75 dark:bg-[#fca5a5]/75" />
                      <span className="truncate">{resolvedMilestoneTitle}</span>
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          {statusBadge()}
          <div
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center rounded-xl border border-border bg-background p-0.5"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={(e) => adjustCount(e, today, -1)}
              disabled={todayCount === 0}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 cursor-pointer"
              title="Decrease today"
            >
              <Minus className="h-3.5 w-3.5" />
            </motion.button>
            <span className="min-w-[26px] text-center text-xs font-bold tabular-nums">
              {todayCount}
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={(e) => adjustCount(e, today, 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent cursor-pointer"
              title="Log for today"
            >
              <Plus className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </div>

      {/* Subtle Progress Bar */}
      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <motion.div
          initial={false}
          animate={{
            width: `${Math.max(evaluation.periodCount > 0 ? 8 : 0, Math.round(evaluation.progressRatio * 100))}%`,
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className={cn('h-full rounded-full', progressColor)}
        />
      </div>

      {/* Touch-Friendly Animated 7-Day Calendar Strip */}
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const count = countForDate(d.iso);
          const active = count > 0;
          return (
            <motion.button
              key={d.iso}
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={(e) => toggleDate(e, d.iso)}
              title={`${d.iso}: ${count} logged (click to toggle)`}
              className={cn(
                'flex flex-col items-center justify-center rounded-xl py-1.5 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? habit.polarity === 'good'
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'bg-red-500 text-white shadow-xs'
                  : 'bg-secondary/65 text-muted-foreground hover:bg-accent hover:text-foreground',
                d.isToday && !active && 'ring-1.5 ring-foreground/45 bg-card text-foreground',
              )}
            >
              <span className="text-[10px] font-semibold opacity-80">{d.weekdayShort}</span>
              <motion.span
                key={`${d.iso}-${active}-${count}`}
                initial={{ scale: 0.72, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                className="mt-0.5 flex h-5 items-center justify-center text-xs font-bold tabular-nums"
              >
                {active ? (
                  count > 1 ? (
                    count
                  ) : (
                    <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                  )
                ) : (
                  d.dayNum
                )}
              </motion.span>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
