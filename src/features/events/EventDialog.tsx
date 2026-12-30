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
import { DatePicker } from '@/components/ui/date-picker';
import { useWorkspace } from '@/data/DataProvider';
import { createId, focusInputAtEnd, todayISO } from '@/lib/utils';
import { getRandomCoverId } from '@/lib/coverArt';
import { CoverArtPicker } from '@/components/shared/CoverArt';
import type { CalendarEvent, EventRecurrence } from '@/types/models';

interface EventDialogProps {
  open: boolean;
  event: CalendarEvent | null;
  onOpenChange: (open: boolean) => void;
}

export function EventDialog({ open, event, onOpenChange }: EventDialogProps) {
  const { saveEvent, deleteEvent } = useWorkspace();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [recurrence, setRecurrence] = useState<EventRecurrence>('none');
  const [notes, setNotes] = useState('');
  const [coverId, setCoverId] = useState<string>(() => getRandomCoverId());
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setDate(event.date);
      setRecurrence(event.recurrence);
      setNotes(event.notes);
      setCoverId(event.coverId ?? getRandomCoverId());
    } else {
      setTitle('');
      setDate(todayISO());
      setRecurrence('none');
      setNotes('');
      setCoverId(getRandomCoverId());
    }
  }, [event, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !date) return;

    await saveEvent({
      id: event?.id ?? createId(),
      title: trimmed,
      date,
      recurrence,
      notes: notes.trim(),
      coverId,
      createdAt: event?.createdAt ?? new Date().toISOString(),
    });
    toast.success(event ? 'Event updated' : 'Event saved');
    onOpenChange(false);
  };

  const handleDelete = async () => {
    if (!event) return;
    const snapshot = { ...event };
    await deleteEvent(event.id);
    onOpenChange(false);
    toast.success(`Deleted "${snapshot.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveEvent(snapshot);
        },
      },
    });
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
          <DialogTitle>{event ? 'Edit Event' : 'New Event'}</DialogTitle>
          <DialogDescription>Dates, birthdays, renewals, or moments to remember.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Event</label>
            <Input
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Mom's birthday, Passport renewal"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Date</label>
              <DatePicker
                value={date}
                onChange={(next) => next && setDate(next)}
                clearable={false}
                placeholder="Select date"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Repeats</label>
              <Select
                value={recurrence}
                onValueChange={(val) => setRecurrence(val as EventRecurrence)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">One-time</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <CoverArtPicker value={coverId} onChange={setCoverId} />

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Notes (optional)</label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any details to remember..."
              className="min-h-[72px] resize-none"
            />
          </div>

          <DialogFooter className="justify-between border-t border-border pt-4">
            {event ? (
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
                disabled={!title.trim() || !date}
                className="h-9 rounded-xl px-5 font-semibold shadow-xs"
              >
                {event ? 'Save changes' : 'Add event'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
