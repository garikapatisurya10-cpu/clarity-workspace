import { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  Calendar,
  CheckCircle2,
  Flag,
  Layers,
  ListChecks,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DatePicker } from '@/components/ui/date-picker';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { useWorkspace } from '@/data/DataProvider';
import { createId, cn, focusInputAtEnd } from '@/lib/utils';
import type { Task } from '@/types/models';
import { getStageDotClass } from './stageColors';

interface TaskDetailSheetProps {
  task: Task | null;
  onClose: () => void;
}

export function TaskDetailSheet({ task, onClose }: TaskDetailSheetProps) {
  const { stages, milestones, events, saveTask, deleteTask } = useWorkspace();
  const { triggerFeedback } = useFeedbackBurst();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [stageId, setStageId] = useState('');
  const [milestoneId, setMilestoneId] = useState('');
  const [eventId, setEventId] = useState('');
  const [newSubtask, setNewSubtask] = useState('');
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setDueDate(task.dueDate ?? '');
    setStageId(task.stageId);
    setMilestoneId(task.milestoneId ?? '');
    setEventId(task.eventId ?? '');
    setNewSubtask('');
  }, [task]);

  if (!task) return null;

  const currentStage = stages.find((s) => s.id === stageId);
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const openStage = stages.find((s) => !s.isCompleted) ?? stages[0];
  const isDone = currentStage?.isCompleted ?? false;

  const persist = async (patch: Partial<Task>) => {
    await saveTask({
      ...task,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleComplete = async () => {
    const nextStage = isDone ? openStage : completedStage;
    if (!nextStage) return;
    const prevStageId = task.stageId;
    const prevCompletedAt = task.completedAt ?? null;
    const now = new Date().toISOString();
    const nextCompletedAt = isDone ? null : now;
    setStageId(nextStage.id);
    await persist({ stageId: nextStage.id, completedAt: nextCompletedAt });
    if (!isDone) {
      triggerFeedback({ kind: 'celebrate', color: '#1e3a8a', label: 'Task completed!' });
    }
    toast.success(isDone ? `Moved to ${nextStage.name}` : `Completed "${title || task.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          setStageId(prevStageId);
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

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    const updated = [...task.subtasks, { id: createId(), title: trimmed, completed: false }];
    await persist({ subtasks: updated });
    setNewSubtask('');
  };

  const handleToggleSubtask = async (subId: string) => {
    const updated = task.subtasks.map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s,
    );
    await persist({ subtasks: updated });
  };

  const handleDeleteSubtask = async (subId: string) => {
    const updated = task.subtasks.filter((s) => s.id !== subId);
    await persist({ subtasks: updated });
  };

  const handleDeleteTask = async () => {
    const snapshot = { ...task };
    await deleteTask(task.id);
    onClose();
    toast.success(`Deleted "${snapshot.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask(snapshot);
        },
      },
    });
  };

  const doneCount = task.subtasks.filter((s) => s.completed).length;

  return (
    <Sheet open={!!task} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="flex flex-col p-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          window.requestAnimationFrame(() => focusInputAtEnd(titleInputRef.current));
        }}
      >
        <SheetTitle className="sr-only">Task Details</SheetTitle>

        {/* Clean macOS Inspector Header */}
        <div className="border-b border-border/80 px-6 pb-4 pt-5 pr-14">
          <div className="mb-2 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleComplete}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer active:scale-95',
                isDone
                  ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-border bg-secondary/70 text-muted-foreground hover:border-foreground/30 hover:text-foreground',
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isDone ? 'Completed' : 'Mark complete'}
            </button>
            {currentStage ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className={cn('h-2 w-2 rounded-full', getStageDotClass(currentStage.color))} />
                {currentStage.name}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className="h-2 w-2 rounded-full border border-dashed border-muted-foreground" />
                In Backlog
              </span>
            )}
          </div>

          <input
            ref={titleInputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title.trim() !== task.title) {
                persist({ title: title.trim() });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            placeholder="Task heading..."
            className={cn(
              'font-display w-full border-0 bg-transparent p-0 text-[21px] font-extrabold tracking-[-0.025em] text-foreground placeholder:text-muted-foreground/45 focus:outline-none',
              isDone && 'text-muted-foreground line-through',
            )}
          />
        </div>

        {/* Scrollable Inspector Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Structured Properties Card */}
          <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-muted/25">
            {/* Stage */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                <Layers className="h-4 w-4 shrink-0 text-muted-foreground/80" />
                Stage
              </label>
              <Select
                value={stageId || '__backlog__'}
                onValueChange={(val) => {
                  const nextStageId = val === '__backlog__' ? '' : val;
                  const targetStage = stages.find((s) => s.id === nextStageId);
                  setStageId(nextStageId);
                  persist({
                    stageId: nextStageId,
                    subBucketId: targetStage?.subBuckets?.[0]?.id ?? null,
                    completedAt: targetStage?.isCompleted ? new Date().toISOString() : null,
                  });
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select stage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__backlog__">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full border border-dashed border-muted-foreground" />
                      In Backlog (No Stage)
                    </span>
                  </SelectItem>
                  {stages.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="inline-flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full', getStageDotClass(s.color))} />
                        {s.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Due Date */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0 text-muted-foreground/80" />
                Due date
              </label>
              <DatePicker
                value={dueDate || null}
                onChange={(next) => {
                  setDueDate(next ?? '');
                  persist({ dueDate: next });
                }}
                placeholder="No due date"
                className="w-48"
              />
            </div>

            {/* Milestone */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                <Flag className="h-4 w-4 shrink-0 text-muted-foreground/80" />
                Milestone
              </label>
              <Select
                value={milestoneId || '__none__'}
                onValueChange={(val) => {
                  const next = val === '__none__' ? '' : val;
                  setMilestoneId(next);
                  const linkedMs = milestones.find((m) => m.id === next);
                  const nextEvent = linkedMs?.eventId ?? (eventId || null);
                  if (linkedMs?.eventId) setEventId(linkedMs.eventId);
                  persist({ milestoneId: next || null, eventId: nextEvent });
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {milestones.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Event */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0 text-muted-foreground/80" />
                Event
              </label>
              <Select
                value={eventId || '__none__'}
                onValueChange={(val) => {
                  const next = val === '__none__' ? '' : val;
                  setEventId(next);
                  persist({ eventId: next || null });
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {events.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>
                      {ev.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Description Section */}
          <div className="space-y-2">
            <label className="font-display flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <AlignLeft className="h-3.5 w-3.5" />
              Description
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => {
                if (description !== task.description) {
                  persist({ description });
                }
              }}
              placeholder="Write context, notes, or links..."
              className="min-h-[112px] resize-none rounded-2xl border-border bg-background/60 p-3.5 text-sm leading-relaxed"
            />
          </div>

          {/* Subtasks Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-display flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <ListChecks className="h-3.5 w-3.5" />
                Subtasks
              </label>
              {task.subtasks.length > 0 && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums text-foreground">
                  {doneCount}/{task.subtasks.length}
                </span>
              )}
            </div>

            {task.subtasks.length > 0 && (
              <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border bg-background/60">
                <AnimatePresence initial={false}>
                  {task.subtasks.map((sub) => (
                    <motion.div
                      key={sub.id}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.16 }}
                      className="group flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-accent/50"
                    >
                      <Checkbox
                        checked={sub.completed}
                        onCheckedChange={() => handleToggleSubtask(sub.id)}
                        className="h-4.5 w-4.5 rounded-md"
                      />
                      <span
                        onClick={() => handleToggleSubtask(sub.id)}
                        className={cn(
                          'flex-1 text-sm font-medium transition-colors cursor-pointer select-none',
                          sub.completed && 'text-muted-foreground line-through',
                        )}
                      >
                        {sub.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubtask(sub.id)}
                        className="rounded-lg p-1.5 text-muted-foreground opacity-60 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 cursor-pointer"
                        title="Remove subtask"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            <form onSubmit={handleAddSubtask} className="flex gap-2">
              <Input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add a subtask..."
                className="h-10 rounded-xl bg-background/60 text-sm"
              />
              <Button
                type="submit"
                variant="secondary"
                className="h-10 rounded-xl px-4 font-semibold"
                disabled={!newSubtask.trim()}
              >
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </form>
          </div>
        </div>

        {/* Sticky Footer with Clear Primary & Secondary CTAs */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-6 py-4">
          <Button
            type="button"
            variant="destructive-outline"
            onClick={handleDeleteTask}
          >
            <Trash2 className="h-4 w-4" />
            Delete task
          </Button>
          <Button
            type="button"
            variant="default"
            onClick={onClose}
            className="px-6"
          >
            Done
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
