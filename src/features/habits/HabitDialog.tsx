import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useWorkspace } from '@/data/DataProvider';
import { cn, createId, focusInputAtEnd } from '@/lib/utils';
import { getRandomCoverId } from '@/lib/coverArt';
import { CoverArtPicker } from '@/components/shared/CoverArt';
import type { Habit, HabitFrequencyUnit, HabitPolarity } from '@/types/models';

interface HabitDialogProps {
  open: boolean;
  habit: Habit | null;
  defaultMilestoneId?: string | null;
  defaultEventId?: string | null;
  onOpenChange: (open: boolean) => void;
}

export function HabitDialog({
  open,
  habit,
  defaultMilestoneId = null,
  defaultEventId = null,
  onOpenChange,
}: HabitDialogProps) {
  const { milestones, events, saveHabit, deleteHabit } = useWorkspace();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [polarity, setPolarity] = useState<HabitPolarity>('good');
  const [frequencyUnit, setFrequencyUnit] = useState<HabitFrequencyUnit>('daily');
  const [targetCount, setTargetCount] = useState(1);
  const [milestoneId, setMilestoneId] = useState('');
  const [eventId, setEventId] = useState('');
  const [coverId, setCoverId] = useState<string>(() => getRandomCoverId());
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (habit) {
      setTitle(habit.title);
      setDescription(habit.description);
      setPolarity(habit.polarity);
      setFrequencyUnit(habit.frequencyUnit);
      setTargetCount(habit.targetCount);
      setMilestoneId(habit.milestoneId ?? '');
      setEventId(habit.eventId ?? '');
      setCoverId(habit.coverId ?? getRandomCoverId());
    } else {
      setTitle('');
      setDescription('');
      setPolarity('good');
      setFrequencyUnit('daily');
      setTargetCount(1);
      setMilestoneId(defaultMilestoneId ?? '');
      setEventId(defaultEventId ?? '');
      setCoverId(getRandomCoverId());
    }
  }, [habit, defaultMilestoneId, defaultEventId, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const minCount = polarity === 'bad' ? 0 : 1;
    await saveHabit({
      id: habit?.id ?? createId(),
      title: trimmed,
      description: description.trim(),
      polarity,
      frequencyUnit,
      targetCount: Math.max(minCount, Number(targetCount) || minCount),
      milestoneId: milestoneId || null,
      eventId: eventId || null,
      coverId,
      createdAt: habit?.createdAt ?? new Date().toISOString(),
    });
    toast.success(habit ? 'Habit updated' : 'Habit created');
    onOpenChange(false);
  };

  const handleDelete = async () => {
    if (!habit) return;
    await deleteHabit(habit.id);
    toast.success('Habit deleted');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          window.requestAnimationFrame(() => focusInputAtEnd(titleInputRef.current));
        }}
      >
        <DialogHeader>
          <DialogTitle>{habit ? 'Edit Habit' : 'New Habit'}</DialogTitle>
          <DialogDescription>
            {polarity === 'good'
              ? 'Meet or exceed the frequency to succeed.'
              : 'Exceeding this frequency flags the habit as bad.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Polarity toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/50 p-1">
            <button
              type="button"
              onClick={() => {
                setPolarity('good');
                if (targetCount < 1) setTargetCount(1);
              }}
              className={cn(
                'rounded-lg py-1.5 text-xs font-medium transition-all cursor-pointer',
                polarity === 'good'
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Good habit (Build)
            </button>
            <button
              type="button"
              onClick={() => setPolarity('bad')}
              className={cn(
                'rounded-lg py-1.5 text-xs font-medium transition-all cursor-pointer',
                polarity === 'bad'
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Bad habit (Limit)
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Name</label>
            <Input
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={polarity === 'good' ? 'e.g. Read 20 minutes' : 'e.g. Late-night scrolling'}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {polarity === 'good' ? 'Target times' : 'Max allowed'}
              </label>
              <Input
                type="number"
                min={polarity === 'bad' ? 0 : 1}
                max={100}
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Frequency</label>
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
              <label className="text-xs font-semibold text-muted-foreground">
                Milestone (optional)
              </label>
              <Select
                value={milestoneId || '__none__'}
                onValueChange={(val) => {
                  const next = val === '__none__' ? '' : val;
                  setMilestoneId(next);
                  const linkedMs = milestones.find((m) => m.id === next);
                  if (linkedMs?.eventId && !eventId) {
                    setEventId(linkedMs.eventId);
                  }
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
              <label className="text-xs font-semibold text-muted-foreground">
                Event (optional)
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

          <CoverArtPicker value={coverId} onChange={setCoverId} />

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Notes (optional)</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Why does this habit matter?"
              className="min-h-[68px] resize-none"
            />
          </div>

          <DialogFooter className="justify-between border-t border-border pt-4">
            {habit ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleDelete}
                className="h-9 rounded-xl border-destructive/30 px-3.5 font-semibold text-destructive hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 rounded-xl px-4 font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!title.trim()}
                className="h-9 rounded-xl px-5 font-semibold shadow-xs"
              >
                {habit ? 'Save changes' : 'Create habit'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
