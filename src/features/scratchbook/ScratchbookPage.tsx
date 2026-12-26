import { useEffect, useMemo, useRef, useState } from 'react';
import { PanelLeft, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useWorkspace } from '@/data/DataProvider';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { cn, createId } from '@/lib/utils';
import type { ScratchNote } from '@/types/models';

type WritingFont = 'serif' | 'sans';
const FONT_STORAGE_KEY = 'clarity-scratch-font';

function deriveTitle(content: string): string {
  const firstLine = content
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean);
  return firstLine ? firstLine.slice(0, 64) : 'Untitled note';
}

function formatNoteTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ScratchbookPage() {
  const { scratchNotes, saveScratchNote, deleteScratchNote } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  const [font, setFont] = useState<WritingFont>(() => {
    try {
      const saved = localStorage.getItem(FONT_STORAGE_KEY);
      return saved === 'sans' ? 'sans' : 'serif';
    } catch {
      return 'serif';
    }
  });

  const typingTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scratchNotes;
    return scratchNotes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
    );
  }, [scratchNotes, query]);

  const activeNote: ScratchNote | null = useMemo(() => {
    if (selectedId) {
      return scratchNotes.find((n) => n.id === selectedId) ?? null;
    }
    return scratchNotes[0] ?? null;
  }, [scratchNotes, selectedId]);

  // Sync draft when switching notes
  useEffect(() => {
    setDraft(activeNote?.content ?? '');
    if (activeNote && !selectedId) {
      setSelectedId(activeNote.id);
    }
  }, [activeNote?.id]);

  const switchFont = (next: WritingFont) => {
    setFont(next);
    try {
      localStorage.setItem(FONT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleCreateNote = async () => {
    const now = new Date().toISOString();
    const note: ScratchNote = {
      id: createId(),
      title: 'Untitled note',
      content: '',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveScratchNote(note);
    setSelectedId(note.id);
    setDraft('');
  };

  const handleContentChange = (value: string) => {
    setDraft(value);
    setIsTyping(true);
    setSaveState('saving');

    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setIsTyping(false), 1800);

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      const now = new Date().toISOString();
      if (activeNote) {
        await saveScratchNote({
          ...activeNote,
          title: deriveTitle(value),
          content: value,
          updatedAt: now,
        });
      } else if (value.trim()) {
        const note: ScratchNote = {
          id: createId(),
          title: deriveTitle(value),
          content: value,
          pinned: false,
          createdAt: now,
          updatedAt: now,
        };
        await saveScratchNote(note);
        setSelectedId(note.id);
      }
      setSaveState('saved');
    }, 350);
  };

  // Plain-text paste guardrail (like Antinote)
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = draft.slice(0, start) + plain + draft.slice(end);
    handleContentChange(next);
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = start + plain.length;
    });
  };

  const handleTogglePin = async (note: ScratchNote) => {
    await saveScratchNote({ ...note, pinned: !note.pinned });
    toast.success(note.pinned ? 'Unpinned note' : 'Pinned note');
  };

  const handleDeleteNote = async (note: ScratchNote) => {
    await deleteScratchNote(note.id);
    if (selectedId === note.id) {
      const remaining = scratchNotes.filter((n) => n.id !== note.id);
      setSelectedId(remaining[0]?.id ?? null);
    }
    toast.success('Note deleted');
  };

  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  return (
    <div
      className="flex h-full w-full overflow-hidden bg-paper"
      onMouseMove={() => {
        if (isTyping) setIsTyping(false);
      }}
    >
      {/* Collapsible Minimalist Note List (Bear-style) */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="hidden h-full shrink-0 flex-col overflow-hidden border-r border-border/80 bg-background/70 backdrop-blur-sm sm:flex"
          >
            <div className="relative flex items-center justify-between gap-2 overflow-hidden border-b border-border/70 px-3.5 py-3 text-white">
              <div
                aria-hidden="true"
                className="clarity-bristle-wave pointer-events-none absolute inset-y-0 left-0 flex"
                style={{ width: 'calc(100% + 56px)' }}
              >
                <div
                  className="h-full flex-1"
                  style={{ background: 'linear-gradient(90deg, #6b1d3a, #52152c)' }}
                />
                <svg
                  viewBox="0 0 56 100"
                  preserveAspectRatio="none"
                  className="-ml-px h-full w-14 shrink-0"
                >
                  <path
                    d="M0,0 L20,0 C42,14 14,30 38,48 C52,60 16,78 40,100 L0,100 Z"
                    fill="#52152c"
                  />
                </svg>
              </div>
              <span
                className={cn(
                  SECTION_THEMES.scratchbook.fontClass,
                  'clarity-band-content relative z-10 text-[22px] leading-none tracking-[0.07em] text-white',
                )}
              >
                Scratchbook
              </span>
              <button
                type="button"
                onClick={handleCreateNote}
                title="New note"
                className="clarity-band-content relative z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white transition-all hover:bg-white/25 active:scale-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="px-3 py-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter notes..."
                  className="h-7 w-full rounded-lg border border-border/80 bg-card pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto px-2.5 pb-4 pt-2">
              {filteredNotes.length === 0 ? (
                <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                  No notes yet. Click + to write.
                </p>
              ) : (
                filteredNotes.map((note) => {
                  const active = activeNote?.id === note.id;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setSelectedId(note.id)}
                      className={cn(
                        'group flex w-full flex-col items-start rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer',
                        active
                          ? 'bg-card text-foreground shadow-2xs ring-1 ring-border/70'
                          : 'text-muted-foreground hover:bg-accent/55 hover:text-foreground',
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-medium text-foreground">
                          {note.title || 'Untitled note'}
                        </span>
                        {note.pinned && <Pin className="h-2.5 w-2.5 shrink-0 text-muted-foreground" />}
                      </div>
                      <span className="mt-0.5 text-[10px] text-muted-foreground">
                        {formatNoteTime(note.updatedAt)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Distraction-Free Paper Writing Canvas */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Zen-fading minimalist toolbar */}
        <div
          className={cn(
            'flex items-center justify-between gap-2 px-3 py-3 transition-opacity duration-500 sm:px-5 md:px-6',
            isTyping ? 'opacity-15 hover:opacity-100' : 'opacity-100',
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              className="hidden rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex cursor-pointer"
              title="Toggle notes list"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <Button
              size="icon"
              variant="ghost"
              onClick={handleCreateNote}
              className="h-8 w-8 shrink-0 sm:hidden"
              title="New note"
              aria-label="New note"
            >
              <Plus className="h-4 w-4" />
            </Button>
            {scratchNotes.length > 1 && (
              <div className="min-w-0 flex-1 max-w-[148px] sm:hidden">
                <Select
                  value={activeNote?.id ?? ''}
                  onValueChange={(val) => setSelectedId(val)}
                >
                  <SelectTrigger className="h-8 px-2.5 text-[11px]">
                    <SelectValue placeholder="Select note" />
                  </SelectTrigger>
                  <SelectContent>
                    {scratchNotes.map((n) => (
                      <SelectItem key={n.id} value={n.id}>
                        {n.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Curated 2-Font Toggle: Editorial Serif vs Clean Sans */}
            <div className="inline-flex items-center rounded-lg border border-border/80 bg-card/80 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => switchFont('serif')}
                className={cn(
                  'rounded-md px-2.5 py-0.5 font-serif transition-all cursor-pointer',
                  font === 'serif'
                    ? 'bg-secondary text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Serif
              </button>
              <button
                type="button"
                onClick={() => switchFont('sans')}
                className={cn(
                  'rounded-md px-2.5 py-0.5 font-sans transition-all cursor-pointer',
                  font === 'sans'
                    ? 'bg-secondary text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Sans
              </button>
            </div>

            {activeNote && (
              <>
                <button
                  type="button"
                  onClick={() => handleTogglePin(activeNote)}
                  className={cn(
                    'rounded-lg p-1.5 transition-colors hover:bg-accent cursor-pointer',
                    activeNote.pinned ? 'text-foreground' : 'text-muted-foreground',
                  )}
                  title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNote(activeNote)}
                  className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                  title="Delete note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Centered Editorial Writing Area */}
        <div className="flex-1 overflow-y-auto px-6 pb-16 pt-4 md:px-12 md:pt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeNote?.id ?? 'empty'}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="mx-auto flex h-full max-w-[65ch] flex-col"
            >
              <textarea
                value={draft}
                onChange={(e) => handleContentChange(e.target.value)}
                onPaste={handlePaste}
                placeholder="Write a thought, an idea, or something to remember..."
                className={cn(
                  'min-h-[65vh] w-full flex-1 resize-none bg-transparent text-foreground placeholder:text-muted-foreground/45 focus:outline-none',
                  font === 'serif'
                    ? 'font-serif text-[19px] leading-[1.82] tracking-[-0.005em]'
                    : 'font-sans text-[15.5px] leading-[1.78] tracking-[-0.01em]',
                )}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Quiet status bar */}
        <div
          className={cn(
            'flex items-center justify-between px-6 py-2.5 text-[11px] text-muted-foreground/75 transition-opacity duration-500',
            isTyping ? 'opacity-20' : 'opacity-100',
          )}
        >
          <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
          <span>{saveState === 'saving' ? 'Saving...' : 'Saved'}</span>
        </div>
      </div>
    </div>
  );
}
