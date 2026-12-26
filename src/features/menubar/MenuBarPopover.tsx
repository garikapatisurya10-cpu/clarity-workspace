import { useState } from 'react';
import { Calendar, CheckCircle2, CheckSquare, Clock, Minus, Plus, Repeat, X } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { evaluateHabit } from '@/lib/habits';
import { resolveEvents } from '@/lib/events';
import { cn, createId, formatShortDate, todayISO } from '@/lib/utils';
import { ClarityBrand } from '@/components/brand/ClarityLogo';
import { TimeConversionPad } from '@/features/time/TimeConversionPad';

type MenuTab = 'tasks' | 'habits' | 'events' | 'time';

interface MenuBarPopoverProps {
  standalone?: boolean;
  onClose?: () => void;
}

export function MenuBarPopover({ standalone = false, onClose }: MenuBarPopoverProps) {
  const { tasks, stages, habits, habitLogs, events, saveTask, setHabitLogCount } = useWorkspace();
  const { preferences, activeSpace, setActiveSpace } = usePreferences();
  const [tab, setTab] = useState<MenuTab>('tasks');
  const [quickTask, setQuickTask] = useState('');

  const today = todayISO();
  const completedStageIds = new Set(stages.filter((s) => s.isCompleted).map((s) => s.id));
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const openStage = stages.find((s) => !s.isCompleted) ?? stages[0];
  const openTasks = tasks.filter((t) => !completedStageIds.has(t.stageId));
  const { upcoming } = resolveEvents(events, today);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTask.trim();
    if (!trimmed || !openStage) return;
    const now = new Date().toISOString();
    await saveTask({
      id: createId(),
      title: trimmed,
      description: '',
      subtasks: [],
      dueDate: null,
      stageId: openStage.id,
      order: tasks.length,
      milestoneId: null,
      createdAt: now,
      updatedAt: now,
    });
    setQuickTask('');
    toast.success('Task added');
  };

  const handleCompleteTask = async (taskId: string) => {
    const t = tasks.find((x) => x.id === taskId);
    if (!t || !completedStage) return;
    await saveTask({ ...t, stageId: completedStage.id, updatedAt: new Date().toISOString() });
    toast.success(`Completed "${t.title}"`);
  };

  const countToday = (habitId: string) =>
    habitLogs.find((l) => l.habitId === habitId && l.date === today)?.count ?? 0;

  const tabs: Array<{ id: MenuTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'habits', label: 'Habits', icon: Repeat },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'time', label: 'Time', icon: Clock },
  ];

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden bg-card/95 text-card-foreground backdrop-blur-2xl',
        standalone
          ? 'h-full w-full'
          : 'h-[500px] w-[372px] rounded-2xl border border-border shadow-2xl ring-1 ring-black/5 dark:ring-white/10',
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <ClarityBrand size="sm" />
          {preferences.workProfileEnabled ? (
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5 text-[10px] font-bold">
              {(['personal', 'work'] as const).map((space) => (
                <button
                  key={space}
                  type="button"
                  onClick={() => setActiveSpace(space)}
                  className={cn(
                    'rounded-md px-1.5 py-0.5 capitalize transition-all cursor-pointer',
                    activeSpace === space
                      ? 'bg-card text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {space}
                </button>
              ))}
            </div>
          ) : (
            <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              Menu Bar
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
            title="Close preview"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Segmented 4-Tab Bar */}
      <div className="grid grid-cols-4 gap-1 border-b border-border/70 bg-muted/40 p-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition-all cursor-pointer',
                active
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-3 w-3" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'tasks' && (
          <div className="space-y-2.5">
            <form onSubmit={handleAddTask} className="flex gap-1.5">
              <input
                value={quickTask}
                onChange={(e) => setQuickTask(e.target.value)}
                placeholder="Quick add task..."
                className="h-8 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <button
                type="submit"
                disabled={!quickTask.trim()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>

            {openTasks.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">All caught up.</p>
            ) : (
              <div className="space-y-1">
                {openTasks.slice(0, 12).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent/55"
                  >
                    <button
                      type="button"
                      onClick={() => handleCompleteTask(task.id)}
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-muted-foreground/45 text-transparent hover:border-emerald-500 hover:text-emerald-500 cursor-pointer"
                      title="Complete"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                    </button>
                    <span className="flex-1 truncate text-xs text-foreground">{task.title}</span>
                    {task.dueDate && (
                      <span className="text-[10px] text-muted-foreground">
                        {formatShortDate(task.dueDate)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'habits' && (
          <div className="space-y-1.5">
            {habits.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">No habits yet.</p>
            ) : (
              habits.map((h) => {
                const count = countToday(h.id);
                const evalRes = evaluateHabit(h, habitLogs, today);
                return (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-foreground">{h.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {evalRes.periodCount}/{evalRes.target} {evalRes.periodLabel}
                        {evalRes.status === 'exceeded' ? ' · Exceeded' : ''}
                      </p>
                    </div>
                    <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5">
                      <button
                        type="button"
                        onClick={() => setHabitLogCount(h.id, today, Math.max(0, count - 1))}
                        disabled={count === 0}
                        className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[18px] text-center text-[11px] font-semibold tabular-nums">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => setHabitLogCount(h.id, today, count + 1)}
                        className="rounded p-1 text-foreground hover:bg-accent cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'events' && (
          <div className="space-y-1.5">
            {upcoming.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">No upcoming events.</p>
            ) : (
              upcoming.slice(0, 10).map(({ event, nextDate, countdownLabel }) => (
                <div
                  key={event.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">{event.title}</p>
                    <p className="text-[10px] text-muted-foreground">{formatShortDate(nextDate)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">
                    {countdownLabel}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'time' && <TimeConversionPad compact />}
      </div>
    </div>
  );
}
