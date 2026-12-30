import { useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useWorkspace } from '@/data/DataProvider';
import { createId, cn } from '@/lib/utils';
import { STAGE_COLORS, getNextDistinctStageColor, getStageDotClass } from './stageColors';

interface KanbanSettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function KanbanSettingsSheet({ open, onOpenChange }: KanbanSettingsSheetProps) {
  const { stages, tasks, saveStage, saveStages, deleteStage } = useWorkspace();
  const [newStageName, setNewStageName] = useState('');
  const [newStageColor, setNewStageColor] = useState(() =>
    getNextDistinctStageColor(stages.map((s) => s.color)),
  );

  const handleAddStage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStageName.trim();
    if (!trimmed) return;
    await saveStage({
      id: createId(),
      name: trimmed,
      color: newStageColor,
      order: stages.length,
      isCompleted: false,
    });
    setNewStageName('');
    setNewStageColor(getNextDistinctStageColor([...stages.map((s) => s.color), newStageColor]));
    toast.success(`Stage "${trimmed}" added`);
  };

  const handleAddDelegateStage = async () => {
    const color = getNextDistinctStageColor(stages.map((s) => s.color));
    await saveStage({
      id: createId(),
      name: 'Delegate',
      color,
      order: stages.length,
      isCompleted: false,
      subBuckets: [
        { id: createId(), name: 'Person 1' },
        { id: createId(), name: 'Person 2' },
        { id: createId(), name: 'Person 3' },
      ],
    });
    toast.success('Added Delegate stage with 3 sub-lanes');
  };

  const handleToggleSubBuckets = async (id: string, enabled: boolean) => {
    const stage = stages.find((s) => s.id === id);
    if (!stage) return;
    const subBuckets = enabled
      ? stage.subBuckets && stage.subBuckets.length > 0
        ? stage.subBuckets
        : [
            { id: createId(), name: 'Person 1' },
            { id: createId(), name: 'Person 2' },
            { id: createId(), name: 'Person 3' },
          ]
      : undefined;
    await saveStage({ ...stage, subBuckets });
  };

  const handleRenameSubBucket = async (stageId: string, bucketId: string, name: string) => {
    const stage = stages.find((s) => s.id === stageId);
    if (!stage || !stage.subBuckets || !name.trim()) return;
    const nextBuckets = stage.subBuckets.map((b) =>
      b.id === bucketId ? { ...b, name: name.trim() } : b,
    );
    await saveStage({ ...stage, subBuckets: nextBuckets });
  };

  const handleRename = async (id: string, name: string) => {
    const stage = stages.find((s) => s.id === id);
    if (!stage || !name.trim() || stage.name === name.trim()) return;
    await saveStage({ ...stage, name: name.trim() });
  };

  const handleColorChange = async (id: string, color: string) => {
    const stage = stages.find((s) => s.id === id);
    if (!stage) return;
    await saveStage({ ...stage, color });
  };

  const handleCompletedToggle = async (id: string, isCompleted: boolean) => {
    const stage = stages.find((s) => s.id === id);
    if (!stage) return;
    await saveStage({ ...stage, isCompleted });
    toast.success(
      isCompleted
        ? `"${stage.name}" now counts tasks as completed`
        : `"${stage.name}" marked as active`,
    );
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    const next = [...stages];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const reordered = next.map((s, idx) => ({ ...s, order: idx }));
    await saveStages(reordered);
  };

  const handleDelete = async (id: string) => {
    if (stages.length <= 1) {
      toast.error('At least one Kanban stage is required');
      return;
    }
    const fallback = stages.find((s) => s.id !== id)!;
    const stage = stages.find((s) => s.id === id);
    await deleteStage(id, fallback.id);
    toast.success(`Removed "${stage?.name ?? 'stage'}" (tasks moved to ${fallback.name})`);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col p-0">
        <div className="border-b border-border/80 px-6 pb-4 pt-5">
          <SheetHeader>
            <SheetTitle>Kanban Stages</SheetTitle>
            <SheetDescription>
              Customize your workflow columns. Stages marked as completed automatically update
              Milestone progress.
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Add Stage Form */}
          <form onSubmit={handleAddStage} className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3">
            <label className="text-xs font-medium text-muted-foreground">Add new stage</label>
            <div className="flex gap-2">
              <Input
                value={newStageName}
                onChange={(e) => setNewStageName(e.target.value)}
                placeholder="e.g. Backlog, Review, Waiting"
                className="h-8 text-xs"
              />
              <Button type="submit" size="sm" disabled={!newStageName.trim()}>
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                {STAGE_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setNewStageColor(c.key)}
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-full border transition-transform cursor-pointer',
                      newStageColor === c.key
                        ? 'scale-110 border-foreground'
                        : 'border-transparent hover:scale-105',
                    )}
                    title={c.label}
                  >
                    <span className={cn('h-3 w-3 rounded-full', c.dotClass)} />
                  </button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleAddDelegateStage()}
                className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
              >
                <Users className="h-3 w-3" />
                + Delegate (3 lanes)
              </Button>
            </div>
          </form>

          {/* Existing Stages */}
          <div className="space-y-2.5">
            {stages.map((stage, index) => {
              const count = tasks.filter((t) => t.stageId === stage.id).length;
              return (
                <div
                  key={stage.id}
                  className="space-y-2.5 rounded-xl border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', getStageDotClass(stage.color))} />
                    <Input
                      defaultValue={stage.name}
                      onBlur={(e) => handleRename(stage.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      }}
                      className="h-7 border-transparent bg-transparent px-1.5 text-sm font-medium shadow-none focus-visible:border-input focus-visible:bg-background"
                    />
                    <span className="shrink-0 text-[11px] text-muted-foreground">{count}</span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                        className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === stages.length - 1}
                        className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(stage.id)}
                        disabled={stages.length <= 1}
                        className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30 cursor-pointer"
                        title="Delete stage"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border/60 pt-2">
                    <div className="flex items-center gap-1">
                      {STAGE_COLORS.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => handleColorChange(stage.id, c.key)}
                          className={cn(
                            'flex h-4 w-4 items-center justify-center rounded-full border cursor-pointer',
                            stage.color === c.key ? 'border-foreground' : 'border-transparent',
                          )}
                          title={c.label}
                        >
                          <span className={cn('h-2.5 w-2.5 rounded-full', c.dotClass)} />
                        </button>
                      ))}
                    </div>

                    <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Completed stage</span>
                      <Switch
                        checked={stage.isCompleted}
                        onCheckedChange={(checked) => handleCompletedToggle(stage.id, checked)}
                      />
                    </label>
                  </div>

                  {/* Optional 3-Sub-Lane Split (e.g. Delegate to 3 people inside one column) */}
                  <div className="space-y-2 border-t border-border/50 pt-2">
                    <label className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground cursor-pointer">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3 w-3" />
                        Split into 3 sub-lanes (Delegate)
                      </span>
                      <Switch
                        checked={Boolean(stage.subBuckets && stage.subBuckets.length > 0)}
                        onCheckedChange={(checked) => void handleToggleSubBuckets(stage.id, checked)}
                      />
                    </label>
                    {stage.subBuckets && stage.subBuckets.length > 0 && (
                      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                        {stage.subBuckets.map((b, bIdx) => (
                          <Input
                            key={b.id}
                            defaultValue={b.name}
                            onBlur={(e) => void handleRenameSubBucket(stage.id, b.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                            }}
                            placeholder={`Lane ${bIdx + 1}`}
                            className="h-7 rounded-lg px-2 text-[11px]"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-border bg-muted/20 px-6 py-4">
          <Button
            type="button"
            variant="default"
            onClick={() => onOpenChange(false)}
            className="h-10 rounded-xl px-6 font-semibold shadow-sm"
          >
            Done
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
