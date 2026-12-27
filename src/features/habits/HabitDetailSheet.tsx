import { useEffect, useState } from 'react';
import {
  AlignLeft,
  BarChart3,
  CalendarDays,
  Check,
  Flag,
  Flame,
  Minus,
  Plus,
  Repeat,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CoverArtPicker, CoverArtSurface } from '@/components/shared/CoverArt';
import { useWorkspace } from '@/data/DataProvider';
import { computeHabit14DayAnalytics, evaluateHabit, formatFrequencyRule } from '@/lib/habits';
import { getRandomCoverId } from '@/lib/coverArt';
import { cn, todayISO } from '@/lib/utils';
import type { Habit, HabitFrequencyUnit, HabitPolarity } from '@/types/models';

interface HabitDetailSheetProps {
  habit: Habit | null;
  onClose: () => void;
}

type SheetTab = 'analytics' | 'settings';

export function HabitDetailSheet({ habit, onClose }: HabitDetailSheetProps) {
  const { milestones, events, habitLogs, saveHabit, deleteHabit, setHabitLogCount } = useWorkspace();

  const [tab, setTab] = useState<SheetTab>('analytics');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [polarity, setPolarity] = useState<HabitPolarity>('good');
  const [frequencyUnit, setFrequencyUnit] = useState<HabitFrequencyUnit>('daily');
  const [targetCount, setTargetCount] = useState(1);
  const [milestoneId, setMilestoneId] = useState('');
  const [eventId, setEventId] = useState('');
  const [coverId, setCoverId] = useState<string>(() => getRandomCoverId());

  useEffect(() => {
    if (!habit) return;
    setTab('analytics');
    setTitle(habit.title);
    setDescription(habit.description);
    setPolarity(habit.polarity);
    setFrequencyUnit(habit.frequencyUnit);
    setTargetCount(habit.targetCount);
    setMilestoneId(habit.milestoneId ?? '');
    setEventId(habit.eventId ?? '');
    setCoverId(habit.coverId ?? getRandomCoverId());
  }, [habit]);

  if (!habit) return null;

  const today = todayISO();
  const draftHabit: Habit = {
    ...habit,
    polarity,
    frequencyUnit,
    targetCount,
    coverId,
  };
  const evaluation = evaluateHabit(draftHabit, habitLogs, today);
  const analytics = computeHabit14DayAnalytics(draftHabit, habitLogs, today);

  const countForDate = (iso: string) =>
    habitLogs.find((l) => l.habitId === habit.id && l.date === iso)?.count ?? 0;

  const todayCount = countForDate(today);

  const handleSaveAndClose = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      toast.error('Habit name cannot be empty');
      return;
    }
    const minCount = polarity === 'bad' ? 0 : 1;
    await saveHabit({
      ...habit,
      title: trimmed,
      description: description.trim(),
      polarity,
      frequencyUnit,
      targetCount: Math.max(minCount, Number(targetCount) || minCount),
      milestoneId: milestoneId || null,
      eventId: eventId || null,
      coverId,
    });
    toast.success('Habit saved');
    onClose();
  };

  const handleDelete = async () => {
    await deleteHabit(habit.id);
    toast.success('Habit deleted');
    onClose();
  };

  const handleToggleDay = async (iso: string) => {
    const current = countForDate(iso);
    await setHabitLogCount(habit.id, iso, current > 0 ? 0 : 1);
  };

  return (
    <Sheet open={!!habit} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="flex flex-col p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetTitle className="sr-only">Habit Details</SheetTitle>

        {/* Atmospheric Cover Banner */}
        <div className="relative h-16 w-full shrink-0">
          <CoverArtSurface coverId={coverId} fallbackSeed={habit.id} className="h-full w-full" />
        </div>

        {/* Title, Today Stepper & Analytics / Settings Switch */}
        <div className="border-b border-border/80 px-6 pb-4 pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  evaluation.status === 'success' || evaluation.status === 'on-track'
                    ? 'success'
                    : evaluation.status === 'exceeded'
                      ? 'destructive'
                      : evaluation.status === 'at-limit'
                        ? 'warning'
                        : 'outline'
                }
              >
                {evaluation.periodCount} / {evaluation.target} {evaluation.periodLabel}
              </Badge>
              <span className="text-[11px] font-medium text-muted-foreground">
                {formatFrequencyRule(draftHabit)}
              </span>
            </div>

            <div className="inline-flex items-center rounded-xl border border-border bg-background p-0.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.86 }}
                onClick={() => setHabitLogCount(habit.id, today, Math.max(0, todayCount - 1))}
                disabled={todayCount === 0}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 cursor-pointer"
                title="Decrease today"
              >
                <Minus className="h-3.5 w-3.5" />
              </motion.button>
              <span className="min-w-[26px] text-center text-xs font-bold tabular-nums">
                {todayCount}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.86 }}
                onClick={() => setHabitLogCount(habit.id, today, todayCount + 1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent cursor-pointer"
                title="Log for today"
              >
                <Plus className="h-3.5 w-3.5" />
              </motion.button>
            </div>
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Habit name..."
            className="font-display w-full border-0 bg-transparent p-0 text-[21px] font-extrabold tracking-[-0.025em] text-foreground placeholder:text-muted-foreground/45 focus:outline-none"
          />

          {/* Clean Segmented Switch: 14-Day Analytics vs Settings */}
          <div className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/50 p-1">
            <button
              type="button"
              onClick={() => setTab('analytics')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer',
                tab === 'analytics'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              14-Day Analytics
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer',
                tab === 'settings'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Settings &amp; Cover
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <AnimatePresence mode="wait">
            {tab === 'analytics' ? (
              <motion.div
                key="analytics"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.15 }}
                className="space-y-5"
              >
                {/* 3-Card 14-Day KPI Strip */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-border bg-muted/25 p-3">
                    <p className="text-[10.5px] font-semibold text-muted-foreground">14-Day Rate</p>
                    <p className="font-display mt-1 text-xl font-extrabold tabular-nums text-foreground">
                      {analytics.consistencyPct}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/25 p-3">
                    <p className="text-[10.5px] font-semibold text-muted-foreground">
                      {polarity === 'good' ? 'Active Days' : 'Clean Days'}
                    </p>
                    <p className="font-display mt-1 text-xl font-extrabold tabular-nums text-foreground">
                      {analytics.onTrackDays}
                      <span className="text-xs font-semibold text-muted-foreground">/14</span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-muted/25 p-3">
                    <p className="flex items-center gap-1 text-[10.5px] font-semibold text-muted-foreground">
                      <Flame className="h-3 w-3 text-amber-500" />
                      Streak
                    </p>
                    <p className="font-display mt-1 text-xl font-extrabold tabular-nums text-foreground">
                      {analytics.currentStreak}
                      <span className="ml-0.5 text-xs font-semibold text-muted-foreground">d</span>
                    </p>
                  </div>
                </div>

                {/* 14-Day Daily Bar Chart */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-display flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      <BarChart3 className="h-3.5 w-3.5" />
                      Daily Performance (14d)
                    </label>
                    <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                      {analytics.totalLogs} total {analytics.totalLogs === 1 ? 'log' : 'logs'}
                    </span>
                  </div>
                  <div className="flex h-24 items-end gap-1.5 rounded-2xl border border-border bg-muted/25 px-3 pb-2.5 pt-4">
                    {analytics.days.map((d) => {
                      const heightPct =
                        d.count > 0 ? Math.max(24, Math.round((d.count / analytics.maxDailyCount) * 100)) : 8;
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() => handleToggleDay(d.iso)}
                          title={`${d.iso}: ${d.count} logged`}
                          className="group flex h-full flex-1 flex-col items-center justify-end gap-1 cursor-pointer"
                        >
                          <div className="flex w-full flex-1 items-end">
                            <motion.div
                              initial={false}
                              animate={{ height: `${heightPct}%` }}
                              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                              className={cn(
                                'w-full rounded-t-md rounded-b-[2px] transition-colors',
                                d.count > 0
                                  ? polarity === 'good'
                                    ? 'bg-emerald-500 group-hover:bg-emerald-400'
                                    : 'bg-red-500 group-hover:bg-red-400'
                                  : 'bg-border/90 group-hover:bg-muted-foreground/40',
                              )}
                            />
                          </div>
                          <span
                            className={cn(
                              'text-[9px] font-semibold tabular-nums',
                              d.isToday ? 'text-foreground' : 'text-muted-foreground/75',
                            )}
                          >
                            {d.dayNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive 14-Day Tap Grid */}
                <div className="space-y-2.5">
                  <label className="font-display flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Tap Any Day to Toggle
                  </label>
                  <div className="grid grid-cols-7 gap-1.5 rounded-2xl border border-border bg-muted/25 p-3">
                    {analytics.days.map((d) => {
                      const active = d.count > 0;
                      return (
                        <motion.button
                          key={d.iso}
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          onClick={() => handleToggleDay(d.iso)}
                          title={`${d.iso}: ${d.count} logged`}
                          className={cn(
                            'flex flex-col items-center justify-center rounded-xl py-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? polarity === 'good'
                                ? 'bg-emerald-500 text-white shadow-xs'
                                : 'bg-red-500 text-white shadow-xs'
                              : 'bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                            d.isToday && !active && 'ring-1.5 ring-foreground/45 text-foreground',
                          )}
                        >
                          <span className="text-[9px] font-semibold opacity-80">{d.weekdayShort}</span>
                          <span className="mt-0.5 flex h-5 items-center justify-center text-xs font-bold tabular-nums">
                            {active ? (
                              d.count > 1 ? (
                                d.count
                              ) : (
                                <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                              )
                            ) : (
                              d.dayNum
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <label className="font-display flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <AlignLeft className="h-3.5 w-3.5" />
                    Notes
                  </label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Why does this habit matter to you?"
                    className="min-h-[76px] resize-none rounded-2xl bg-background/60 p-3.5 text-sm"
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.15 }}
                className="space-y-5"
              >
                {/* Polarity & Rule */}
                <div className="space-y-4 rounded-2xl border border-border bg-muted/25 p-4">
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-background/70 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPolarity('good');
                        if (targetCount < 1) setTargetCount(1);
                      }}
                      className={cn(
                        'rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer',
                        polarity === 'good'
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      Good habit (Build)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPolarity('bad')}
                      className={cn(
                        'rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer',
                        polarity === 'bad'
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      Bad habit (Limit)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <Repeat className="h-3.5 w-3.5" />
                        {polarity === 'good' ? 'Target times' : 'Max allowed'}
                      </label>
                      <Input
                        type="number"
                        min={polarity === 'bad' ? 0 : 1}
                        max={100}
                        value={targetCount}
                        onChange={(e) => setTargetCount(Number(e.target.value))}
                        className="h-9 rounded-xl bg-card font-semibold"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">
                        Frequency
                      </label>
                      <Select
                        value={frequencyUnit}
                        onValueChange={(val) => setFrequencyUnit(val as HabitFrequencyUnit)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">Per day</SelectItem>
                          <SelectItem value="weekly">Per week</SelectItem>
                          <SelectItem value="monthly">Per month</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <Flag className="h-3.5 w-3.5" />
                        Milestone
                      </label>
                      <Select
                        value={milestoneId || '__none__'}
                        onValueChange={(val) => {
                          const next = val === '__none__' ? '' : val;
                          setMilestoneId(next);
                          const linkedMs = milestones.find((m) => m.id === next);
                          if (linkedMs?.eventId && !eventId) setEventId(linkedMs.eventId);
                        }}
                      >
                        <SelectTrigger>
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

                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <CalendarDays className="h-3.5 w-3.5" />
                        Event
                      </label>
                      <Select
                        value={eventId || '__none__'}
                        onValueChange={(val) => setEventId(val === '__none__' ? '' : val)}
                      >
                        <SelectTrigger>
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
                </div>

                {/* Cover Artwork tucked inside Settings */}
                <CoverArtPicker value={coverId} onChange={setCoverId} defaultExpanded />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Sticky Primary & Secondary CTA Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-6 py-4">
          <Button type="button" variant="destructive-outline" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" />
            Delete habit
          </Button>
          <Button type="button" variant="default" onClick={handleSaveAndClose} className="px-6">
            Save changes
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
