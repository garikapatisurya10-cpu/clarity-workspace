import { useState } from 'react';
import { Columns3, List, Plus, SlidersHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspace } from '@/data/DataProvider';
import { cn, createId } from '@/lib/utils';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { TasksIcon } from '@/components/brand/SectionIcons';
import { SectionHeaderBand } from '@/components/shared/SectionHeaderBand';
import type { Task } from '@/types/models';
import { TaskListView } from './TaskListView';
import { TaskKanbanView } from './TaskKanbanView';
import { TaskDetailSheet } from './TaskDetailSheet';
import { KanbanSettingsSheet } from './KanbanSettingsSheet';

type ViewMode = 'list' | 'kanban';

export function TasksPage() {
  const { tasks, stages, milestones, saveTask } = useWorkspace();
  const [view, setView] = useState<ViewMode>('list');
  const [kanbanByMilestone, setKanbanByMilestone] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [stageSettingsOpen, setStageSettingsOpen] = useState(false);

  const selectedTask = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) ?? null : null;

  const createTask = async (
    title: string,
    stageId?: string,
    milestoneId?: string | null,
    subBucketId?: string | null,
  ) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    // Quick-added tasks without an explicit Kanban stage go to In Backlog ('') so they don't crowd Kanban
    const targetStageId = stageId ?? '';
    const linkedMs = milestoneId ? milestones.find((m) => m.id === milestoneId) : null;
    const now = new Date().toISOString();
    const nextTask: Task = {
      id: createId(),
      title: trimmed,
      description: '',
      subtasks: [],
      dueDate: null,
      stageId: targetStageId,
      subBucketId: subBucketId ?? null,
      order: tasks.length,
      milestoneId: milestoneId ?? null,
      eventId: linkedMs?.eventId ?? null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await saveTask(nextTask);
    toast.success(targetStageId ? 'Task added' : 'Added to Backlog');
    return nextTask;
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await createTask(quickTitle);
    setQuickTitle('');
  };

  const handleQuickAddInStage = async (
    stageId: string,
    milestoneId?: string | null,
    subBucketId?: string | null,
  ) => {
    const created = await createTask('Untitled task', stageId, milestoneId, subBucketId);
    if (created) setSelectedTaskId(created.id);
  };

  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-5 px-5 py-6 md:px-7 md:py-7',
        view === 'kanban' ? 'max-w-none' : 'max-w-5xl',
      )}
    >
      {/* Option B + Organic Bristle Wave Header Band */}
      <SectionHeaderBand
        colorFrom="#1e3a8a"
        colorTo="#172e6e"
        title="Tasks"
        subtitle={`${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} across ${stages.length} stages`}
        fontClass={SECTION_THEMES.tasks.fontClass}
        icon={<TasksIcon inverted className="h-5 w-5" />}
        actions={
          <>
            <div className="relative inline-flex items-center rounded-xl bg-white/14 p-1 ring-1 ring-white/15">
              {(['list', 'kanban'] as const).map((mode) => {
                const active = view === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setView(mode)}
                    className={cn(
                      'relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                      active ? 'text-[#1e3a8a]' : 'text-white/85 hover:text-white',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="tasks-view-pill"
                        transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-xs"
                      />
                    )}
                    {mode === 'list' ? (
                      <List className="relative z-10 h-3.5 w-3.5" />
                    ) : (
                      <Columns3 className="relative z-10 h-3.5 w-3.5" />
                    )}
                    <span className="relative z-10 capitalize">{mode}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStageSettingsOpen(true)}
              title="Configure Kanban stages"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white ring-1 ring-white/20 transition-all hover:bg-white/25 active:scale-[0.97] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Stages</span>
            </button>
          </>
        }
      />

      {/* Quick Add Bar */}
      <form onSubmit={handleQuickSubmit} className="flex gap-2">
        <Input
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Add a task and press Enter..."
          className="h-10 rounded-xl bg-card"
        />
        <Button
          type="submit"
          className={cn('h-10 rounded-xl px-4 font-semibold', SECTION_THEMES.tasks.ctaClass)}
          disabled={!quickTitle.trim()}
        >
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </form>

      {/* Smooth View Switch without mode="wait" flicker */}
      <motion.div
        key={view}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
      >
        {view === 'list' ? (
          <TaskListView tasks={tasks} onSelectTask={(t) => setSelectedTaskId(t.id)} />
        ) : (
          <div className="space-y-3">
            {milestones.length > 0 && (
              <div className="flex items-center justify-end">
                <div className="inline-flex items-center rounded-xl border border-border bg-card p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setKanbanByMilestone(false)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer',
                      !kanbanByMilestone
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    Single Board
                  </button>
                  <button
                    type="button"
                    onClick={() => setKanbanByMilestone(true)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer',
                      kanbanByMilestone
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    By Milestone
                  </button>
                </div>
              </div>
            )}
            <TaskKanbanView
              tasks={tasks}
              groupByMilestone={kanbanByMilestone}
              onSelectTask={(t) => setSelectedTaskId(t.id)}
              onQuickAddInStage={handleQuickAddInStage}
            />
          </div>
        )}
      </motion.div>

      <TaskDetailSheet task={selectedTask} onClose={() => setSelectedTaskId(null)} />
      <KanbanSettingsSheet open={stageSettingsOpen} onOpenChange={setStageSettingsOpen} />
    </div>
  );
}
