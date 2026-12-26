import { useState } from 'react';
import { Calendar, CheckCircle2, Pencil, Plus, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useWorkspace } from '@/data/DataProvider';
import { evaluateHabit } from '@/lib/habits';
import { cn, formatRelativeCountdown, formatShortDate } from '@/lib/utils';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { MilestonesIcon } from '@/components/brand/SectionIcons';
import { SectionHeaderBand } from '@/components/shared/SectionHeaderBand';
import { CoverArtSurface } from '@/components/shared/CoverArt';
import type { Milestone } from '@/types/models';
import { MilestoneDialog } from './MilestoneDialog';

export function MilestonesPage() {
  const { milestones, tasks, stages, habits, habitLogs, saveMilestone } = useWorkspace();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);

  const completedStageIds = new Set(stages.filter((s) => s.isCompleted).map((s) => s.id));

  const toggleCompleted = async (m: Milestone) => {
    const next = !m.completed;
    await saveMilestone({ ...m, completed: next });
    toast.success(next ? `Milestone achieved: "${m.title}"` : 'Milestone reopened');
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-6 md:px-8 md:py-8">
      {/* Option B + Organic Bristle Wave Header Band */}
      <SectionHeaderBand
        colorFrom="#7f1d1d"
        colorTo="#631515"
        title="Milestones"
        subtitle="Long-term visions supported by your tasks and habits."
        fontClass={SECTION_THEMES.milestones.fontClass}
        icon={<MilestonesIcon inverted className="h-5 w-5" />}
        actions={
          <Button
            size="sm"
            className={cn('font-semibold', SECTION_THEMES.milestones.headerBtnClass)}
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Milestone
          </Button>
        }
      />

      {milestones.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center">
          <p className="text-sm font-medium">No milestones yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Define a target date for a future vision and link tasks or habits to it.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-4"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Create first milestone
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {milestones.map((m) => {
            const linkedTasks = tasks.filter((t) => t.milestoneId === m.id);
            const doneTasks = linkedTasks.filter((t) => completedStageIds.has(t.stageId)).length;
            const linkedHabits = habits.filter((h) => h.milestoneId === m.id);
            const countdown = formatRelativeCountdown(m.targetDate);
            const pct =
              linkedTasks.length > 0
                ? Math.round((doneTasks / linkedTasks.length) * 100)
                : m.completed
                  ? 100
                  : 0;

            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setEditing(m);
                  setDialogOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEditing(m);
                    setDialogOpen(true);
                  }
                }}
                className={cn(
                  'group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-2xs transition-all duration-150 hover:-translate-y-[1px] hover:border-ring/70 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
                  m.completed && 'opacity-75',
                )}
              >
                <CoverArtSurface
                  coverId={m.coverId}
                  fallbackSeed={m.id}
                  className="h-16 w-full"
                />
                <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompleted(m);
                        }}
                        className={cn(
                          'mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer',
                          m.completed
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-muted-foreground/45 hover:border-foreground',
                        )}
                        title={m.completed ? 'Mark active' : 'Mark achieved'}
                      >
                        {m.completed && <CheckCircle2 className="h-3.5 w-3.5" />}
                      </button>
                      <div>
                        <h3
                          className={cn(
                            'font-display text-[15px] font-bold tracking-[-0.01em] text-foreground',
                            m.completed && 'line-through text-muted-foreground',
                          )}
                        >
                          {m.title}
                        </h3>
                        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatShortDate(m.targetDate)}
                          </span>
                          <span>·</span>
                          <Badge
                            variant={
                              m.completed
                                ? 'success'
                                : countdown.days < 0
                                  ? 'warning'
                                  : 'outline'
                            }
                          >
                            {m.completed ? 'Achieved' : countdown.label}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditing(m);
                        setDialogOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 cursor-pointer"
                      title="Edit milestone"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {m.description && (
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      {m.description}
                    </p>
                  )}
                </div>

                {/* Linked Tasks & Habits Progress */}
                <div className="mt-4 space-y-3 border-t border-border/70 pt-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Linked tasks</span>
                      <span className="font-medium text-foreground">
                        {linkedTasks.length > 0
                          ? `${doneTasks} / ${linkedTasks.length} done (${pct}%)`
                          : 'None linked'}
                      </span>
                    </div>
                    {linkedTasks.length > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {linkedHabits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {linkedHabits.map((h) => {
                        const evalResult = evaluateHabit(h, habitLogs);
                        const variant =
                          evalResult.status === 'success' || evalResult.status === 'on-track'
                            ? 'success'
                            : evalResult.status === 'exceeded'
                              ? 'destructive'
                              : 'outline';
                        return (
                          <Badge key={h.id} variant={variant}>
                            <Repeat className="h-2.5 w-2.5" />
                            {h.title}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MilestoneDialog open={dialogOpen} milestone={editing} onOpenChange={setDialogOpen} />
    </div>
  );
}
