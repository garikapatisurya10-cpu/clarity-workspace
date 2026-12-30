import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ListChecks,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn, formatShortDate, todayISO } from '@/lib/utils';
import type { Task } from '@/types/models';
import { getStageDotClass } from './stageColors';
import { TaskContextMenu } from './TaskContextMenu';

type DueFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'none';
type SortBy = 'dueDate' | 'manual' | 'stage' | 'milestone';
type GroupBy = 'none' | 'stage' | 'milestone' | 'dueDate';

interface TaskGroup {
  id: string;
  title: string;
  description: string;
  dotClass?: string;
  tasks: Task[];
}

interface TaskListViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

export function TaskListView({ tasks, onSelectTask }: TaskListViewProps) {
  const { stages, milestones, events, saveTask, saveTasks, deleteTask } = useWorkspace();
  const { triggerFeedback } = useFeedbackBurst();

  const [stageFilter, setStageFilter] = useState<string>('all');
  const [milestoneFilter, setMilestoneFilter] = useState<string>('all');
  const [dueFilter, setDueFilter] = useState<DueFilter>('all');
  const [sortBy, setSortBy] = useState<SortBy>('dueDate');
  const [groupBy, setGroupBy] = useState<GroupBy>('none');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showCompleted, setShowCompleted] = useState(false);

  const stageMap = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);
  const milestoneMap = useMemo(() => new Map(milestones.map((m) => [m.id, m])), [milestones]);
  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const defaultOpenStage = stages.find((s) => !s.isCompleted) ?? stages[0];
  const today = todayISO();

  const activeControlCount =
    (stageFilter !== 'all' ? 1 : 0) +
    (milestoneFilter !== 'all' ? 1 : 0) +
    (dueFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'dueDate' ? 1 : 0) +
    (groupBy !== 'none' ? 1 : 0);

  const processedTasks = useMemo(() => {
    const filtered = tasks.filter((t) => {
      if (stageFilter === '__backlog__') {
        if (t.stageId && stageMap.has(t.stageId)) return false;
      } else if (stageFilter !== 'all' && t.stageId !== stageFilter) {
        return false;
      }
      if (milestoneFilter === '__none__' && t.milestoneId !== null) return false;
      if (
        milestoneFilter !== 'all' &&
        milestoneFilter !== '__none__' &&
        t.milestoneId !== milestoneFilter
      )
        return false;

      if (dueFilter === 'overdue') {
        const isDone = stageMap.get(t.stageId)?.isCompleted ?? false;
        if (isDone || !t.dueDate || t.dueDate >= today) return false;
      } else if (dueFilter === 'today') {
        if (t.dueDate !== today) return false;
      } else if (dueFilter === 'upcoming') {
        if (!t.dueDate || t.dueDate <= today) return false;
      } else if (dueFilter === 'none') {
        if (t.dueDate !== null) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === 'dueDate') {
      sorted.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return a.order - b.order;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
    } else if (sortBy === 'stage') {
      sorted.sort(
        (a, b) =>
          (stageMap.get(a.stageId)?.order ?? 999) - (stageMap.get(b.stageId)?.order ?? 999),
      );
    } else if (sortBy === 'milestone') {
      sorted.sort((a, b) => {
        const ma = a.milestoneId ? milestoneMap.get(a.milestoneId)?.title ?? '' : 'zzz';
        const mb = b.milestoneId ? milestoneMap.get(b.milestoneId)?.title ?? '' : 'zzz';
        return ma.localeCompare(mb);
      });
    }
    return sorted;
  }, [tasks, stageFilter, milestoneFilter, dueFilter, sortBy, stageMap, milestoneMap, today]);

  const groups: TaskGroup[] = useMemo(() => {
    if (groupBy === 'none') {
      return [{ id: 'all', title: '', description: '', tasks: processedTasks }];
    }

    if (groupBy === 'stage') {
      const backlog = processedTasks.filter((t) => !t.stageId || !stageMap.has(t.stageId));
      const staged = stages
        .map((s) => ({
          id: s.id,
          title: s.name,
          description: s.isCompleted
            ? 'Completed tasks contributing to milestone progress.'
            : `Tasks currently in the ${s.name} workflow stage.`,
          dotClass: getStageDotClass(s.color),
          tasks: processedTasks.filter((t) => t.stageId === s.id),
        }))
        .filter((g) => g.tasks.length > 0);
      if (backlog.length > 0) {
        staged.unshift({
          id: '__backlog__',
          title: 'In Backlog',
          description: 'Unstaged tasks waiting to be moved onto your Kanban board.',
          dotClass: 'bg-slate-400',
          tasks: backlog,
        });
      }
      return staged;
    }

    if (groupBy === 'milestone') {
      const list: TaskGroup[] = milestones
        .map((m) => ({
          id: m.id,
          title: m.title,
          description: `Supporting your milestone targeted for ${formatShortDate(m.targetDate)}.`,
          dotClass: 'bg-[#7f1d1d] dark:bg-[#fca5a5]',
          tasks: processedTasks.filter((t) => t.milestoneId === m.id),
        }))
        .filter((g) => g.tasks.length > 0);

      const unlinked = processedTasks.filter((t) => !t.milestoneId);
      if (unlinked.length > 0) {
        list.push({
          id: 'unlinked',
          title: 'General Tasks',
          description: 'Standalone tasks not linked to a specific milestone.',
          dotClass: 'bg-slate-400',
          tasks: unlinked,
        });
      }
      return list;
    }

    const buckets: TaskGroup[] = [
      {
        id: 'overdue',
        title: 'Overdue',
        description: 'Past due date — prioritize these first.',
        dotClass: 'bg-red-500',
        tasks: processedTasks.filter(
          (t) => !(stageMap.get(t.stageId)?.isCompleted ?? false) && t.dueDate && t.dueDate < today,
        ),
      },
      {
        id: 'today',
        title: 'Due Today',
        description: 'Scheduled for completion today.',
        dotClass: 'bg-[#1e3a8a] dark:bg-[#60a5fa]',
        tasks: processedTasks.filter((t) => t.dueDate === today),
      },
      {
        id: 'upcoming',
        title: 'Upcoming',
        description: 'Planned for future dates.',
        dotClass: 'bg-[#854d0e] dark:bg-[#fbbf24]',
        tasks: processedTasks.filter((t) => t.dueDate && t.dueDate > today),
      },
      {
        id: 'nodate',
        title: 'No Due Date',
        description: 'Flexible tasks without a fixed deadline.',
        dotClass: 'bg-slate-400',
        tasks: processedTasks.filter((t) => !t.dueDate),
      },
    ];
    return buckets.filter((b) => b.tasks.length > 0);
  }, [groupBy, processedTasks, stages, milestones, stageMap, today]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === processedTasks.length && processedTasks.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(processedTasks.map((t) => t.id)));
    }
  };

  const exitSelectMode = () => {
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  const splitCompleted = groupBy === 'none' && stageFilter === 'all';

  const activeTasks = useMemo(
    () =>
      splitCompleted
        ? processedTasks.filter((t) => !(stageMap.get(t.stageId)?.isCompleted ?? false))
        : processedTasks,
    [processedTasks, splitCompleted, stageMap],
  );

  const completedTasks = useMemo(
    () =>
      splitCompleted
        ? processedTasks
            .filter((t) => stageMap.get(t.stageId)?.isCompleted ?? false)
            .sort((a, b) =>
              (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt),
            )
        : [],
    [processedTasks, splitCompleted, stageMap],
  );

  const handleBulkUpdate = async (patch: Partial<Task>, message: string) => {
    const targets = tasks.filter((t) => selectedIds.has(t.id));
    if (targets.length === 0) return;
    const now = new Date().toISOString();
    const completedPatch: Partial<Task> =
      patch.stageId !== undefined
        ? { completedAt: stageMap.get(patch.stageId)?.isCompleted ? now : null }
        : {};
    await saveTasks(targets.map((t) => ({ ...t, ...patch, ...completedPatch, updatedAt: now })));
    toast.success(`${message} (${targets.length} ${targets.length === 1 ? 'task' : 'tasks'})`);
    exitSelectMode();
  };

  const handleBulkDelete = async () => {
    const snapshots = tasks.filter((t) => selectedIds.has(t.id));
    if (snapshots.length === 0) return;
    for (const t of snapshots) {
      await deleteTask(t.id);
    }
    exitSelectMode();
    toast.success(`Deleted ${snapshots.length} ${snapshots.length === 1 ? 'task' : 'tasks'}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTasks(snapshots);
        },
      },
    });
  };

  const handleQuickToggle = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    const currentStage = stageMap.get(task.stageId);
    const isDone = currentStage?.isCompleted ?? false;
    const nextStage = isDone ? defaultOpenStage : completedStage;
    if (!nextStage) return;

    const prevStageId = task.stageId;
    const prevCompletedAt = task.completedAt ?? null;
    const now = new Date().toISOString();

    await saveTask({
      ...task,
      stageId: nextStage.id,
      completedAt: isDone ? null : now,
      updatedAt: now,
    });
    if (!isDone) {
      triggerFeedback({ kind: 'celebrate', color: '#1e3a8a', label: 'Task completed!' });
    }
    toast.success(isDone ? `Restored "${task.title}"` : `Completed "${task.title}"`, {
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

  const hasSelection = selectedIds.size > 0;

  const renderTaskRow = (task: Task) => {
    const stage = stageMap.get(task.stageId);
    const isDone = stage?.isCompleted ?? false;
    const milestone = task.milestoneId ? milestoneMap.get(task.milestoneId) : null;
    const linkedEventId = task.eventId ?? milestone?.eventId ?? null;
    const linkedEvent = linkedEventId ? eventMap.get(linkedEventId) : null;
    const subtasksDone = task.subtasks.filter((s) => s.completed).length;
    const isOverdue = !isDone && task.dueDate !== null && task.dueDate < today;
    const isChecked = selectedIds.has(task.id);

    return (
      <TaskContextMenu key={task.id} task={task}>
        <motion.div
          layout="position"
          initial={{ opacity: 0, y: -8, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 18, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => (selectMode ? toggleSelect(task.id) : onSelectTask(task))}
          className={cn(
            'group flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-foreground/[0.035] cursor-pointer',
            isChecked && 'bg-[#1e3a8a]/8 dark:bg-[#1e3a8a]/25',
          )}
        >
        {/* Selection checkbox ONLY appears when Select mode is active — zero shift at rest */}
        {selectMode ? (
          <div onClick={(e) => e.stopPropagation()} className="flex items-center">
            <Checkbox
              checked={isChecked}
              onCheckedChange={() => toggleSelect(task.id)}
              aria-label={`Select ${task.title}`}
            />
          </div>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.82 }}
            onClick={(e) => handleQuickToggle(e, task)}
            className={cn(
              'flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-all cursor-pointer',
              isDone
                ? 'border-[#14532d] bg-[#14532d] text-white dark:border-[#22c55e] dark:bg-[#22c55e]'
                : 'border-muted-foreground/45 hover:border-[#1e3a8a]',
            )}
            title={isDone ? 'Undo completion' : 'Mark complete'}
          >
            {isDone && <CheckCircle2 className="h-3.5 w-3.5" />}
          </motion.button>
        )}

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'truncate text-[14px] font-semibold transition-colors',
              isDone && 'text-muted-foreground line-through',
            )}
          >
            {task.title}
          </p>
          {task.description && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{task.description}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 text-xs text-muted-foreground">
          {task.subtasks.length > 0 && (
            <span className="hidden items-center gap-1 sm:inline-flex">
              <ListChecks className="h-3.5 w-3.5" />
              {subtasksDone}/{task.subtasks.length}
            </span>
          )}

          {(milestone || linkedEvent) && (
            <span className="hidden max-w-[200px] items-center gap-1.5 truncate text-[11px] font-medium text-muted-foreground/85 md:inline-flex">
              {linkedEvent && (
                <span className="inline-flex items-center gap-1 truncate">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#854d0e]/75 dark:bg-[#e6c27a]/75" />
                  <span className="truncate">{linkedEvent.title}</span>
                </span>
              )}
              {linkedEvent && milestone && <span className="opacity-40">/</span>}
              {milestone && (
                <span className="inline-flex items-center gap-1 truncate">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7f1d1d]/75 dark:bg-[#fca5a5]/75" />
                  <span className="truncate">{milestone.title}</span>
                </span>
              )}
            </span>
          )}

          {task.dueDate && (
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[11px]',
                isOverdue && 'font-semibold text-red-600 dark:text-red-400',
              )}
            >
              <Calendar className="h-3 w-3" />
              {formatShortDate(task.dueDate)}
            </span>
          )}

          {stage ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
              <span className={cn('h-1.5 w-1.5 rounded-full', getStageDotClass(stage.color))} />
              {stage.name}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full border border-muted-foreground/70" />
              Backlog
            </span>
          )}
        </div>
        </motion.div>
      </TaskContextMenu>
    );
  };

  return (
    <div className="space-y-3">
      {/* Ultra-minimalist single control row: Select All (only in Select mode) + Select & Display pills */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2">
          {selectMode ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1 text-xs font-semibold shadow-2xs">
              <Checkbox
                checked={
                  processedTasks.length > 0 && selectedIds.size === processedTasks.length
                }
                onCheckedChange={toggleSelectAll}
                aria-label="Select all tasks"
              />
              <span>
                {selectedIds.size === processedTasks.length && processedTasks.length > 0
                  ? 'All selected'
                  : 'Select all'}
              </span>
              <button
                type="button"
                onClick={exitSelectMode}
                className="ml-1 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                title="Exit selection"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-muted-foreground">
              Sorted by earliest due date
              {groupBy !== 'none' ? ` · Grouped by ${groupBy}` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {processedTasks.length > 0 && (
            <button
              type="button"
              onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-xl border border-border px-2.5 text-xs font-semibold shadow-2xs transition-colors cursor-pointer',
                selectMode
                  ? 'bg-secondary text-foreground'
                  : 'bg-card text-muted-foreground hover:bg-accent/60 hover:text-foreground',
              )}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>{selectMode ? 'Done' : 'Select'}</span>
            </button>
          )}

          {/* Collapsed Display / Filter / Sort / Group Popover */}
          <PopoverPrimitive.Root>
          <PopoverPrimitive.Trigger asChild>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-accent/60 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Display</span>
              {activeControlCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1e3a8a] px-1 text-[10px] font-bold text-white">
                  {activeControlCount}
                </span>
              )}
            </button>
          </PopoverPrimitive.Trigger>

          <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
              align="end"
              sideOffset={6}
              collisionPadding={12}
              className="clarity-select-content z-50 w-72 space-y-3.5 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl ring-1 ring-black/5 dark:ring-white/10"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-foreground">
                  Filter, Sort &amp; Group
                </span>
                {activeControlCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStageFilter('all');
                      setMilestoneFilter('all');
                      setDueFilter('all');
                      setSortBy('dueDate');
                      setGroupBy('none');
                    }}
                    className="text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-muted-foreground">Stage</span>
                  <div className="w-40">
                    <Select value={stageFilter} onValueChange={setStageFilter}>
                      <SelectTrigger className="h-8 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All stages</SelectItem>
                        <SelectItem value="__backlog__">In Backlog (No Stage)</SelectItem>
                        {stages.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-muted-foreground">Milestone</span>
                  <div className="w-40">
                    <Select value={milestoneFilter} onValueChange={setMilestoneFilter}>
                      <SelectTrigger className="h-8 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All milestones</SelectItem>
                        <SelectItem value="__none__">No milestone</SelectItem>
                        {milestones.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-muted-foreground">Due date</span>
                  <div className="w-40">
                    <Select value={dueFilter} onValueChange={(v) => setDueFilter(v as DueFilter)}>
                      <SelectTrigger className="h-8 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All dates</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                        <SelectItem value="today">Today</SelectItem>
                        <SelectItem value="upcoming">Upcoming</SelectItem>
                        <SelectItem value="none">No due date</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="border-t border-border/70 pt-2.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-muted-foreground">Sort by</span>
                    <div className="w-40">
                      <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
                        <SelectTrigger className="h-8 text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="dueDate">Due date (Earliest)</SelectItem>
                          <SelectItem value="manual">Manual order</SelectItem>
                          <SelectItem value="stage">Stage</SelectItem>
                          <SelectItem value="milestone">Milestone</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-muted-foreground">Group by</span>
                    <div className="w-40">
                      <Select value={groupBy} onValueChange={(v) => setGroupBy(v as GroupBy)}>
                        <SelectTrigger className="h-8 text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="stage">Stage</SelectItem>
                          <SelectItem value="milestone">Milestone</SelectItem>
                          <SelectItem value="dueDate">Due date</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
        </div>
      </div>

      {/* Empty State or Grouped / Flat Task List */}
      {processedTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center">
          <p className="font-display text-sm font-bold text-foreground">
            {tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {tasks.length === 0
              ? 'Add your first task above to get started.'
              : 'Open Display to adjust or reset your filters.'}
          </p>
        </div>
      ) : groupBy === 'none' ? (
        <div className="space-y-4">
          {activeTasks.length > 0 ? (
            <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
              <AnimatePresence initial={false}>{activeTasks.map(renderTaskRow)}</AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-10 text-center">
              <p className="font-display text-sm font-bold text-foreground">All tasks completed</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add a new task above or review completed tasks below.
              </p>
            </div>
          )}

          {/* Minimalist Collapsible Completed Tasks Drawer */}
          {splitCompleted && completedTasks.length > 0 && (
            <section className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCompleted((s) => !s)}
                className="inline-flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              >
                {showCompleted ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>Completed · {completedTasks.length}</span>
              </button>

              <AnimatePresence initial={false}>
                {showCompleted && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card/70">
                      <AnimatePresence initial={false}>
                        {completedTasks.map(renderTaskRow)}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.id} className="space-y-2">
              <div className="px-1">
                <div className="flex items-center gap-2">
                  {group.dotClass && (
                    <span className={cn('h-2.5 w-2.5 rounded-full', group.dotClass)} />
                  )}
                  <h3 className="font-display text-sm font-bold tracking-tight text-foreground">
                    {group.title}
                  </h3>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-muted-foreground">
                    {group.tasks.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{group.description}</p>
              </div>
              <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
                <AnimatePresence initial={false}>{group.tasks.map(renderTaskRow)}</AnimatePresence>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      <AnimatePresence>
        {hasSelection && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-20 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card/95 p-3 shadow-2xl ring-1 ring-black/10 backdrop-blur-xl dark:ring-white/10 md:bottom-6"
          >
            <span className="font-display pl-1 text-xs font-bold text-foreground">
              {selectedIds.size} selected
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-[130px]">
                <Select
                  value=""
                  onValueChange={(stageId) => {
                    const st = stageMap.get(stageId);
                    handleBulkUpdate({ stageId }, `Moved to ${st?.name ?? 'stage'}`);
                  }}
                >
                  <SelectTrigger className="h-8 text-[11px]">
                    <SelectValue placeholder="Move stage..." />
                  </SelectTrigger>
                  <SelectContent>
                    {stages.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-[134px]">
                <DatePicker
                  value={null}
                  onChange={(dueDate) =>
                    handleBulkUpdate({ dueDate }, dueDate ? 'Due date updated' : 'Due date cleared')
                  }
                  placeholder="Set due date"
                  clearable={false}
                />
              </div>

              <div className="w-[136px]">
                <Select
                  value=""
                  onValueChange={(val) => {
                    const milestoneId = val === '__none__' ? null : val;
                    handleBulkUpdate(
                      { milestoneId },
                      milestoneId ? 'Linked milestone' : 'Cleared milestone',
                    );
                  }}
                >
                  <SelectTrigger className="h-8 text-[11px]">
                    <SelectValue placeholder="Set milestone..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No milestone</SelectItem>
                    {milestones.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                size="sm"
                variant="destructive-outline"
                onClick={handleBulkDelete}
                className="h-8 text-[11px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
