import { useMemo, useState } from 'react';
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
import { Calendar, CheckCircle2, ChevronDown, ChevronRight, ListChecks, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { cn, formatShortDate, todayISO } from '@/lib/utils';
import type { KanbanStage, Task } from '@/types/models';
import { getStageColorToken, type StageColorToken } from './stageColors';
import { TaskContextMenu } from './TaskContextMenu';

interface TaskKanbanViewProps {
  tasks: Task[];
  groupByMilestone?: boolean;
  onSelectTask: (task: Task) => void;
  onQuickAddInStage: (stageId: string, milestoneId?: string | null) => void;
}

function KanbanCard({
  task,
  isDone,
  colorToken,
  milestoneTitle,
  eventTitle,
  onClick,
  isOverlay = false,
  justLanded = false,
}: {
  task: Task;
  isDone: boolean;
  colorToken: StageColorToken;
  milestoneTitle?: string;
  eventTitle?: string;
  onClick?: () => void;
  isOverlay?: boolean;
  justLanded?: boolean;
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

  const cardBody = (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      onClick={onClick}
      className={cn(
        'group rounded-xl border p-3.5 shadow-2xs transition-all duration-300 cursor-grab active:cursor-grabbing hover:-translate-y-[1px] hover:shadow-sm',
        colorToken.cardGradientClass,
        justLanded && 'clarity-kanban-wash',
        isDragging && 'opacity-30',
        isOverlay && 'rotate-[1.5deg] scale-[1.03] shadow-2xl ring-1 ring-border',
      )}
    >
      <div className="flex items-start gap-2">
        {isDone && (
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532d] dark:text-[#4ade80]" />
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

      {(task.dueDate || task.subtasks.length > 0 || milestoneTitle || eventTitle) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-black/5 pt-2.5 text-[11px] text-muted-foreground dark:border-white/10">
          {task.dueDate && (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium',
                isOverdue && 'text-red-600 dark:text-red-400',
              )}
            >
              <Calendar className="h-3 w-3" />
              {formatShortDate(task.dueDate)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1 font-medium">
              <ListChecks className="h-3 w-3" />
              {subtasksDone}/{task.subtasks.length}
            </span>
          )}
          {(eventTitle || milestoneTitle) && (
            <span className="inline-flex max-w-[190px] items-center gap-1 truncate text-[10.5px] font-medium text-muted-foreground/85">
              {eventTitle && (
                <span className="inline-flex items-center gap-1 truncate">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#854d0e]/75 dark:bg-[#e6c27a]/75" />
                  <span className="truncate">{eventTitle}</span>
                </span>
              )}
              {eventTitle && milestoneTitle && <span className="opacity-40">/</span>}
              {milestoneTitle && (
                <span className="inline-flex items-center gap-1 truncate">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7f1d1d]/75 dark:bg-[#fca5a5]/75" />
                  <span className="truncate">{milestoneTitle}</span>
                </span>
              )}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (isOverlay) return cardBody;
  return <TaskContextMenu task={task}>{cardBody}</TaskContextMenu>;
}

function KanbanColumn({
  droppableId,
  stage,
  tasks,
  milestoneMap,
  eventMap,
  milestoneParentEventMap,
  recentlyMovedId,
  onSelectTask,
  onQuickAdd,
}: {
  droppableId: string;
  stage: KanbanStage;
  tasks: Task[];
  milestoneMap: Map<string, string>;
  eventMap: Map<string, string>;
  milestoneParentEventMap: Map<string, string>;
  recentlyMovedId: string | null;
  onSelectTask: (task: Task) => void;
  onQuickAdd: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: { type: 'stage', stageId: stage.id },
  });

  const colorToken = getStageColorToken(stage.color);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex w-[292px] shrink-0 flex-col overflow-hidden rounded-2xl border transition-all duration-200',
        colorToken.columnBgClass,
        isOver && 'scale-[1.01] ring-2 ring-foreground/25',
      )}
    >
      <div className={cn('h-1.5 w-full', colorToken.barClass)} />

      <div className="flex items-center justify-between px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className={cn('h-2.5 w-2.5 rounded-full', colorToken.dotClass)} />
          <h3 className="font-display text-xs font-bold tracking-tight text-foreground">
            {stage.name}
          </h3>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums',
              colorToken.badgeClass,
            )}
          >
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onQuickAdd}
          className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-black/6 hover:text-foreground dark:hover:bg-white/10 cursor-pointer"
          title={`Add task to ${stage.name}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[160px] flex-1 flex-col gap-2.5 px-3 pb-3.5">
          {tasks.map((task) => {
            const evId =
              task.eventId ?? (task.milestoneId ? milestoneParentEventMap.get(task.milestoneId) : undefined);
            return (
              <KanbanCard
                key={task.id}
                task={task}
                isDone={stage.isCompleted}
                colorToken={colorToken}
                milestoneTitle={task.milestoneId ? milestoneMap.get(task.milestoneId) : undefined}
                eventTitle={evId ? eventMap.get(evId) : undefined}
                justLanded={recentlyMovedId === task.id}
                onClick={() => onSelectTask(task)}
              />
            );
          })}
          {tasks.length === 0 && (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-black/10 py-8 text-[11px] text-muted-foreground/70 dark:border-white/10">
              Drop tasks here
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export function TaskKanbanView({
  tasks,
  groupByMilestone = false,
  onSelectTask,
  onQuickAddInStage,
}: TaskKanbanViewProps) {
  const { stages, milestones, events, saveTask } = useWorkspace();
  const { triggerFeedback } = useFeedbackBurst();
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
  );

  const milestoneMap = useMemo(() => new Map(milestones.map((m) => [m.id, m.title])), [milestones]);
  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e.title])), [events]);
  const milestoneParentEventMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of milestones) {
      if (m.eventId) map.set(m.id, m.eventId);
    }
    return map;
  }, [milestones]);

  const activeTask = activeTaskId ? tasks.find((t) => t.id === activeTaskId) ?? null : null;
  const activeStage = activeTask ? stages.find((s) => s.id === activeTask.stageId) : null;

  const lanes = useMemo(() => {
    if (!groupByMilestone) return [];
    const list: Array<{ id: string; milestoneId: string | null; title: string; subtitle?: string; items: Task[] }> =
      milestones.map((m) => ({
        id: m.id,
        milestoneId: m.id,
        title: m.title,
        subtitle: m.eventId ? eventMap.get(m.eventId) : undefined,
        items: tasks.filter((t) => t.milestoneId === m.id),
      }));

    const unlinked = tasks.filter((t) => !t.milestoneId);
    if (unlinked.length > 0 || list.length === 0) {
      list.push({
        id: '__general__',
        milestoneId: null,
        title: 'General Tasks',
        items: unlinked,
      });
    }
    return list;
  }, [groupByMilestone, milestones, tasks, eventMap]);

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
    let destinationMilestoneId: string | null | undefined = undefined;

    if (overId.startsWith('lane:')) {
      // lane:<laneId>:stage:<stageId>
      const parts = overId.split(':');
      const laneId = parts[1];
      destinationStageId = parts[3] ?? null;
      destinationMilestoneId = laneId === '__general__' ? null : laneId;
    } else if (overId.startsWith('stage:')) {
      destinationStageId = overId.replace('stage:', '');
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) {
        destinationStageId = overTask.stageId;
        if (groupByMilestone) destinationMilestoneId = overTask.milestoneId;
      }
    }

    if (!destinationStageId) return;
    const stageChanged = destinationStageId !== draggedTask.stageId;
    const milestoneChanged =
      destinationMilestoneId !== undefined && destinationMilestoneId !== draggedTask.milestoneId;

    if (!stageChanged && !milestoneChanged) return;

    const destStage = stages.find((s) => s.id === destinationStageId);
    setRecentlyMovedId(draggedTask.id);
    window.setTimeout(() => {
      setRecentlyMovedId((curr) => (curr === draggedTask.id ? null : curr));
    }, 620);

    const now = new Date().toISOString();
    const prevStageId = draggedTask.stageId;
    const prevMilestoneId = draggedTask.milestoneId;
    const prevCompletedAt = draggedTask.completedAt ?? null;

    await saveTask({
      ...draggedTask,
      stageId: destinationStageId,
      milestoneId:
        destinationMilestoneId !== undefined ? destinationMilestoneId : draggedTask.milestoneId,
      completedAt: destStage?.isCompleted ? now : null,
      updatedAt: now,
    });

    if (destStage) {
      if (destStage.isCompleted && stageChanged) {
        triggerFeedback({ mode: 'task', color: '#1e3a8a', label: 'Task Completed' });
      }
      toast.success(`Moved to ${destStage.name}`, {
        action: {
          label: 'Undo',
          onClick: () => {
            void saveTask({
              ...draggedTask,
              stageId: prevStageId,
              milestoneId: prevMilestoneId,
              completedAt: prevCompletedAt,
              updatedAt: new Date().toISOString(),
            });
          },
        },
      });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {!groupByMilestone ? (
        <div className="flex gap-4 overflow-x-auto overscroll-x-contain pb-4 pt-1">
          {stages.map((stage) => (
            <KanbanColumn
              key={stage.id}
              droppableId={`stage:${stage.id}`}
              stage={stage}
              tasks={tasks.filter((t) => t.stageId === stage.id)}
              milestoneMap={milestoneMap}
              eventMap={eventMap}
              milestoneParentEventMap={milestoneParentEventMap}
              recentlyMovedId={recentlyMovedId}
              onSelectTask={onSelectTask}
              onQuickAdd={() => onQuickAddInStage(stage.id)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {lanes.map((lane) => {
            const isCollapsed = Boolean(collapsedLanes[lane.id]);
            return (
              <section key={lane.id} className="space-y-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedLanes((prev) => ({ ...prev, [lane.id]: !prev[lane.id] }))
                  }
                  className="flex items-center gap-2 px-1 text-left transition-colors hover:opacity-80 cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      lane.milestoneId ? 'bg-[#7f1d1d] dark:bg-[#fca5a5]' : 'bg-slate-400',
                    )}
                  />
                  <h3 className="font-display text-sm font-bold tracking-tight text-foreground">
                    {lane.title}
                  </h3>
                  {lane.subtitle && (
                    <span className="text-[11px] font-medium text-[#854d0e] dark:text-[#e6c27a]">
                      ◦ {lane.subtitle}
                    </span>
                  )}
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
                    {lane.items.length}
                  </span>
                </button>

                {!isCollapsed && (
                  <div className="flex gap-4 overflow-x-auto overscroll-x-contain pb-3 pt-0.5">
                    {stages.map((stage) => (
                      <KanbanColumn
                        key={`${lane.id}-${stage.id}`}
                        droppableId={`lane:${lane.id}:stage:${stage.id}`}
                        stage={stage}
                        tasks={lane.items.filter((t) => t.stageId === stage.id)}
                        milestoneMap={milestoneMap}
                        eventMap={eventMap}
                        milestoneParentEventMap={milestoneParentEventMap}
                        recentlyMovedId={recentlyMovedId}
                        onSelectTask={onSelectTask}
                        onQuickAdd={() => onQuickAddInStage(stage.id, lane.milestoneId)}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <DragOverlay dropAnimation={null}>
        {activeTask && activeStage ? (
          <div className="w-[274px]">
            <KanbanCard
              task={activeTask}
              isDone={activeStage.isCompleted}
              colorToken={getStageColorToken(activeStage.color)}
              milestoneTitle={
                activeTask.milestoneId ? milestoneMap.get(activeTask.milestoneId) : undefined
              }
              isOverlay
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
