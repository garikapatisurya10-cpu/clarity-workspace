import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, CheckCircle2, ChevronDown, ChevronRight, Inbox, ListChecks, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { useFeedbackBurst } from '@/components/shared/FeedbackBurst';
import { cn, formatShortDate, todayISO } from '@/lib/utils';
import type { KanbanStage, KanbanSubBucket, Task } from '@/types/models';
import { getStageColorToken, type StageColorToken } from './stageColors';
import { TaskContextMenu } from './TaskContextMenu';

interface TaskKanbanViewProps {
  tasks: Task[];
  groupByMilestone?: boolean;
  onSelectTask: (task: Task) => void;
  onQuickAddInStage: (
    stageId: string,
    milestoneId?: string | null,
    subBucketId?: string | null,
  ) => void;
}

/**
 * Reliable multi-container collision detection:
 * 1. `pointerWithin` first so hovering an empty column or a Delegate sub-lane ALWAYS matches it.
 *    When multiple nested containers match, prefer the most specific sub-bucket (`:bucket:`).
 * 2. Fallback to `rectIntersection`, then `closestCenter`.
 */
const kanbanCollisionDetection: CollisionDetection = (args) => {
  const prioritize = (collisions: ReturnType<typeof pointerWithin>) => {
    if (collisions.length <= 1) return collisions;
    const buckets = collisions.filter((c) => String(c.id).includes(':bucket:'));
    if (buckets.length > 0) return buckets;
    const stages = collisions.filter(
      (c) => String(c.id).startsWith('stage:') || String(c.id).startsWith('lane:'),
    );
    if (stages.length > 0) return stages;
    return collisions;
  };

  const pointerHits = pointerWithin(args);
  if (pointerHits.length > 0) return prioritize(pointerHits);

  const rectHits = rectIntersection(args);
  if (rectHits.length > 0) return prioritize(rectHits);

  return closestCenter(args);
};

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

  const innerCard = (
    <div
      onClick={onClick}
      className={cn(
        'group rounded-xl border p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-[1px] hover:shadow-sm',
        colorToken.cardGradientClass,
        justLanded && 'clarity-kanban-wash',
        isOverlay && 'rotate-[1.2deg] scale-[1.03] shadow-2xl ring-2 ring-foreground/20',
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

  if (isOverlay) return innerCard;

  // Keep @dnd-kit ref & pointer listeners on the outer div so Radix ContextMenu never intercepts drag start
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        'touch-none select-none cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-30',
      )}
    >
      <TaskContextMenu task={task}>{innerCard}</TaskContextMenu>
    </div>
  );
}

