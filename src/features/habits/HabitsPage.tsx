import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/data/DataProvider';
import { evaluateHabit } from '@/lib/habits';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { HabitsIcon } from '@/components/brand/SectionIcons';
import { SectionHeaderBand } from '@/components/shared/SectionHeaderBand';
import { cn, todayISO } from '@/lib/utils';
import { HabitCard } from './HabitCard';
import { HabitDialog } from './HabitDialog';
import { HabitDetailSheet } from './HabitDetailSheet';

export function HabitsPage() {
  const { habits, habitLogs, milestones } = useWorkspace();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);

  const today = todayISO();
  const milestoneMap = new Map(milestones.map((m) => [m.id, m.title]));
  const goodHabits = habits.filter((h) => h.polarity === 'good');
  const activeGoodHabits = goodHabits.filter(
    (h) => evaluateHabit(h, habitLogs, today).status !== 'success',
  );
  const completedGoodHabits = goodHabits.filter(
    (h) => evaluateHabit(h, habitLogs, today).status === 'success',
  );
  const badHabits = habits.filter((h) => h.polarity === 'bad');
  const selectedHabit = selectedHabitId
    ? habits.find((h) => h.id === selectedHabitId) ?? null
    : null;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-6 md:px-8 md:py-8">
      {/* Option B + Organic Bristle Wave Header Band */}
      <SectionHeaderBand
        colorFrom="#14532d"
        colorTo="#0f3f22"
        title="Habits"
        subtitle="Daily routines, consistency, and 14-day analytics."
        fontClass={SECTION_THEMES.habits.fontClass}
        icon={<HabitsIcon inverted className="h-5 w-5" />}
        actions={
          <Button
            size="sm"
            onClick={() => setCreateDialogOpen(true)}
            className={cn('font-semibold', SECTION_THEMES.habits.headerBtnClass)}
          >
            <Plus className="h-4 w-4" />
            New Habit
          </Button>
        }
      />

      {habits.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center">
          <p className="font-display text-sm font-bold">No habits tracked yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a daily, weekly, or monthly habit to start tracking.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-4 font-semibold"
            onClick={() => setCreateDialogOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add your first habit
          </Button>
        </div>
      ) : (
        <div className="space-y-7">
          {goodHabits.length > 0 && (
            <section className="space-y-4">
              <div className="border-l-2 border-[#14532d]/50 pl-3.5 dark:border-[#86c9a0]/50">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-bold tracking-tight text-[#14532d] dark:text-[#86c9a0]">
                    Cultivate · Good Habits
                  </h2>
                  <span className="rounded-full bg-[#14532d]/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#14532d] dark:bg-[#14532d]/40 dark:text-[#bbf7d0]">
                    {activeGoodHabits.length}
                  </span>
                </div>
                <p className="mt-0.5 font-serif text-xs italic text-muted-foreground">
                  &ldquo;We are what we repeatedly do. Excellence, then, is not an act, but a habit.&rdquo;
                </p>
              </div>

              {activeGoodHabits.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <AnimatePresence initial={false}>
                    {activeGoodHabits.map((h) => (
                      <HabitCard
                        key={h.id}
                        habit={h}
                        milestoneTitle={h.milestoneId ? milestoneMap.get(h.milestoneId) : undefined}
                        onOpenDetails={() => setSelectedHabitId(h.id)}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#14532d]/30 bg-[#14532d]/5 px-4 py-6 text-center dark:border-[#86c9a0]/25 dark:bg-[#14532d]/15">
                  <p className="font-display text-sm font-bold text-[#14532d] dark:text-[#86c9a0]">
                    All good habits completed
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Every target is met for the current period.
                  </p>
                </div>
              )}

              {/* Minimalist Collapsible Completed Habits Section */}
              {completedGoodHabits.length > 0 && (
                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCompleted((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                  >
                    {showCompleted ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                    <span>Completed · {completedGoodHabits.length}</span>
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
                        <div className="grid grid-cols-1 gap-4 pt-0.5 opacity-90 lg:grid-cols-2">
                          <AnimatePresence initial={false}>
                            {completedGoodHabits.map((h) => (
                              <HabitCard
                                key={h.id}
                                habit={h}
                                milestoneTitle={
                                  h.milestoneId ? milestoneMap.get(h.milestoneId) : undefined
                                }
                                onOpenDetails={() => setSelectedHabitId(h.id)}
                              />
                            ))}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </section>
          )}

          {badHabits.length > 0 && (
            <section className="space-y-3.5">
              <div className="border-l-2 border-[#7f1d1d]/50 pl-3.5 dark:border-[#fca5a5]/50">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-bold tracking-tight text-[#7f1d1d] dark:text-[#fca5a5]">
                    Mindful Limits · Habits to Curb
                  </h2>
                  <span className="rounded-full bg-[#7f1d1d]/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#7f1d1d] dark:bg-[#7f1d1d]/40 dark:text-[#fecaca]">
                    {badHabits.length}
                  </span>
                </div>
                <p className="mt-0.5 font-serif text-xs italic text-muted-foreground">
                  &ldquo;Every pause before an old habit is a quiet victory of self-mastery.&rdquo;
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AnimatePresence initial={false}>
                  {badHabits.map((h) => (
                    <HabitCard
                      key={h.id}
                      habit={h}
                      milestoneTitle={h.milestoneId ? milestoneMap.get(h.milestoneId) : undefined}
                      onOpenDetails={() => setSelectedHabitId(h.id)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </section>
          )}
        </div>
      )}

      <HabitDialog open={createDialogOpen} habit={null} onOpenChange={setCreateDialogOpen} />
      <HabitDetailSheet habit={selectedHabit} onClose={() => setSelectedHabitId(null)} />
    </div>
  );
}
