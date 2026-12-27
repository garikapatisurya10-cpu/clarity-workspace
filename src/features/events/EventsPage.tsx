import { useState } from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronRight, Pencil, Plus, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useWorkspace } from '@/data/DataProvider';
import { resolveEvents } from '@/lib/events';
import { cn, formatShortDate } from '@/lib/utils';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { EventsIcon } from '@/components/brand/SectionIcons';
import { SectionHeaderBand } from '@/components/shared/SectionHeaderBand';
import { CoverArtSurface } from '@/components/shared/CoverArt';
import type { CalendarEvent } from '@/types/models';
import { EventDialog } from './EventDialog';

interface EventsPageProps {
  onOpenEvent?: (eventId: string) => void;
}

export function EventsPage({ onOpenEvent }: EventsPageProps) {
  const { events, milestones, saveEvent } = useWorkspace();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [showPast, setShowPast] = useState(false);

  const { upcoming, past } = resolveEvents(events);
  const milestoneCountByEvent = new Map<string, number>();
  for (const m of milestones) {
    if (m.eventId) {
      milestoneCountByEvent.set(m.eventId, (milestoneCountByEvent.get(m.eventId) ?? 0) + 1);
    }
  }

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (ev: CalendarEvent) => {
    setEditing(ev);
    setDialogOpen(true);
  };

  const handleToggleEventComplete = async (e: React.MouseEvent, ev: CalendarEvent) => {
    e.stopPropagation();
    const prevCompleted = Boolean(ev.completed);
    const prevCompletedAt = ev.completedAt ?? null;
    const nextCompleted = !prevCompleted;
    await saveEvent({
      ...ev,
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : null,
    });
    toast.success(nextCompleted ? `Completed "${ev.title}"` : `Restored "${ev.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveEvent({
            ...ev,
            completed: prevCompleted,
            completedAt: prevCompletedAt,
          });
        },
      },
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-6 md:px-8 md:py-8">
      {/* Option B + Organic Bristle Wave Header Band */}
      <SectionHeaderBand
        colorFrom="#854d0e"
        colorTo="#6b3d0a"
        title="Events"
        subtitle="Important dates, birthdays, and moments to remember."
        fontClass={SECTION_THEMES.events.fontClass}
        icon={<EventsIcon inverted className="h-5 w-5" />}
        actions={
          <Button
            size="sm"
            onClick={openNew}
            className={cn('font-semibold', SECTION_THEMES.events.headerBtnClass)}
          >
            <Plus className="h-4 w-4" />
            New Event
          </Button>
        }
      />

      {events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center">
          <p className="text-sm font-medium">No events saved</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add birthdays, renewals, trips, or any date you want to remember.
          </p>
          <Button size="sm" variant="outline" className="mt-4" onClick={openNew}>
            <Plus className="h-3.5 w-3.5" />
            Add an event
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Upcoming */}
          <section className="space-y-2.5">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Upcoming · {upcoming.length}
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-xs text-muted-foreground">No upcoming events.</p>
            ) : (
              <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
                <AnimatePresence initial={false}>
                  {upcoming.map(({ event, nextDate, countdownLabel, daysUntil }) => (
                    <motion.div
                      key={event.id}
                      layout="position"
                      initial={{ opacity: 0, y: -6, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 18, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => (onOpenEvent ? onOpenEvent(event.id) : openEdit(event))}
                      className="group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-foreground/[0.035] cursor-pointer"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {event.recurrence === 'none' && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.84 }}
                            onClick={(e) => handleToggleEventComplete(e, event)}
                            title="Mark event completed"
                            className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/45 text-transparent transition-colors hover:border-[#854d0e] hover:text-[#854d0e] dark:hover:border-[#e6c27a] dark:hover:text-[#e6c27a] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </motion.button>
                        )}
                        <CoverArtSurface
                          coverId={event.coverId}
                          fallbackSeed={event.id}
                          className="h-10 w-10 shrink-0 rounded-xl ring-1 ring-black/5 dark:ring-white/10"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display truncate text-[14.5px] font-bold tracking-[-0.01em] text-foreground">
                            {event.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              <Calendar className="h-3 w-3" />
                              {formatShortDate(nextDate)}
                            </span>
                            {event.recurrence !== 'none' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted-foreground">
                                <RefreshCw className="h-2.5 w-2.5" />
                                {event.recurrence}
                              </span>
                            )}
                            {(milestoneCountByEvent.get(event.id) ?? 0) > 0 && (
                              <span className="text-[11px] font-medium text-[#7f1d1d] dark:text-[#fca5a5]">
                                · {milestoneCountByEvent.get(event.id)}{' '}
                                {milestoneCountByEvent.get(event.id) === 1
                                  ? 'milestone'
                                  : 'milestones'}
                              </span>
                            )}
                          </div>
                          {event.notes && (
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {event.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(event);
                          }}
                          title="Edit event"
                          className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <Badge variant={daysUntil <= 3 ? 'warning' : 'default'}>
                          {countdownLabel}
                        </Badge>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* Completed & Past (collapsible) */}
          {past.length > 0 && (
            <section className="space-y-2">
              <button
                type="button"
                onClick={() => setShowPast((s) => !s)}
                className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              >
                {showPast ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                Completed &amp; Past · {past.length}
              </button>

              <AnimatePresence initial={false}>
                {showPast && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card/70">
                      <AnimatePresence initial={false}>
                        {past.map(({ event, nextDate, countdownLabel }) => (
                          <motion.div
                            key={event.id}
                            layout="position"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: 16, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            onClick={() => openEdit(event)}
                            className="flex items-center justify-between gap-3 px-4 py-3 text-muted-foreground transition-colors hover:bg-accent/40 cursor-pointer"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              {event.recurrence === 'none' && event.completed && (
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.84 }}
                                  onClick={(e) => handleToggleEventComplete(e, event)}
                                  title="Undo completion"
                                  className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border border-[#14532d] bg-[#14532d] text-white dark:border-[#22c55e] dark:bg-[#22c55e] cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </motion.button>
                              )}
                              <p
                                className={cn(
                                  'truncate text-sm',
                                  event.completed && 'line-through',
                                )}
                              >
                                {event.title}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-3 text-xs">
                              <span>{formatShortDate(nextDate)}</span>
                              <Badge variant="outline">{countdownLabel}</Badge>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          )}
        </div>
      )}

      <EventDialog open={dialogOpen} event={editing} onOpenChange={setDialogOpen} />
    </div>
  );
}
