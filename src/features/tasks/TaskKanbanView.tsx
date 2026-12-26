import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, CheckCircle2, Flag, ListChecks, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { cn, formatShortDate, todayISO } from '@/lib/utils';
import type { KanbanStage, Task } from '@/types/models';
import { getStageColorToken } from './stageColors';

interface TaskKanbanViewProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
  onQuickAddInStage: (stageId: string) => void;
}

function KanbanCard({
  task,
  isDone,
  milestoneTitle,
  onClick,
  isOverlay = false,
}: {
  task: Task;
  isDone: boolean;
  milestoneTitle?: string;
  onClick?: () => void;
  isOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task },
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const subtasksDone = task.subtasks.filter((s) => s.completed).length;
  const isOverdue = !isDone && task.dueDate !== null && task.dueDate < todayISO();

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      onClick={onClick}
      className={cn(
        'group rounded-xl border border-border/90 bg-card p-3.5 shadow-2xs transition-all duration-150 cursor-grab active:cursor-grabbing hover:-translate-y-[1px] hover:border-ring/70 hover:shadow-sm',
        isDragging && 'opacity-30',
        isOverlay && 'rotate-[1.5deg] scale-[1.02] shadow-2xl ring-1 ring-border',
      )}
    >
      <div className="flex items-start gap-2">
        {isDone && (
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
        )}
        <p
          className={cn(
            'text-[13.5px] font-semibold leading-snug text-foreground',
            isDone && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </p>
      </div>

      {task.description && (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {task.description}
        </p>
      )}

      {(task.dueDate || task.subtasks.length > 0 || milestoneTitle) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2.5 text-[11px] text-muted-foreground">
          {task.dueDate && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md bg-secondary/70 px-1.5 py-0.5 font-medium',
                isOverdue && 'bg-red-500/12 text-red-600 dark:text-red-400',
              )}
            >
              <Calendar className="h-3 w-3" />
              {formatShortDate(task.dueDate)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary/70 px-1.5 py-0.5 font-medium">
              <ListChecks className="h-3 w-3" />
              {subtasksDone}/{task.subtasks.length}
            </span>
          )}
          {milestoneTitle && (
            <span className="inline-flex max-w-[140px] items-center gap-1 truncate rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-violet-700 dark:text-violet-300">
              <Flag className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{milestoneTitle}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function KanbanColumn({
  stage,
  tasks,
  milestoneMap,
  onSelectTask,
  onQuickAdd,
}: {
  stage: KanbanStage;
  tasks: Task[];
  milestoneMap: Map<string, string>;
  onSelectTask: (task: Task) => void;
  onQuickAdd: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `stage:${stage.id}`,
    data: { type: 'stage', stageId: stage.id },
  });

  const colorToken = getStageColorToken(stage.color);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl border border-border/85 bg-muted/35 transition-all duration-150',
        isOver && 'border-ring bg-accent/55 ring-1 ring-ring/40',
      )}
    >
      {/* Subtle colored top accent bar */}
      <div className={cn('h-1 w-full', colorToken.barClass)} />

      {/* Clear, Bold Column Header */}
      <div className="flex items-center justify-between px-3.5 pb-2.5 pt-3">
        <div className="flex items-center gap-2">
          <span className={cn('h-2.5 w-2.5 rounded-full', colorToken.dotClass)} />
          <h3 className="font-display text-[14px] font-bold tracking-[-0.015em] text-foreground">
            {stage.name}
          </h3>
          <span
            className={cn(
              'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums',
              colorToken.badgeClass,
            )}
          >
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onQuickAdd}
          className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
          title={`Add task to ${stage.name}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Cards container */}
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[140px] flex-1 flex-col gap-2.5 px-2.5 pb-2.5">
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/70 py-8 text-center text-[11px] text-muted-foreground/70">
              Drop tasks here
            </div>
          ) : (
            tasks.map((task) => (
              <KanbanCard
                key={task.id}
                task={task}
                isDone={stage.isCompleted}
                milestoneTitle={task.milestoneId ? milestoneMap.get(task.milestoneId) : undefined}
                onClick={() => onSelectTask(task)}
              />
            ))
          )}
        </div>
      </SortableContext>

      {/* Subtle footer quick-add */}
      <button
        type="button"
        onClick={onQuickAdd}
        className="mx-2.5 mb-2.5 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        Add task
      </button>
    </div>
  );
}

export function TaskKanbanView({
  tasks,
  onSelectTask,
  onQuickAddInStage,
}: TaskKanbanViewProps) {
  const { stages, milestones, saveTask } = useWorkspace();
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
  );

  const milestoneMap = new Map(milestones.map((m) => [m.id, m.title]));
  const activeTask = activeTaskId ? tasks.find((t) => t.id === activeTaskId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id));
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTaskId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedTask = tasks.find((t) => t.id === String(active.id));
    if (!draggedTask) return;

    const overId = String(over.id);
    let destinationStageId: string | null = null;

    if (overId.startsWith('stage:')) {
      destinationStageId = overId.replace('stage:', '');
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) destinationStageId = overTask.stageId;
    }

    if (!destinationStageId || destinationStageId === draggedTask.stageId) return;

    const destStage = stages.find((s) => s.id === destinationStageId);
    await saveTask({
      ...draggedTask,
      stageId: destinationStageId,
      updatedAt: new Date().toISOString(),
    });
    if (destStage) {
      toast.success(`Moved to ${destStage.name}`);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => {
          const columnTasks = tasks.filter((t) => t.stageId === stage.id);
          return (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              tasks={columnTasks}
              milestoneMap={milestoneMap}
              onSelectTask={onSelectTask}
              onQuickAdd={() => onQuickAddInStage(stage.id)}
            />
          );
        })}
      </div>

      <DragOverlay>
        {activeTask ? (
          <KanbanCard
            task={activeTask}
            isDone={stages.find((s) => s.id === activeTask.stageId)?.isCompleted ?? false}
            milestoneTitle={
              activeTask.milestoneId ? milestoneMap.get(activeTask.milestoneId) : undefined
            }
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