function SubBucketZone({
  droppableId,
  bucket,
  stage,
  tasks,
  colorToken,
  isDraggingAny,
  milestoneMap,
  eventMap,
  milestoneParentEventMap,
  recentlyMovedId,
  onSelectTask,
  onQuickAdd,
  onRenameBucket,
}: {
  droppableId: string;
  bucket: KanbanSubBucket;
  stage: KanbanStage;
  tasks: Task[];
  colorToken: StageColorToken;
  isDraggingAny: boolean;
  milestoneMap: Map<string, string>;
  eventMap: Map<string, string>;
  milestoneParentEventMap: Map<string, string>;
  recentlyMovedId: string | null;
  onSelectTask: (task: Task) => void;
  onQuickAdd: () => void;
  onRenameBucket: (nextName: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: { type: 'bucket', stageId: stage.id, subBucketId: bucket.id },
  });
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(bucket.name);

  const commitRename = () => {
    setEditing(false);
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== bucket.name) {
      onRenameBucket(trimmed);
    } else {
      setDraftName(bucket.name);
    }
  };

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-col gap-2 rounded-xl border border-black/8 bg-black/[0.025] p-2.5 transition-all duration-200 dark:border-white/10 dark:bg-white/[0.025]',
        isDraggingAny && 'border-dashed',
        isOver &&
          'scale-[1.01] border-solid border-foreground/35 bg-foreground/[0.06] ring-2 ring-foreground/20 shadow-sm',
      )}
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {editing ? (
            <input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') {
                  setDraftName(bucket.name);
                  setEditing(false);
                }
              }}
              autoFocus
              className="h-6 w-full rounded-md border border-border bg-background px-1.5 text-[11.5px] font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(bucket.name);
                setEditing(true);
              }}
              title="Click to rename person / sub-lane"
              className="truncate rounded px-1 py-0.5 text-left text-[11.5px] font-bold tracking-tight text-foreground/90 transition-colors hover:bg-foreground/8 cursor-pointer"
            >
              {bucket.name}
            </button>
          )}
          <span className="shrink-0 rounded-full bg-foreground/8 px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-muted-foreground">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onQuickAdd}
          className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground cursor-pointer"
          title={`Add task to ${bucket.name}`}
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[64px] flex-col gap-2">
          {tasks.map((task) => {
            const evId =
              task.eventId ??
              (task.milestoneId ? milestoneParentEventMap.get(task.milestoneId) : undefined);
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
            <div
              className={cn(
                'flex flex-1 items-center justify-center rounded-lg border border-dashed py-3 text-[10.5px] transition-colors',
                isOver
                  ? 'border-foreground/35 bg-foreground/[0.04] font-semibold text-foreground'
                  : 'border-black/10 text-muted-foreground/60 dark:border-white/10',
              )}
            >
              {isOver ? `Drop for ${bucket.name}` : `Drag to ${bucket.name}`}
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function KanbanColumn({
  droppableId,
  stage,
  tasks,
  isDraggingAny,
  isHighlighted,
  milestoneMap,
  eventMap,
  milestoneParentEventMap,
  recentlyMovedId,
  onSelectTask,
  onQuickAdd,
  onRenameBucket,
}: {
  droppableId: string;
  stage: KanbanStage;
  tasks: Task[];
  isDraggingAny: boolean;
  isHighlighted: boolean;
  milestoneMap: Map<string, string>;
  eventMap: Map<string, string>;
  milestoneParentEventMap: Map<string, string>;
  recentlyMovedId: string | null;
  onSelectTask: (task: Task) => void;
  onQuickAdd: (subBucketId?: string | null) => void;
  onRenameBucket: (bucketId: string, nextName: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: { type: 'stage', stageId: stage.id },
  });

  const colorToken = getStageColorToken(stage.color);
  const activeTarget = isOver || isHighlighted;
  const subBuckets = stage.subBuckets && stage.subBuckets.length > 0 ? stage.subBuckets : null;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-w-[272px] flex-1 flex-col rounded-2xl border transition-all duration-200',
        colorToken.columnBgClass,
        activeTarget && 'ring-2 ring-foreground/30 shadow-lg brightness-[1.04]',
      )}
    >
      {/* Frozen (Sticky) Column Header as page scrolls infinitely */}
      <div
        className={cn(
          'sticky top-0 z-20 overflow-hidden rounded-t-2xl border-b border-black/6 backdrop-blur-md transition-colors dark:border-white/8',
          colorToken.columnBgClass,
        )}
      >
        <div
          className={cn(
            'h-1.5 w-full transition-opacity',
            colorToken.barClass,
            activeTarget && 'opacity-100',
          )}
        />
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
          <div className="flex items-center gap-1">
            {activeTarget && isDraggingAny && (
              <span className="rounded-full bg-foreground/12 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                Move here
              </span>
            )}
            <button
              type="button"
              onClick={() => onQuickAdd(subBuckets?.[0]?.id ?? null)}
              className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-black/6 hover:text-foreground dark:hover:bg-white/10 cursor-pointer"
              title={`Add task to ${stage.name}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Column Body — no nested vertical scroll trap; scrolls cleanly with the page */}
      {subBuckets ? (
        <div className="flex flex-1 flex-col gap-2.5 p-3">
          {subBuckets.map((bucket, idx) => {
            const bucketTasks = tasks.filter((t) => {
              if (t.subBucketId) return t.subBucketId === bucket.id;
              // Tasks in a split stage without a subBucketId default gracefully to the first sub-lane
              return idx === 0;
            });
            return (
              <SubBucketZone
                key={bucket.id}
                droppableId={`${droppableId}:bucket:${bucket.id}`}
                bucket={bucket}
                stage={stage}
                tasks={bucketTasks}
                colorToken={colorToken}
                isDraggingAny={isDraggingAny}
                milestoneMap={milestoneMap}
                eventMap={eventMap}
                milestoneParentEventMap={milestoneParentEventMap}
                recentlyMovedId={recentlyMovedId}
                onSelectTask={onSelectTask}
                onQuickAdd={() => onQuickAdd(bucket.id)}
                onRenameBucket={(name) => onRenameBucket(bucket.id, name)}
              />
            );
          })}
        </div>
      ) : (
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <div className="flex min-h-[180px] flex-1 flex-col gap-2.5 p-3">
            {tasks.map((task) => {
              const evId =
                task.eventId ??
                (task.milestoneId ? milestoneParentEventMap.get(task.milestoneId) : undefined);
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
              <div
                className={cn(
                  'flex flex-1 items-center justify-center rounded-xl border border-dashed py-10 text-[11px] transition-colors',
                  activeTarget
                    ? 'border-foreground/35 bg-foreground/[0.04] font-semibold text-foreground'
                    : 'border-black/10 text-muted-foreground/70 dark:border-white/10',
                )}
              >
                {activeTarget ? `Drop into ${stage.name}` : 'Drop tasks here'}
              </div>
            )}
          </div>
        </SortableContext>
      )}
    </div>
  );
}

export function TaskKanbanView({
  tasks,
  groupByMilestone = false,
  onSelectTask,
  onQuickAddInStage,
}: TaskKanbanViewProps) {
  const { stages, milestones, events, saveTask, saveStage } = useWorkspace();
  const { triggerFeedback } = useFeedbackBurst();
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [overStageId, setOverStageId] = useState<string | null>(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});
  // Hidden by default so Backlog tasks never crowd the Kanban board unless explicitly opened
  const [showBacklog, setShowBacklog] = useState(false);

  const stageIdSet = useMemo(() => new Set(stages.map((s) => s.id)), [stages]);
  const backlogTasks = useMemo(
    () => tasks.filter((t) => !t.stageId || !stageIdSet.has(t.stageId)),
    [tasks, stageIdSet],
  );
  const backlogVirtualStage: KanbanStage = useMemo(
    () => ({
      id: '__backlog__',
      name: 'In Backlog',
      color: 'slate',
      order: -1,
      isCompleted: false,
    }),
    [],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 5 } }),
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
    const list: Array<{
      id: string;
      milestoneId: string | null;
      title: string;
      subtitle?: string;
      items: Task[];
    }> = milestones.map((m) => ({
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

  const parseDropTarget = (overId: string) => {
    let destinationStageId: string | null = null;
    let destinationMilestoneId: string | null | undefined = undefined;
    let destinationSubBucketId: string | null | undefined = undefined;

    if (overId.includes(':bucket:')) {
      const [prefix, bucketId] = overId.split(':bucket:');
      destinationSubBucketId = bucketId ?? null;
      if (prefix.startsWith('lane:')) {
        const parts = prefix.split(':');
        const laneId = parts[1];
        destinationStageId = parts[3] ?? null;
        destinationMilestoneId = laneId === '__general__' ? null : laneId;
      } else if (prefix.startsWith('stage:')) {
        destinationStageId = prefix.replace('stage:', '');
      }
    } else if (overId.startsWith('lane:')) {
      const parts = overId.split(':');
      const laneId = parts[1];
      destinationStageId = parts[3] ?? null;
      destinationMilestoneId = laneId === '__general__' ? null : laneId;
      destinationSubBucketId = null;
    } else if (overId.startsWith('stage:')) {
      destinationStageId = overId.replace('stage:', '');
      destinationSubBucketId = null;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) {
        destinationStageId = overTask.stageId;
        destinationSubBucketId = overTask.subBucketId ?? null;
        if (groupByMilestone) destinationMilestoneId = overTask.milestoneId;
      }
    }

    return { destinationStageId, destinationMilestoneId, destinationSubBucketId };
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id));
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!event.over) {
      setOverStageId(null);
      return;
    }
    const { destinationStageId } = parseDropTarget(String(event.over.id));
    setOverStageId(destinationStageId);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTaskId(null);
    setOverStageId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedTask = tasks.find((t) => t.id === String(active.id));
    if (!draggedTask) return;

    const { destinationStageId, destinationMilestoneId, destinationSubBucketId } = parseDropTarget(
      String(over.id),
    );
    if (destinationStageId === null) return;

    const isBacklogTarget = destinationStageId === '__backlog__' || destinationStageId === '';
    const resolvedStageId = isBacklogTarget ? '' : destinationStageId;
    const destStage = isBacklogTarget ? null : stages.find((s) => s.id === resolvedStageId) ?? null;
    const resolvedBucketId =
      destStage?.subBuckets && destStage.subBuckets.length > 0
        ? destinationSubBucketId ?? destStage.subBuckets[0].id
        : null;

    const stageChanged = resolvedStageId !== (draggedTask.stageId ?? '');
    const bucketChanged = (resolvedBucketId ?? null) !== (draggedTask.subBucketId ?? null);
    const milestoneChanged =
      destinationMilestoneId !== undefined && destinationMilestoneId !== draggedTask.milestoneId;

    if (!stageChanged && !bucketChanged && !milestoneChanged) return;

    setRecentlyMovedId(draggedTask.id);
    window.setTimeout(() => {
      setRecentlyMovedId((curr) => (curr === draggedTask.id ? null : curr));
    }, 620);

    const now = new Date().toISOString();
    const prevStageId = draggedTask.stageId;
    const prevBucketId = draggedTask.subBucketId ?? null;
    const prevMilestoneId = draggedTask.milestoneId;
    const prevCompletedAt = draggedTask.completedAt ?? null;

    await saveTask({
      ...draggedTask,
      stageId: resolvedStageId,
      subBucketId: resolvedBucketId,
      milestoneId:
        destinationMilestoneId !== undefined ? destinationMilestoneId : draggedTask.milestoneId,
      completedAt: destStage?.isCompleted ? now : null,
      updatedAt: now,
    });

    if (destStage?.isCompleted && stageChanged) {
      triggerFeedback({ kind: 'celebrate', color: '#1e3a8a', label: 'Task Completed' });
    }
    const bucketName = resolvedBucketId
      ? destStage?.subBuckets?.find((b) => b.id === resolvedBucketId)?.name
      : null;
    const destLabel = isBacklogTarget
      ? 'In Backlog'
      : bucketName
        ? `${destStage?.name} · ${bucketName}`
        : destStage?.name ?? 'stage';
    toast.success(`Moved to ${destLabel}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask({
            ...draggedTask,
            stageId: prevStageId,
            subBucketId: prevBucketId,
            milestoneId: prevMilestoneId,
            completedAt: prevCompletedAt,
            updatedAt: new Date().toISOString(),
          });
        },
      },
    });
  };

  const handleRenameBucket = async (stage: KanbanStage, bucketId: string, nextName: string) => {
    if (!stage.subBuckets) return;
    const nextBuckets = stage.subBuckets.map((b) =>
      b.id === bucketId ? { ...b, name: nextName } : b,
    );
    await saveStage({ ...stage, subBuckets: nextBuckets });
    toast.success(`Renamed lane to "${nextName}"`);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={kanbanCollisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragCancel={() => {
        setActiveTaskId(null);
        setOverStageId(null);
      }}
      onDragEnd={handleDragEnd}
    >
      {/* Quiet Collapsible "In Backlog" Drawer Toggle (hidden by default so Kanban stays uncluttered) */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowBacklog((s) => !s)}
          aria-expanded={showBacklog}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
            showBacklog
              ? 'border-foreground/25 bg-secondary text-foreground shadow-2xs'
              : 'border-dashed border-border/90 bg-card/60 text-muted-foreground hover:border-foreground/25 hover:bg-card hover:text-foreground',
          )}
        >
          <Inbox className="h-3.5 w-3.5" />
          <span>In Backlog</span>
          <span className="rounded-full bg-foreground/8 px-1.5 py-0.2 text-[10.5px] font-bold tabular-nums">
            {backlogTasks.length}
          </span>
          {showBacklog ? (
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 opacity-70" />
          )}
        </button>
      </div>

      {!groupByMilestone ? (
        <div className="flex w-full items-start gap-4 pb-10 pt-1">
          <AnimatePresence initial={false}>
            {showBacklog && (
              <motion.div
                key="backlog-column"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-w-[272px] flex-1"
              >
                <KanbanColumn
                  droppableId="stage:__backlog__"
                  stage={backlogVirtualStage}
                  tasks={backlogTasks}
                  isDraggingAny={Boolean(activeTaskId)}
                  isHighlighted={Boolean(
                    activeTaskId && overStageId === '__backlog__' && Boolean(activeTask?.stageId),
                  )}
                  milestoneMap={milestoneMap}
                  eventMap={eventMap}
                  milestoneParentEventMap={milestoneParentEventMap}
                  recentlyMovedId={recentlyMovedId}
                  onSelectTask={onSelectTask}
                  onQuickAdd={() => onQuickAddInStage('', null, null)}
                  onRenameBucket={() => {}}
                />
              </motion.div>
            )}
          </AnimatePresence>
          {stages.map((stage) => (
            <KanbanColumn
              key={stage.id}
              droppableId={`stage:${stage.id}`}
              stage={stage}
              tasks={tasks.filter((t) => t.stageId === stage.id)}
              isDraggingAny={Boolean(activeTaskId)}
              isHighlighted={Boolean(activeTaskId && overStageId === stage.id && activeTask?.stageId !== stage.id)}
              milestoneMap={milestoneMap}
              eventMap={eventMap}
              milestoneParentEventMap={milestoneParentEventMap}
              recentlyMovedId={recentlyMovedId}
              onSelectTask={onSelectTask}
              onQuickAdd={(subBucketId) => onQuickAddInStage(stage.id, null, subBucketId)}
              onRenameBucket={(bucketId, name) => void handleRenameBucket(stage, bucketId, name)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6 pb-10">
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
                  <div className="flex w-full items-start gap-4 pb-2 pt-0.5">
                    {showBacklog && (
                      <KanbanColumn
                        droppableId={`lane:${lane.id}:stage:__backlog__`}
                        stage={backlogVirtualStage}
                        tasks={lane.items.filter((t) => !t.stageId || !stageIdSet.has(t.stageId))}
                        isDraggingAny={Boolean(activeTaskId)}
                        isHighlighted={Boolean(
                          activeTaskId && overStageId === '__backlog__' && Boolean(activeTask?.stageId),
                        )}
                        milestoneMap={milestoneMap}
                        eventMap={eventMap}
                        milestoneParentEventMap={milestoneParentEventMap}
                        recentlyMovedId={recentlyMovedId}
                        onSelectTask={onSelectTask}
                        onQuickAdd={() => onQuickAddInStage('', lane.milestoneId, null)}
                        onRenameBucket={() => {}}
                      />
                    )}
                    {stages.map((stage) => (
                      <KanbanColumn
                        key={`${lane.id}-${stage.id}`}
                        droppableId={`lane:${lane.id}:stage:${stage.id}`}
                        stage={stage}
                        tasks={lane.items.filter((t) => t.stageId === stage.id)}
                        isDraggingAny={Boolean(activeTaskId)}
                        isHighlighted={Boolean(
                          activeTaskId && overStageId === stage.id && activeTask?.stageId !== stage.id,
                        )}
                        milestoneMap={milestoneMap}
                        eventMap={eventMap}
                        milestoneParentEventMap={milestoneParentEventMap}
                        recentlyMovedId={recentlyMovedId}
                        onSelectTask={onSelectTask}
                        onQuickAdd={(subBucketId) =>
                          onQuickAddInStage(stage.id, lane.milestoneId, subBucketId)
                        }
                        onRenameBucket={(bucketId, name) =>
                          void handleRenameBucket(stage, bucketId, name)
                        }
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
        {activeTask ? (
          <div className="w-[274px]">
            <KanbanCard
              task={activeTask}
              isDone={activeStage?.isCompleted ?? false}
              colorToken={getStageColorToken(activeStage?.color ?? 'slate')}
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
