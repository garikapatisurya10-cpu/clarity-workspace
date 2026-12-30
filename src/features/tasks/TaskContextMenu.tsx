import React from 'react';
import * as ContextMenu from '@radix-ui/react-context-menu';
import { Calendar, CheckCircle2, Layers, Sun, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { cn, toISODate, todayISO } from '@/lib/utils';
import type { Task } from '@/types/models';
import { getStageDotClass } from './stageColors';

function getTomorrowISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toISODate(d);
}

interface TaskContextMenuProps {
  task: Task;
  compact?: boolean;
  children: React.ReactNode;
}

export function TaskContextMenu({ task, compact = false, children }: TaskContextMenuProps) {
  const { stages, saveTask, deleteTask } = useWorkspace();
  const { triggerFeedback } = useFeedbackBurst();

  const currentStage = stages.find((s) => s.id === task.stageId);
  const isDone = currentStage?.isCompleted ?? false;
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const openStage = stages.find((s) => !s.isCompleted) ?? stages[0];

  const setDueDate = async (dueDate: string | null, label: string) => {
    await saveTask({ ...task, dueDate, updatedAt: new Date().toISOString() });
    toast.success(label);
  };

  const moveStage = async (stageId: string) => {
    if (stageId === task.stageId) return;
    const target = stages.find((s) => s.id === stageId);
    const prevStageId = task.stageId;
    const prevBucketId = task.subBucketId ?? null;
    const prevCompletedAt = task.completedAt ?? null;
    const now = new Date().toISOString();
    await saveTask({
      ...task,
      stageId,
      subBucketId: target?.subBuckets?.[0]?.id ?? null,
      completedAt: target?.isCompleted ? now : null,
      updatedAt: now,
    });
    if (target?.isCompleted) {
      triggerFeedback({ kind: 'celebrate', color: '#1e3a8a', label: 'Task completed!' });
    }
    toast.success(target ? `Moved to ${target.name}` : 'Moved to In Backlog', {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask({
            ...task,
            stageId: prevStageId,
            subBucketId: prevBucketId,
            completedAt: prevCompletedAt,
            updatedAt: new Date().toISOString(),
          });
        },
      },
    });
  };

  const handleDelete = async () => {
    const snapshot = { ...task };
    await deleteTask(task.id);
    toast.success(`Deleted "${snapshot.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask(snapshot);
        },
      },
    });
  };

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          className={cn(
            'clarity-select-content z-50 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl ring-1 ring-black/8 dark:ring-white/10',
            compact ? 'min-w-[170px] p-1' : 'min-w-[205px] p-1.5',
          )}
        >
          <ContextMenu.Label
            className={cn(
              'font-bold uppercase tracking-wider text-muted-foreground',
              compact ? 'px-2 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]',
            )}
          >
            Schedule
          </ContextMenu.Label>
          <ContextMenu.Item
            onSelect={() => void setDueDate(todayISO(), `Due today: "${task.title}"`)}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg font-medium outline-none transition-colors hover:bg-accent focus:bg-accent',
              compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
            )}
          >
            <Sun className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5', 'text-[#1e3a8a] dark:text-[#93b4f8]')} />
            <span>Due Today</span>
          </ContextMenu.Item>
          <ContextMenu.Item
            onSelect={() => void setDueDate(getTomorrowISO(), `Due tomorrow: "${task.title}"`)}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg font-medium outline-none transition-colors hover:bg-accent focus:bg-accent',
              compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
            )}
          >
            <Calendar className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5', 'text-[#854d0e] dark:text-[#e6c27a]')} />
            <span>Due Tomorrow</span>
          </ContextMenu.Item>
          {task.dueDate && (
            <ContextMenu.Item
              onSelect={() => void setDueDate(null, 'Cleared due date')}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-lg font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus:bg-accent',
                compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
              )}
            >
              <X className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
              <span>Clear Due Date</span>
            </ContextMenu.Item>
          )}

          <ContextMenu.Separator className={cn(compact ? 'my-1' : 'my-1.5', 'h-px bg-border/80')} />

          <ContextMenu.Label
            className={cn(
              'flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted-foreground',
              compact ? 'px-2 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]',
            )}
          >
            <Layers className="h-3 w-3" />
            Move Stage
          </ContextMenu.Label>
          <ContextMenu.Item
            onSelect={() => void moveStage('')}
            className={cn(
              'flex cursor-pointer items-center justify-between gap-2 rounded-lg font-medium outline-none transition-colors hover:bg-accent focus:bg-accent',
              compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
              !task.stageId && 'bg-secondary/70 font-semibold',
            )}
          >
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full border border-dashed border-muted-foreground" />
              <span>In Backlog</span>
            </span>
            {!task.stageId && <span className="text-[9.5px] text-muted-foreground">Current</span>}
          </ContextMenu.Item>
          {stages.map((s) => {
            const active = s.id === task.stageId;
            return (
              <ContextMenu.Item
                key={s.id}
                onSelect={() => void moveStage(s.id)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-lg font-medium outline-none transition-colors hover:bg-accent focus:bg-accent',
                  compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
                  active && 'bg-secondary/70 font-semibold',
                )}
              >
                <span className="flex items-center gap-2">
                  <span className={cn('h-2 w-2 rounded-full', getStageDotClass(s.color))} />
                  <span>{s.name}</span>
                </span>
                {active && <span className="text-[9.5px] text-muted-foreground">Current</span>}
              </ContextMenu.Item>
            );
          })}

          <ContextMenu.Separator className={cn(compact ? 'my-1' : 'my-1.5', 'h-px bg-border/80')} />

          <ContextMenu.Item
            onSelect={() => {
              const target = isDone ? openStage : completedStage;
              if (target) void moveStage(target.id);
            }}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg font-medium outline-none transition-colors hover:bg-accent focus:bg-accent',
              compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
            )}
          >
            <CheckCircle2 className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5', 'text-[#14532d] dark:text-[#86c9a0]')} />
            <span>{isDone ? 'Undo Completion' : 'Mark Complete'}</span>
          </ContextMenu.Item>

          <ContextMenu.Item
            onSelect={() => void handleDelete()}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg font-medium text-destructive outline-none transition-colors hover:bg-destructive/10 focus:bg-destructive/10',
              compact ? 'px-2 py-1 text-[11px]' : 'px-2 py-1.5 text-xs',
            )}
          >
            <Trash2 className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
            <span>Delete Task</span>
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
