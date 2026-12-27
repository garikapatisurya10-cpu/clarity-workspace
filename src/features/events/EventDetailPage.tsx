import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Columns3,
  List,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspace } from '@/data/DataProvider';
import { CoverArtSurface } from '@/components/shared/CoverArt';
import { EntityJournal } from '@/components/shared/EntityJournal';
import { evaluateHabit } from '@/lib/habits';
import { resolveEvents } from '@/lib/events';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { cn, createId, formatRelativeCountdown, formatShortDate, todayISO } from '@/lib/utils';
import { TaskListView } from '@/features/tasks/TaskListView';
import { TaskKanbanView } from '@/features/tasks/TaskKanbanView';
import { TaskDetailSheet } from '@/features/tasks/TaskDetailSheet';
import { HabitCard } from '@/features/habits/HabitCard';
import { HabitDialog } from '@/features/habits/HabitDialog';
import { HabitDetailSheet } from '@/features/habits/HabitDetailSheet';
import { MilestoneDialog } from '@/features/milestones/MilestoneDialog';
import { EventDialog } from './EventDialog';
import type { Task } from '@/types/models';

type EventTab = 'milestones' | 'tasks' | 'habits' | 'journal';
type LayoutMode = 'list' | 'kanban';

interface EventDetailPageProps {
  eventId: string;
  onBack: () => void;
  onOpenMilestone: (milestoneId: string) => void;
}

