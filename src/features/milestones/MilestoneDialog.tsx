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
import { DatePicker } from '@/components/ui/date-picker';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useWorkspace } from '@/data/DataProvider';
import { createId, focusInputAtEnd, todayISO } from '@/lib/utils';
import { getRandomCoverId } from '@/lib/coverArt';
import { CoverArtPicker } from '@/components/shared/CoverArt';
import type { Milestone } from '@/types/models';

interface MilestoneDialogProps {
  open: boolean;
  milestone: Milestone | null;
  defaultEventId?: string | null;
  onOpenChange: (open: boolean) => void;
}

export function MilestoneDialog({
  open,
  milestone,
  defaultEventId = null,
  onOpenChange,
}: MilestoneDialogProps) {
  const { events, saveMilestone, deleteMilestone } = useWorkspace();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState(todayISO());
  const [eventId, setEventId] = useState('');
  const [coverId, setCoverId] = useState<string>(() => getRandomCoverId());
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (milestone) {
      setTitle(milestone.title);
      setDescription(milestone.description);
      setTargetDate(milestone.targetDate);
      setEventId(milestone.eventId ?? '');
      setCoverId(milestone.coverId ?? getRandomCoverId());
    } else {
      setTitle('');
      setDescription('');
      setTargetDate(todayISO());
      setEventId(defaultEventId ?? '');
      setCoverId(getRandomCoverId());
    }
  }, [milestone, defaultEventId, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !targetDate) return;

    await saveMilestone({
      id: milestone?.id ?? createId(),
      title: trimmed,
      description: description.trim(),
      targetDate,
      completed: milestone?.completed ?? false,
      eventId: eventId || null,
      coverId,
      journalHtml: milestone?.journalHtml,
      journalUpdatedAt: milestone?.journalUpdatedAt,
      createdAt: milestone?.createdAt ?? new Date().toISOString(),
    });
    toast.success(milestone ? 'Milestone updated' : 'Milestone created');
    onOpenChange(false);
  };

  const handleDelete = async () => {
    if (!milestone) return;
    await deleteMilestone(milestone.id);
    toast.success('Milestone deleted');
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
          <DialogTitle>{milestone ? 'Edit Milestone' : 'New Milestone'}</DialogTitle>
          <DialogDescription>
            A future goal or vision supported by your tasks and habits.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Vision / Goal</label>
            <Input
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Run a half-marathon, Launch side project"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Target date</label>
              <DatePicker
                value={targetDate}
                onChange={(next) => next && setTargetDate(next)}
                clearable={false}
                placeholder="Select target date"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Parent event (optional)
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
              placeholder="What does achieving this look like?"
              className="min-h-[84px] resize-none"
            />
          </div>

          <DialogFooter className="justify-between border-t border-border pt-4">
            {milestone ? (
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
                disabled={!title.trim() || !targetDate}
                className="h-9 rounded-xl px-5 font-semibold shadow-xs"
              >
                {milestone ? 'Save changes' : 'Create'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
