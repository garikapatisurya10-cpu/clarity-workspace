import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, CheckCircle2, ChevronDown, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { Badge } from '@/components/ui/badge';
import { CoverArtSurface } from '@/components/shared/CoverArt';
import { TaskContextMenu } from '@/features/tasks/TaskContextMenu';
import {
  EventsIcon,
  HabitsIcon,
  MilestonesIcon,
  TasksIcon,
} from '@/components/brand/SectionIcons';
import { computeHabit14DayAnalytics, evaluateHabit } from '@/lib/habits';
import { resolveEvents } from '@/lib/events';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { cn, formatRelativeCountdown, formatShortDate, toISODate, todayISO } from '@/lib/utils';
import type { AppSection, Task } from '@/types/models';

const QUOTES: Array<{ text: string; author: string }> = [
  { text: 'Small daily improvements over time lead to stunning results.', author: 'Robin Sharma' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Focus is a matter of deciding what things you are not going to do.', author: 'John Carmack' },
  { text: 'Clarity about what matters provides clarity about what does not.', author: 'Cal Newport' },
  { text: 'Waste no more time arguing what a good person should be. Be one.', author: 'Marcus Aurelius' },
  { text: 'Simplicity is about subtracting the obvious and adding the meaningful.', author: 'John Maeda' },
  { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
  { text: 'How we spend our days is, of course, how we spend our lives.', author: 'Annie Dillard' },
  { text: 'Done is better than perfect, and consistent beats intense.', author: 'Clarity' },
  { text: 'Protect your attention like your most valuable asset—because it is.', author: 'Cal Newport' },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getTomorrowISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toISODate(d);
}

interface HomePageProps {
  onNavigate: (section: AppSection) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { tasks, stages, habits, habitLogs, milestones, events, saveTask, setHabitLogCount } =
    useWorkspace();
  const { preferences, activeSpace } = usePreferences();
  const { triggerFeedback } = useFeedbackBurst();
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * QUOTES.length));
  const [showCompletedToday, setShowCompletedToday] = useState(false);
  const displayName = preferences.userName.trim() || 'there';

  const today = todayISO();
  const tomorrow = getTomorrowISO();
  const formattedToday = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const completedStageIds = useMemo(
    () => new Set(stages.filter((s) => s.isCompleted).map((s) => s.id)),
    [stages],
  );
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const openStage = stages.find((s) => !s.isCompleted) ?? stages[0];

  const openTasks = tasks.filter((t) => !completedStageIds.has(t.stageId));
  const completedTodayTasks = tasks.filter(
    (t) =>
      completedStageIds.has(t.stageId) &&
      (t.completedAt ?? t.updatedAt).slice(0, 10) === today,
  );
  const todayTasks = openTasks.filter((t) => t.dueDate !== null && t.dueDate <= today);
  const tomorrowTasks = openTasks.filter((t) => t.dueDate === tomorrow);
  const undatedFallback =
    todayTasks.length === 0 ? openTasks.filter((t) => t.dueDate === null).slice(0, 5) : [];

  const displayTodayTasks = todayTasks.length > 0 ? todayTasks : undatedFallback;
  const { upcoming: upcomingEvents } = resolveEvents(events, today);
  const activeMilestones = milestones.filter((m) => !m.completed).slice(0, 4);
  const quote = QUOTES[quoteIdx];

  const completeTask = async (task: Task) => {
    if (!completedStage) return;
    const prevStageId = task.stageId;
    const prevCompletedAt = task.completedAt ?? null;
    const now = new Date().toISOString();
    await saveTask({
      ...task,
      stageId: completedStage.id,
      completedAt: now,
      updatedAt: now,
    });
    triggerFeedback({ kind: 'celebrate', color: '#1e3a8a', label: 'Task completed!' });
    toast.success(`Completed "${task.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask({
            ...task,
            stageId: prevStageId,
            completedAt: prevCompletedAt,
            updatedAt: new Date().toISOString(),
          });
        },
      },
    });
  };

  const restoreTask = async (task: Task) => {
    if (!openStage) return;
    await saveTask({
      ...task,
      stageId: openStage.id,
      completedAt: null,
      updatedAt: new Date().toISOString(),
    });
    toast.success(`Restored "${task.title}"`);
  };

  const logHabitToday = async (habitId: string, title: string, polarity: 'good' | 'bad') => {
    const current =
      habitLogs.find((l) => l.habitId === habitId && l.date === today)?.count ?? 0;
    await setHabitLogCount(habitId, today, current + 1);
    if (polarity === 'good') {
      triggerFeedback({ kind: 'celebrate', color: '#14532d', label: 'Habit logged!' });
      toast.success(`Logged "${title}"`);
    } else {
      triggerFeedback({ kind: 'notice', color: '#991b1b', label: 'Take notice' });
      toast.warning(`Recorded "${title}"`);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-9 px-5 py-7 md:px-10 md:py-10">
      {/* Quiet, Graceful Editorial Header */}
      <header className="space-y-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-[34px]">
            {getGreeting()}, {displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
            <span className="font-medium text-foreground/75">{formattedToday}</span>
            {preferences.workProfileEnabled && (
              <>
                <span className="text-border">·</span>
                <span className="inline-flex items-center rounded-md bg-foreground/[0.06] px-2 py-0.5 text-[11.5px] font-medium text-foreground/80">
                  {activeSpace === 'work' ? 'Work' : 'Personal'}
                </span>
              </>
            )}
            <span className="text-border">·</span>
            <span className="tabular-nums">
              {openTasks.length} {openTasks.length === 1 ? 'task' : 'tasks'} open
              {habits.length > 0 ? `, ${habits.length} ${habits.length === 1 ? 'habit' : 'habits'}` : ''}
            </span>
          </div>
        </div>

        {/* Clean Pull-Quote — No Card Wrapper */}
        <div className="flex items-start justify-between gap-4 border-l-2 border-foreground/25 pl-4">
          <div className="min-w-0 flex-1">
            <p className="font-serif text-[16px] italic leading-relaxed text-foreground/85">
              &ldquo;{quote.text}&rdquo;
            </p>
            <p className="mt-1 text-xs font-medium text-muted-foreground">— {quote.author}</p>
          </div>
          <button
            type="button"
            onClick={() => setQuoteIdx((i) => (i + 1) % QUOTES.length)}
            className="mt-0.5 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            title="Another quote"
            aria-label="Another quote"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Section 1: Tasks — Dark Navy Blue Band */}
      <section className="space-y-4 border-t-2 border-[#1e3a8a]/35 pt-5 dark:border-[#93b4f8]/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <TasksIcon active className="h-5 w-5" />
            <h2
              className={cn(
                SECTION_THEMES.tasks.fontClass,
                'text-lg font-bold tracking-tight text-[#1e3a8a] dark:text-[#93b4f8]',
              )}
            >
              Tasks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e3a8a] transition-opacity hover:opacity-75 dark:text-[#93b4f8] cursor-pointer"
          >
            All Tasks
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
          {/* Today */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1e3a8a] dark:text-[#93b4f8]">
                Today
              </span>
              <span className="text-xs font-bold tabular-nums text-muted-foreground">
                {displayTodayTasks.length}
              </span>
            </div>
            {displayTodayTasks.length === 0 ? (
              <p className="py-4 text-xs text-muted-foreground">Nothing due today.</p>
            ) : (
              <div className="divide-y divide-border/70 border-t border-border/70">
                <AnimatePresence initial={false}>
                  {displayTodayTasks.map((t) => (
                    <TaskContextMenu key={t.id} task={t}>
                      <motion.div
                        layout="position"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 16, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="-mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-150 hover:bg-foreground/[0.045] hover:shadow-[inset_0_0_0_1px_var(--border)]"
                      >
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.84 }}
                          onClick={() => completeTask(t)}
                          className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border border-[#1e3a8a]/50 text-transparent transition-colors hover:border-[#1e3a8a] hover:bg-[#1e3a8a]/10 hover:text-[#1e3a8a] dark:border-[#93b4f8]/50 dark:hover:border-[#93b4f8] dark:hover:text-[#93b4f8] cursor-pointer"
                          title="Mark complete"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </motion.button>
                        <span className="flex-1 truncate text-sm font-medium text-foreground">
                          {t.title}
                        </span>
                        {t.dueDate && t.dueDate < today && (
                          <Badge variant="destructive">Overdue</Badge>
                        )}
                        {!t.dueDate && (
                          <span className="text-[11px] text-muted-foreground">Open</span>
                        )}
                      </motion.div>
                    </TaskContextMenu>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Tomorrow */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Tomorrow
              </span>
              <span className="text-xs font-bold tabular-nums text-muted-foreground">
                {tomorrowTasks.length}
              </span>
            </div>
            {tomorrowTasks.length === 0 ? (
              <p className="border-t border-border/70 py-4 text-xs text-muted-foreground">
                No tasks scheduled for tomorrow.
              </p>
            ) : (
              <div className="divide-y divide-border/70 border-t border-border/70">
                <AnimatePresence initial={false}>
                  {tomorrowTasks.map((t) => (
                    <TaskContextMenu key={t.id} task={t}>
                      <motion.div
                        layout="position"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 16, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="-mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-150 hover:bg-foreground/[0.045] hover:shadow-[inset_0_0_0_1px_var(--border)]"
                      >
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.84 }}
                          onClick={() => completeTask(t)}
                          className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/45 text-transparent transition-colors hover:border-[#1e3a8a] hover:text-[#1e3a8a] cursor-pointer"
                          title="Mark complete"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </motion.button>
                        <span className="flex-1 truncate text-sm font-medium text-foreground">
                          {t.title}
                        </span>
                        <span className="text-[11px] text-muted-foreground">Tomorrow</span>
                      </motion.div>
                    </TaskContextMenu>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Minimalist Completed Today disclosure */}
        {completedTodayTasks.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowCompletedToday((s) => !s)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
            >
              {showCompletedToday ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>Completed today · {completedTodayTasks.length}</span>
            </button>
            <AnimatePresence initial={false}>
              {showCompletedToday && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-2 divide-y divide-border/60 overflow-hidden border-t border-border/60"
                >
                  {completedTodayTasks.map((t) => (
                    <TaskContextMenu key={t.id} task={t}>
                      <div className="-mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-muted-foreground transition-colors hover:bg-foreground/[0.035]">
                        <button
                          type="button"
                          onClick={() => restoreTask(t)}
                          title="Undo completion"
                          className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border border-[#14532d] bg-[#14532d] text-white dark:border-[#22c55e] dark:bg-[#22c55e] cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <span className="flex-1 truncate text-sm line-through">{t.title}</span>
                        <span className="text-[11px]">Done</span>
                      </div>
                    </TaskContextMenu>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* Section 2: Habits — Dark Forest Green Band */}
      <section className="space-y-4 border-t-2 border-[#14532d]/35 pt-5 dark:border-[#86c9a0]/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HabitsIcon active className="h-5 w-5" />
            <h2
              className={cn(
                SECTION_THEMES.habits.fontClass,
                'text-lg font-bold tracking-tight text-[#14532d] dark:text-[#86c9a0]',
              )}
            >
              Habits
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('habits')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532d] transition-opacity hover:opacity-75 dark:text-[#86c9a0] cursor-pointer"
          >
            All Habits
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {habits.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">No habits tracked yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-1 border-t border-border/70 pt-2 md:grid-cols-2">
            {habits.slice(0, 6).map((h) => {
              const evalRes = evaluateHabit(h, habitLogs, today);
              const analytics = computeHabit14DayAnalytics(h, habitLogs, today);
              return (
                <div
                  key={h.id}
                  onClick={() => onNavigate('habits')}
                  className="-mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-all duration-150 hover:bg-foreground/[0.045] hover:shadow-[inset_0_0_0_1px_var(--border)] cursor-pointer"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CoverArtSurface
                      coverId={h.coverId}
                      fallbackSeed={h.id}
                      className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-black/5 dark:ring-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{h.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {evalRes.periodCount}/{evalRes.target} {evalRes.periodLabel} ·{' '}
                        <span className="font-semibold text-[#14532d] dark:text-[#86c9a0]">
                          {analytics.consistencyPct}% (14d)
                        </span>
                      </p>
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      logHabitToday(h.id, h.title, h.polarity);
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#14532d]/30 bg-[#14532d]/10 text-[#14532d] transition-colors hover:bg-[#14532d] hover:text-white dark:border-[#86c9a0]/30 dark:bg-[#14532d]/40 dark:text-[#bbf7d0] cursor-pointer"
                    title="Log today"
                  >
                    <Plus className="h-4 w-4" />
                  </motion.button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Milestones (Dark Red) & Events (Antique Gold) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Milestones — Dark Crimson Red */}
        <section className="space-y-3 border-t-2 border-[#7f1d1d]/35 pt-5 dark:border-[#fca5a5]/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MilestonesIcon active className="h-5 w-5" />
              <h2
                className={cn(
                  SECTION_THEMES.milestones.fontClass,
                  'text-lg font-bold tracking-tight text-[#7f1d1d] dark:text-[#fca5a5]',
                )}
              >
                Milestones
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('milestones')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7f1d1d] transition-opacity hover:opacity-75 dark:text-[#fca5a5] cursor-pointer"
            >
              All Milestones
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeMilestones.length === 0 ? (
            <p className="py-2 text-xs text-muted-foreground">No active milestones yet.</p>
          ) : (
            <div className="space-y-1 border-t border-border/70 pt-2">
              {activeMilestones.map((m) => {
                const linked = tasks.filter((t) => t.milestoneId === m.id);
                const done = linked.filter((t) => completedStageIds.has(t.stageId)).length;
                const pct = linked.length > 0 ? Math.round((done / linked.length) * 100) : 0;
                const countdown = formatRelativeCountdown(m.targetDate, today);

                return (
                  <div
                    key={m.id}
                    onClick={() => onNavigate('milestones')}
                    className="-mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-all duration-150 hover:bg-foreground/[0.045] hover:shadow-[inset_0_0_0_1px_var(--border)] cursor-pointer"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <CoverArtSurface
                        coverId={m.coverId}
                        fallbackSeed={m.id}
                        className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-black/5 dark:ring-white/10"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">{m.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatShortDate(m.targetDate)}
                          {linked.length > 0 ? ` · ${done}/${linked.length} tasks (${pct}%)` : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">{countdown.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Events — Antique Gold */}
        <section className="space-y-3 border-t-2 border-[#92610a]/40 pt-5 dark:border-[#e6c27a]/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <EventsIcon active className="h-5 w-5" />
              <h2
                className={cn(
                  SECTION_THEMES.events.fontClass,
                  'text-lg font-bold tracking-tight text-[#854d0e] dark:text-[#e6c27a]',
                )}
              >
                Events
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#854d0e] transition-opacity hover:opacity-75 dark:text-[#e6c27a] cursor-pointer"
            >
              All Events
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="py-2 text-xs text-muted-foreground">No upcoming events.</p>
          ) : (
            <div className="space-y-1 border-t border-border/70 pt-2">
              {upcomingEvents.slice(0, 5).map(({ event, nextDate, countdownLabel, daysUntil }) => (
                <div
                  key={event.id}
                  onClick={() => onNavigate('events')}
                  className="-mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-all duration-150 hover:bg-foreground/[0.045] hover:shadow-[inset_0_0_0_1px_var(--border)] cursor-pointer"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CoverArtSurface
                      coverId={event.coverId}
                      fallbackSeed={event.id}
                      className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-black/5 dark:ring-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {event.title}
                      </p>
                      <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {formatShortDate(nextDate)}
                      </p>
                    </div>
                  </div>
                  <Badge variant={daysUntil <= 3 ? 'warning' : 'default'}>{countdownLabel}</Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
