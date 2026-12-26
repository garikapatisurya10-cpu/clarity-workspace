import { Calendar, CheckCircle2, Flag, ListChecks } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { cn, formatShortDate, todayISO } from '@/lib/utils';
import type { Task } from '@/types/models';
import { getStageDotClass } from './stageColors';

interface TaskListViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

export function TaskListView({ tasks, onSelectTask }: TaskListViewProps) {
  const { stages, milestones, saveTask } = useWorkspace();

  const stageMap = new Map(stages.map((s) => [s.id, s]));
  const milestoneMap = new Map(milestones.map((m) => [m.id, m]));
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const defaultOpenStage = stages.find((s) => !s.isCompleted) ?? stages[0];
  const today = todayISO();

  const handleQuickToggle = async (e: React.MouseEvent, task: Task) => {
    e.stopPropagation();
    const currentStage = stageMap.get(task.stageId);
    const isDone = currentStage?.isCompleted ?? false;
    const nextStage = isDone ? defaultOpenStage : completedStage;
    if (!nextStage) return;

    await saveTask({
      ...task,
      stageId: nextStage.id,
      updatedAt: new Date().toISOString(),
    });
    toast.success(isDone ? `Moved to ${nextStage.name}` : `Completed "${task.title}"`);
  };

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center">
        <p className="text-sm font-medium text-foreground">No tasks yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Add your first task above to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
      {tasks.map((task) => {
        const stage = stageMap.get(task.stageId);
        const isDone = stage?.isCompleted ?? false;
        const milestone = task.milestoneId ? milestoneMap.get(task.milestoneId) : null;
        const subtasksDone = task.subtasks.filter((s) => s.completed).length;
        const isOverdue = !isDone && task.dueDate !== null && task.dueDate < today;

        return (
          <div
            key={task.id}
            onClick={() => onSelectTask(task)}
            className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/45 cursor-pointer"
          >
            <button
              type="button"
              onClick={(e) => handleQuickToggle(e, task)}
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all cursor-pointer',
                isDone
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-muted-foreground/45 hover:border-foreground',
              )}
              title={isDone ? 'Mark incomplete' : 'Mark complete'}
            >
              {isDone && <CheckCircle2 className="h-3.5 w-3.5" />}
            </button>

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

              {milestone && (
                <span className="hidden max-w-[130px] items-center gap-1 truncate rounded-full border border-border bg-background px-2 py-0.5 text-[11px] md:inline-flex">
                  <Flag className="h-3 w-3 shrink-0" />
                  <span className="truncate">{milestone.title}</span>
                </span>
              )}

              {task.dueDate && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-[11px]',
                    isOverdue && 'font-medium text-red-600 dark:text-red-400',
                  )}
                >
                  <Calendar className="h-3 w-3" />
                  {formatShortDate(task.dueDate)}
                </span>
              )}

              {stage && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                  <span className={cn('h-1.5 w-1.5 rounded-full', getStageDotClass(stage.color))} />
                  {stage.name}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
