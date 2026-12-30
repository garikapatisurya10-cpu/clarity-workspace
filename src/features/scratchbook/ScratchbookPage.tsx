import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Grid2x2,
  Italic,
  PanelLeft,
  Pin,
  Plus,
  Search,
  Strikethrough,
  Trash2,
  Underline,
} from 'lucide-react';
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
import { extractPlainText, sanitizeNoteHtml } from '@/lib/sanitizeHtml';
import {
  focusEditorOnNewLine,
  handleAntinoteBeforeInput,
  handleAntinoteEditorClick,
  handleAntinotePaste,
  tryHandleAntinoteCommandKey,
} from '@/lib/antinoteCommands';
import { cn, createId } from '@/lib/utils';
import { SmartResultsBar } from './SmartResultsBar';
import type { ScratchNote } from '@/types/models';

type WritingFont = 'serif' | 'sans' | 'comic';
const FONT_STORAGE_KEY = 'clarity-scratch-font';
const GRID_STORAGE_KEY = 'clarity-scratch-grid';

function deriveTitle(html: string): string {
  const plain = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:div|p|li)[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  const firstLine = plain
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
  const [draftHtml, setDraftHtml] = useState('');
  const [query, setQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  const [font, setFont] = useState<WritingFont>(() => {
    try {
      const saved = localStorage.getItem(FONT_STORAGE_KEY);
      if (saved === 'sans' || saved === 'comic' || saved === 'serif') return saved;
    } catch {
      // ignore
    }
    return 'serif';
  });

  const [showGrid, setShowGrid] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GRID_STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const toggleGrid = () => {
    setShowGrid((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(GRID_STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const editorRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const swipeAccumRef = useRef(0);
  const swipeTimerRef = useRef<number | null>(null);
  const lastSwipeRef = useRef(0);
  const typingTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ noteId: string | null; html: string } | null>(null);
  const notesMapRef = useRef<Map<string, ScratchNote>>(new Map());
  const activeNoteIdRef = useRef<string | null>(null);

  useEffect(() => {
    const map = new Map<string, ScratchNote>();
    for (const n of scratchNotes) map.set(n.id, n);
    notesMapRef.current = map;
  }, [scratchNotes]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scratchNotes;
    return scratchNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        extractPlainText(n.content).toLowerCase().includes(q),
    );
  }, [scratchNotes, query]);

  const activeNote: ScratchNote | null = useMemo(() => {
    if (selectedId) {
      return scratchNotes.find((n) => n.id === selectedId) ?? null;
    }
    return scratchNotes[0] ?? null;
  }, [scratchNotes, selectedId]);

  // Sync editor DOM cleanly when switching notes
  const initialFocusDoneRef = useRef(false);
  useEffect(() => {
    activeNoteIdRef.current = activeNote?.id ?? null;
    const clean = sanitizeNoteHtml(activeNote?.content ?? '');
    setDraftHtml(clean);
    if (editorRef.current && editorRef.current.innerHTML !== clean) {
      editorRef.current.innerHTML = clean;
    }
    if (activeNote && !selectedId) {
      setSelectedId(activeNote.id);
    }
    if (!initialFocusDoneRef.current) {
      initialFocusDoneRef.current = true;
      window.setTimeout(() => focusEditorOnNewLine(editorRef.current), 60);
    }
  }, [activeNote?.id]);

  const flushPendingSave = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    const now = new Date().toISOString();
    const existing = pending.noteId ? notesMapRef.current.get(pending.noteId) : undefined;
    if (existing) {
      await saveScratchNote({
        ...existing,
        title: deriveTitle(pending.html),
        content: pending.html,
        updatedAt: now,
      });
    } else if (extractPlainText(pending.html)) {
      const note: ScratchNote = {
        id: pending.noteId ?? createId(),
        title: deriveTitle(pending.html),
        content: pending.html,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      notesMapRef.current.set(note.id, note);
      await saveScratchNote(note);
      if (!activeNoteIdRef.current) {
        activeNoteIdRef.current = note.id;
        setSelectedId(note.id);
      }
    }
    setSaveState('saved');
  };

  const switchFont = (next: WritingFont) => {
    setFont(next);
    try {
      localStorage.setItem(FONT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleCreateNote = async () => {
    await flushPendingSave();
    const now = new Date().toISOString();
    const note: ScratchNote = {
      id: createId(),
      title: 'Untitled note',
      content: '',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    notesMapRef.current.set(note.id, note);
    activeNoteIdRef.current = note.id;
    await saveScratchNote(note);
    setSelectedId(note.id);
    setDraftHtml('');
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
      editorRef.current.focus();
    }
  };

  const scheduleSave = (rawHtml: string) => {
    const clean = sanitizeNoteHtml(rawHtml);
    const targetId = activeNoteIdRef.current;
    setDraftHtml(clean);
    setIsTyping(true);
    setSaveState('saving');
    pendingSaveRef.current = { noteId: targetId, html: clean };

    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setIsTyping(false), 1800);

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushPendingSave();
    }, 320);
  };

  const applyFormat = (cmd: 'bold' | 'italic' | 'underline' | 'strikeThrough') => {
    editorRef.current?.focus();
    document.execCommand(cmd, false);
    if (editorRef.current) {
      scheduleSave(editorRef.current.innerHTML);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (tryHandleAntinoteCommandKey(e, editorRef.current, scheduleSave)) {
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        applyFormat('bold');
      } else if (key === 'i') {
        e.preventDefault();
        applyFormat('italic');
      } else if (key === 'u') {
        e.preventDefault();
        applyFormat('underline');
      } else if (key === 'x' && e.shiftKey) {
        e.preventDefault();
        applyFormat('strikeThrough');
      }
    }
  };

  // Image paste -> Apple Vision OCR; text paste -> plain-text guardrail
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    void handleAntinotePaste(e, editorRef.current, scheduleSave);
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

  const activeIndex = activeNote ? scratchNotes.findIndex((n) => n.id === activeNote.id) : -1;

  // Antinote-style two-finger horizontal swipe with light friction & empty-note guard
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX > absY && absX > 1) {
        e.preventDefault();
        if (scratchNotes.length === 0) return;
        const now = Date.now();
        if (now - lastSwipeRef.current < 460) return;
        swipeAccumRef.current += e.deltaX;
        if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
        swipeTimerRef.current = window.setTimeout(() => {
          swipeAccumRef.current = 0;
        }, 190);

        if (swipeAccumRef.current >= 48) {
          swipeAccumRef.current = 0;
          lastSwipeRef.current = now;
          if (activeIndex >= 0 && activeIndex < scratchNotes.length - 1) {
            void flushPendingSave();
            const next = scratchNotes[activeIndex + 1];
            activeNoteIdRef.current = next.id;
            setSelectedId(next.id);
          } else {
            const currentText = extractPlainText(editorRef.current?.innerHTML ?? draftHtml).trim();
            if (!currentText) {
              toast.error('Current note is empty', { id: 'scratch-empty-limit' });
            } else {
              void handleCreateNote();
            }
          }
        } else if (swipeAccumRef.current <= -48) {
          swipeAccumRef.current = 0;
          lastSwipeRef.current = now;
          if (activeIndex > 0) {
            void flushPendingSave();
            const prev = scratchNotes[activeIndex - 1];
            activeNoteIdRef.current = prev.id;
            setSelectedId(prev.id);
          }
        }
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
    };
  }, [scratchNotes, activeIndex, draftHtml]);

  const plainText = extractPlainText(draftHtml);
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;

  return (
    <div
      className="flex h-full w-full overflow-hidden bg-paper"
      onMouseMove={() => {
        if (isTyping) setIsTyping(false);
      }}
    >
      {/* Collapsible Minimalist Note List */}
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
        {/* Zen-fading minimalist toolbar with Formatting & 3-Font Switcher */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 transition-opacity duration-500 sm:px-5 md:px-6',
            isTyping ? 'opacity-20 hover:opacity-100' : 'opacity-100',
          )}
        >
          <div className="flex min-w-0 items-center gap-1.5">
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
              <div className="min-w-0 max-w-[130px] flex-1 sm:hidden">
                <Select value={activeNote?.id ?? ''} onValueChange={(val) => setSelectedId(val)}>
                  <SelectTrigger className="h-8 px-2 text-[11px]">
                    <SelectValue placeholder="Note" />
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

            {/* Formatting Controls (B / I / U / S) */}
            <div className="inline-flex items-center rounded-lg border border-border/80 bg-card/80 p-0.5">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('bold');
                }}
                title="Bold (Ctrl/Cmd + B)"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('italic');
                }}
                title="Italic (Ctrl/Cmd + I)"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('underline');
                }}
                title="Underline (Ctrl/Cmd + U)"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <Underline className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('strikeThrough');
                }}
                title="Strikethrough (Ctrl/Cmd + Shift + X)"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <Strikethrough className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* 3-Font Toggle: Editorial Serif, Clean Sans, Comic (Bangers) */}
            <div className="inline-flex items-center rounded-lg border border-border/80 bg-card/80 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => switchFont('serif')}
                className={cn(
                  'rounded-md px-2 py-0.5 font-serif transition-all cursor-pointer',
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
                  'rounded-md px-2 py-0.5 font-sans transition-all cursor-pointer',
                  font === 'sans'
                    ? 'bg-secondary text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Sans
              </button>
              <button
                type="button"
                onClick={() => switchFont('comic')}
                className={cn(
                  'rounded-md px-2 py-0.5 font-[family-name:var(--font-comic)] tracking-[0.06em] transition-all cursor-pointer',
                  font === 'comic'
                    ? 'bg-secondary text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Comic
              </button>
            </div>

            <button
              type="button"
              onClick={toggleGrid}
              className={cn(
                'rounded-lg p-1.5 transition-colors hover:bg-accent cursor-pointer',
                showGrid ? 'text-foreground' : 'text-muted-foreground/60',
              )}
              title={showGrid ? 'Hide dot grid' : 'Show dot grid'}
              aria-label={showGrid ? 'Hide dot grid' : 'Show dot grid'}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
            </button>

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

        {/* Full-Width Rich Writing Canvas with Optional Antinote Dot-Grid */}
        <div
          ref={canvasRef}
          className={cn(
            'flex-1 overflow-y-auto px-4 pb-14 pt-4 sm:px-6 md:px-7 md:pt-6',
            showGrid && 'clarity-dot-grid',
          )}
        >
          <div className="relative flex h-full w-full flex-col">
            {!plainText && (
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute left-0 top-0 text-muted-foreground/45 select-none',
                  font === 'serif'
                    ? 'font-serif text-[19px] leading-[1.82]'
                    : font === 'comic'
                      ? 'font-[family-name:var(--font-comic-body)] text-[18px] leading-[1.78]'
                      : 'font-sans text-[15.5px] leading-[1.78]',
                )}
              >
                Write a thought... try ~list, ~to-do, or paste an image for OCR
              </span>
            )}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Scratchbook note editor"
              onBeforeInput={(e) => handleAntinoteBeforeInput(e, editorRef.current, scheduleSave)}
            onInput={(e) => scheduleSave(e.currentTarget.innerHTML)}
              onClick={(e) => handleAntinoteEditorClick(e, editorRef.current, scheduleSave)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              className={cn(
                'clarity-note-editor min-h-[65vh] w-full flex-1 bg-transparent text-foreground focus:outline-none [&_s]:line-through [&_strike]:line-through [&_u]:underline',
                font === 'serif'
                  ? 'font-serif text-[19px] leading-[1.82] tracking-[-0.005em]'
                  : font === 'comic'
                    ? 'font-[family-name:var(--font-comic-body)] text-[18px] leading-[1.78]'
                    : 'font-sans text-[15.5px] leading-[1.78] tracking-[-0.01em]',
              )}
            />
          </div>
        </div>

        {/* Automatic Live Smart Outputs (Time Zones, Dates, Math, Months) */}
        <SmartResultsBar html={draftHtml} />

        {/* Quiet status bar */}
        <div
          className={cn(
            'flex items-center justify-between px-6 py-2.5 text-[11px] text-muted-foreground/75 transition-opacity duration-500',
            isTyping ? 'opacity-20' : 'opacity-100',
          )}
        >
          <span>
            {wordCount} {wordCount === 1 ? 'word' : 'words'} · Ctrl/Cmd+B/I/U
          </span>
          <span>{saveState === 'saving' ? 'Saving...' : 'Saved'}</span>
        </div>
      </div>
    </div>
  );
}