export function EventDetailPage({
  eventId,
  onBack,
  onOpenMilestone,
}: EventDetailPageProps) {
  const {
    events,
    milestones,
    tasks,
    stages,
    habits,
    habitLogs,
    saveEvent,
    saveTask,
  } = useWorkspace();

  const [tab, setTab] = useState<EventTab>('milestones');
  const [taskView, setTaskView] = useState<LayoutMode>('list');
  const [habitView, setHabitView] = useState<LayoutMode>('list');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [newMilestoneOpen, setNewMilestoneOpen] = useState(false);
  const [newHabitOpen, setNewHabitOpen] = useState(false);

  const event = events.find((e) => e.id === eventId) ?? null;
  const today = todayISO();

  const completedStageIds = useMemo(
    () => new Set(stages.filter((s) => s.isCompleted).map((s) => s.id)),
    [stages],
  );

  const eventMilestones = useMemo(
    () => milestones.filter((m) => m.eventId === eventId),
    [milestones, eventId],
  );
  const eventMilestoneIds = useMemo(
    () => new Set(eventMilestones.map((m) => m.id)),
    [eventMilestones],
  );

  // Include items linked directly to this event OR via any of its child milestones
  const linkedTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.eventId === eventId || (t.milestoneId !== null && eventMilestoneIds.has(t.milestoneId)),
      ),
    [tasks, eventId, eventMilestoneIds],
  );
  const linkedHabits = useMemo(
    () =>
      habits.filter(
        (h) => h.eventId === eventId || (h.milestoneId !== null && eventMilestoneIds.has(h.milestoneId)),
      ),
    [habits, eventId, eventMilestoneIds],
  );

  if (!event) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col items-start gap-3 px-5 py-8 md:px-8">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Button>
        <p className="text-sm text-muted-foreground">Event not found.</p>
      </div>
    );
  }

  const { upcoming, past } = resolveEvents([event], today);
  const resolved = upcoming[0] ?? past[0];

  const selectedTask = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) ?? null : null;
  const selectedHabit = selectedHabitId
    ? habits.find((h) => h.id === selectedHabitId) ?? null
    : null;

  const createLinkedTask = async (title: string, stageId?: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const defaultStageId = stageId ?? stages[0]?.id ?? 'stage-todo';
    const now = new Date().toISOString();
    const next: Task = {
      id: createId(),
      title: trimmed,
      description: '',
      subtasks: [],
      dueDate: null,
      stageId: defaultStageId,
      order: tasks.length,
      milestoneId: null,
      eventId: event.id,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await saveTask(next);
    toast.success('Task added to event & global Tasks');
    return next;
  };

  const handleQuickTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    await createLinkedTask(quickTaskTitle);
    setQuickTaskTitle('');
  };

  const toggleCompleted = async () => {
    if (event.recurrence !== 'none') return;
    const next = !event.completed;
    await saveEvent({
      ...event,
      completed: next,
      completedAt: next ? new Date().toISOString() : null,
    });
    toast.success(next ? `Completed "${event.title}"` : `Restored "${event.title}"`);
  };

  const activeHabits = linkedHabits.filter(
    (h) => h.polarity === 'good' && evaluateHabit(h, habitLogs, today).status !== 'success',
  );
  const completedHabits = linkedHabits.filter(
    (h) => h.polarity === 'good' && evaluateHabit(h, habitLogs, today).status === 'success',
  );
  const limitHabits = linkedHabits.filter((h) => h.polarity === 'bad');

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-5 py-6 md:px-8 md:py-8">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Events
        </button>

        <Button size="sm" variant="outline" onClick={() => setEditOpen(true)} className="h-8 text-xs">
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
      </div>

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border shadow-sm">
        <div className="relative h-36 w-full sm:h-40">
          <CoverArtSurface
            coverId={event.coverId}
            fallbackSeed={event.id}
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/15" />
          <div className="absolute inset-0 flex flex-col justify-between p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md">
                  <Calendar className="h-3 w-3 opacity-85" />
                  {formatShortDate(resolved?.nextDate ?? event.date)}
                </span>
                {event.recurrence !== 'none' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize backdrop-blur-md">
                    <RefreshCw className="h-3 w-3" />
                    {event.recurrence}
                  </span>
                )}
                {resolved && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md">
                    {resolved.countdownLabel}
                  </span>
                )}
              </div>

              {event.recurrence === 'none' && (
                <button
                  type="button"
                  onClick={toggleCompleted}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md transition-all cursor-pointer',
                    event.completed
                      ? 'border-emerald-400 bg-emerald-500 text-white'
                      : 'border-white/30 bg-black/30 text-white/90 hover:bg-white/20',
                  )}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {event.completed ? 'Completed' : 'Mark complete'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h1
                  className={cn(
                    SECTION_THEMES.events.fontClass,
                    'truncate text-2xl font-extrabold tracking-tight text-white sm:text-[28px]',
                  )}
                >
                  {event.title}
                </h1>
                {event.notes && (
                  <p className="mt-1 line-clamp-1 text-xs text-white/80">{event.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums text-white/90">
                <span>{eventMilestones.length} milestones</span>
                <span className="opacity-45">·</span>
                <span>{linkedTasks.length} tasks</span>
                <span className="opacity-45">·</span>
                <span>{linkedHabits.length} habits</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Minimalist 4-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center rounded-xl border border-border bg-muted/50 p-1">
          {(
            [
              { id: 'milestones', label: `Milestones (${eventMilestones.length})` },
              { id: 'tasks', label: `Tasks (${linkedTasks.length})` },
              { id: 'habits', label: `Habits (${linkedHabits.length})` },
              { id: 'journal', label: 'Journal' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  active ? 'text-white' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="event-detail-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#854d0e] shadow-xs dark:bg-[#a16207]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {item.id === 'journal' && <BookOpen className="h-3.5 w-3.5" />}
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {tab === 'milestones' && (
          <Button
            size="sm"
            onClick={() => setNewMilestoneOpen(true)}
            className={cn('h-8 rounded-xl text-xs font-semibold', SECTION_THEMES.milestones.ctaClass)}
          >
            <Plus className="h-3.5 w-3.5" />
            New Milestone
          </Button>
        )}

        {tab === 'tasks' && (
          <div className="inline-flex items-center rounded-xl border border-border bg-card p-0.5">
            {(['list', 'kanban'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTaskView(m)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer',
                  taskView === m
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {m === 'list' ? <List className="h-3.5 w-3.5" /> : <Columns3 className="h-3.5 w-3.5" />}
                {m}
              </button>
            ))}
          </div>
        )}

        {tab === 'habits' && (
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-border bg-card p-0.5">
              {(['list', 'kanban'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHabitView(m)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    habitView === m
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {m === 'list' ? <List className="h-3.5 w-3.5" /> : <Columns3 className="h-3.5 w-3.5" />}
                  {m === 'list' ? 'List' : 'Kanban'}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              onClick={() => setNewHabitOpen(true)}
              className={cn('h-8 rounded-xl text-xs font-semibold', SECTION_THEMES.habits.ctaClass)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Habit
            </Button>
          </div>
        )}
      </div>

      {/* Tab Body */}
      {tab === 'milestones' && (
        <div>
          {eventMilestones.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center">
              <p className="font-display text-sm font-bold text-foreground">
                No milestones linked to this event
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Break "{event.title}" into focused milestones, each with its own tasks and habits.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-4"
                onClick={() => setNewMilestoneOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Create first milestone
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {eventMilestones.map((m) => {
                const msTasks = tasks.filter((t) => t.milestoneId === m.id);
                const msDone = msTasks.filter((t) => completedStageIds.has(t.stageId)).length;
                const pct =
                  msTasks.length > 0
                    ? Math.round((msDone / msTasks.length) * 100)
                    : m.completed
                      ? 100
                      : 0;
                const cd = formatRelativeCountdown(m.targetDate, today);

                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenMilestone(m.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenMilestone(m.id);
                      }
                    }}
                    className="group overflow-hidden rounded-2xl border border-border bg-card shadow-2xs transition-all duration-200 hover:-translate-y-[2px] hover:border-ring/60 hover:shadow-md cursor-pointer"
                  >
                    <div className="relative h-20 w-full">
                      <CoverArtSurface
                        coverId={m.coverId}
                        fallbackSeed={m.id}
                        className="h-full w-full"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />
                      <div className="absolute inset-x-3.5 bottom-2.5 flex items-baseline justify-between text-white">
                        <span className="font-display text-sm font-bold">{m.title}</span>
                        <span className="text-[11px] font-semibold opacity-90">
                          {m.completed ? 'Achieved' : cd.label}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2 p-3.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{formatShortDate(m.targetDate)}</span>
                        <span className="font-semibold text-foreground">
                          {msDone}/{msTasks.length} tasks ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'tasks' && (
        <div className="space-y-4">
          <form onSubmit={handleQuickTaskSubmit} className="flex gap-2">
            <Input
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder={`Add a task for "${event.title}"...`}
              className="h-10 rounded-xl bg-card"
            />
            <Button
              type="submit"
              disabled={!quickTaskTitle.trim()}
              className={cn('h-10 rounded-xl px-4 font-semibold', SECTION_THEMES.tasks.ctaClass)}
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </form>

          {taskView === 'list' ? (
            <TaskListView tasks={linkedTasks} onSelectTask={(t) => setSelectedTaskId(t.id)} />
          ) : (
            <TaskKanbanView
              tasks={linkedTasks}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onQuickAddInStage={async (stageId) => {
                const created = await createLinkedTask('Untitled task', stageId);
                if (created) setSelectedTaskId(created.id);
              }}
            />
          )}
        </div>
      )}

      {tab === 'habits' && (
        <div>
          {linkedHabits.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center">
              <p className="font-display text-sm font-bold text-foreground">No habits linked yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add a habit here—it will automatically appear in your global Habits section.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-4"
                onClick={() => setNewHabitOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add first habit
              </Button>
            </div>
          ) : habitView === 'list' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {linkedHabits.map((h) => (
                <HabitCard
                  key={h.id}
                  habit={h}
                  onOpenDetails={() => setSelectedHabitId(h.id)}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {[
                { id: 'active', title: 'In Progress', items: activeHabits },
                { id: 'done', title: 'Completed', items: completedHabits },
                { id: 'limits', title: 'Mindful Limits', items: limitHabits },
              ].map((col) => (
                <div
                  key={col.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-card/60 p-3.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="font-display text-xs font-bold text-foreground">
                      {col.title}
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
                      {col.items.length}
                    </span>
                  </div>
                  {col.items.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">None</p>
                  ) : (
                    <div className="space-y-3">
                      {col.items.map((h) => (
                        <HabitCard
                          key={h.id}
                          habit={h}
                          onOpenDetails={() => setSelectedHabitId(h.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'journal' && (
        <EntityJournal
          entityKey={`event-${event.id}`}
          initialHtml={event.journalHtml ?? ''}
          placeholder={`Write thoughts, prep notes, or reflections for "${event.title}"...`}
          accentClass="bg-[#854d0e] text-white dark:bg-[#a16207]"
          onSave={async (cleanHtml) => {
            await saveEvent({
              ...event,
              journalHtml: cleanHtml,
              journalUpdatedAt: new Date().toISOString(),
            });
          }}
        />
      )}

      <TaskDetailSheet task={selectedTask} onClose={() => setSelectedTaskId(null)} />
      <HabitDialog
        open={newHabitOpen}
        habit={null}
        defaultEventId={event.id}
        onOpenChange={setNewHabitOpen}
      />
      <HabitDetailSheet habit={selectedHabit} onClose={() => setSelectedHabitId(null)} />
      <MilestoneDialog
        open={newMilestoneOpen}
        milestone={null}
        defaultEventId={event.id}
        onOpenChange={setNewMilestoneOpen}
      />
      <EventDialog open={editOpen} event={event} onOpenChange={setEditOpen} />
    </div>
  );
}
