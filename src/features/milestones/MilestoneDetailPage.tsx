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
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspace } from '@/data/DataProvider';
import { CoverArtSurface } from '@/components/shared/CoverArt';
import { EntityJournal } from '@/components/shared/EntityJournal';
import { evaluateHabit } from '@/lib/habits';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { cn, createId, formatRelativeCountdown, formatShortDate, todayISO } from '@/lib/utils';
import { TaskListView } from '@/features/tasks/TaskListView';
import { TaskKanbanView } from '@/features/tasks/TaskKanbanView';
import { TaskDetailSheet } from '@/features/tasks/TaskDetailSheet';
import { HabitCard } from '@/features/habits/HabitCard';
import { HabitDialog } from '@/features/habits/HabitDialog';
import { HabitDetailSheet } from '@/features/habits/HabitDetailSheet';
import { MilestoneDialog } from './MilestoneDialog';
import type { Task } from '@/types/models';

type DetailTab = 'tasks' | 'habits' | 'journal';
type LayoutMode = 'list' | 'kanban';

interface MilestoneDetailPageProps {
  milestoneId: string;
  onBack: () => void;
  onOpenEvent?: (eventId: string) => void;
}

export function MilestoneDetailPage({
  milestoneId,
  onBack,
  onOpenEvent,
}: MilestoneDetailPageProps) {
  const {
    milestones,
    events,
    tasks,
    stages,
    habits,
    habitLogs,
    saveMilestone,
    saveTask,
  } = useWorkspace();

  const [tab, setTab] = useState<DetailTab>('tasks');
  const [taskView, setTaskView] = useState<LayoutMode>('list');
  const [habitView, setHabitView] = useState<LayoutMode>('list');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [newHabitOpen, setNewHabitOpen] = useState(false);

  const milestone = milestones.find((m) => m.id === milestoneId) ?? null;
  const parentEvent = milestone?.eventId
    ? events.find((e) => e.id === milestone.eventId) ?? null
    : null;

  const today = todayISO();
  const completedStageIds = useMemo(
    () => new Set(stages.filter((s) => s.isCompleted).map((s) => s.id)),
    [stages],
  );

  const linkedTasks = useMemo(
    () => tasks.filter((t) => t.milestoneId === milestoneId),
    [tasks, milestoneId],
  );
  const linkedHabits = useMemo(
    () => habits.filter((h) => h.milestoneId === milestoneId),
    [habits, milestoneId],
  );

  if (!milestone) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col items-start gap-3 px-5 py-8 md:px-8">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Back to Milestones
        </Button>
        <p className="text-sm text-muted-foreground">Milestone not found.</p>
      </div>
    );
  }

  const doneTasks = linkedTasks.filter((t) => completedStageIds.has(t.stageId)).length;
  const pct =
    linkedTasks.length > 0
      ? Math.round((doneTasks / linkedTasks.length) * 100)
      : milestone.completed
        ? 100
        : 0;
  const countdown = formatRelativeCountdown(milestone.targetDate, today);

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
      milestoneId: milestone.id,
      eventId: milestone.eventId ?? null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await saveTask(next);
    toast.success('Task added to milestone & global Tasks');
    return next;
  };

  const handleQuickTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    await createLinkedTask(quickTaskTitle);
    setQuickTaskTitle('');
  };

  const toggleAchieved = async () => {
    const next = !milestone.completed;
    await saveMilestone({ ...milestone, completed: next });
    toast.success(next ? `Milestone achieved: "${milestone.title}"` : 'Milestone reopened');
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Milestones
          </button>
          {parentEvent && onOpenEvent && (
            <>
              <span>/</span>
              <button
                type="button"
                onClick={() => onOpenEvent(parentEvent.id)}
                className="rounded-lg px-2 py-1 font-semibold text-[#854d0e] transition-colors hover:bg-[#854d0e]/10 dark:text-[#e6c27a] cursor-pointer"
              >
                {parentEvent.title}
              </button>
            </>
          )}
        </div>

        <Button size="sm" variant="outline" onClick={() => setEditOpen(true)} className="h-8 text-xs">
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
      </div>

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border shadow-sm">
        <div className="relative h-36 w-full sm:h-40">
          <CoverArtSurface
            coverId={milestone.coverId}
            fallbackSeed={milestone.id}
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/15" />
          <div className="absolute inset-0 flex flex-col justify-between p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md">
                  <Calendar className="h-3 w-3 opacity-85" />
                  {formatShortDate(milestone.targetDate)}
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md">
                  {milestone.completed ? 'Achieved' : countdown.label}
                </span>
              </div>

              <button
                type="button"
                onClick={toggleAchieved}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md transition-all cursor-pointer',
                  milestone.completed
                    ? 'border-emerald-400 bg-emerald-500 text-white'
                    : 'border-white/30 bg-black/30 text-white/90 hover:bg-white/20',
                )}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {milestone.completed ? 'Achieved' : 'Mark achieved'}
              </button>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h1
                  className={cn(
                    SECTION_THEMES.milestones.fontClass,
                    'truncate text-2xl font-extrabold tracking-tight text-white sm:text-[28px]',
                  )}
                >
                  {milestone.title}
                </h1>
                {milestone.description && (
                  <p className="mt-1 line-clamp-1 text-xs text-white/80">{milestone.description}</p>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums text-white/90">
                <span>
                  {doneTasks}/{linkedTasks.length} tasks ({pct}%)
                </span>
                <span className="opacity-45">·</span>
                <span>{linkedHabits.length} habits</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Minimalist 3-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-xl border border-border bg-muted/50 p-1">
          {(
            [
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
                  'relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  active ? 'text-white' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="milestone-detail-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#7f1d1d] shadow-xs dark:bg-[#992424]"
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

        {/* Contextual List/Kanban Switcher */}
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
      {tab === 'tasks' && (
        <div className="space-y-4">
          <form onSubmit={handleQuickTaskSubmit} className="flex gap-2">
            <Input
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder={`Add a task to "${milestone.title}"...`}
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
                  milestoneTitle={milestone.title}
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
          entityKey={`milestone-${milestone.id}`}
          initialHtml={milestone.journalHtml ?? ''}
          placeholder={`Reflect on "${milestone.title}" — ideas, progress notes, blockers...`}
          accentClass="bg-[#7f1d1d] text-white dark:bg-[#992424]"
          onSave={async (cleanHtml) => {
            await saveMilestone({
              ...milestone,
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
        defaultMilestoneId={milestone.id}
        defaultEventId={milestone.eventId ?? null}
        onOpenChange={setNewHabitOpen}
      />
      <HabitDetailSheet habit={selectedHabit} onClose={() => setSelectedHabitId(null)} />
      <MilestoneDialog open={editOpen} milestone={milestone} onOpenChange={setEditOpen} />
    </div>
  );
}
