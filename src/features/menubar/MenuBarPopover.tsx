import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Italic,
  Monitor,
  Moon,
  Pin,
  Plus,
  Search,
  Strikethrough,
  Sun,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { useTheme } from '@/components/theme/ThemeProvider';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { resolveEvents } from '@/lib/events';
import { extractPlainText, sanitizeNoteHtml } from '@/lib/sanitizeHtml';
import {
  handleAntinoteBeforeInput,
  handleAntinoteEditorClick,
  handleAntinotePaste,
  tryHandleAntinoteCommandKey,
} from '@/lib/antinoteCommands';
import { cn, createId, formatShortDate, todayISO } from '@/lib/utils';
import { ClarityLogoMark } from '@/components/brand/ClarityLogo';
import {
  EventsIcon,
  ScratchbookIcon,
  TasksIcon,
  TimeIcon,
} from '@/components/brand/SectionIcons';
import { TimeConversionPad } from '@/features/time/TimeConversionPad';
import type { ScratchNote } from '@/types/models';

type MenuTab = 'tasks' | 'scratchbook' | 'events' | 'time';
type WritingFont = 'serif' | 'sans' | 'comic';

const TAB_STORAGE_KEY = 'clarity-menubar-tab';
const FONT_STORAGE_KEY = 'clarity-scratch-font';

const TAB_ORDER: MenuTab[] = ['tasks', 'scratchbook', 'events', 'time'];

const HEADER_GRADIENTS: Record<MenuTab, { from: string; to: string }> = {
  tasks: { from: '#1e3a8a', to: '#172e6e' },
  scratchbook: { from: '#6b1d3a', to: '#52152c' },
  events: { from: '#854d0e', to: '#6b3d0a' },
  time: { from: '#5c3a21', to: '#462b18' },
};

interface TauriGlobal {
  event?: {
    listen: <T = unknown>(
      event: string,
      handler: (ev: { payload?: T }) => void,
    ) => Promise<() => void>;
  };
  core?: {
    invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
  };
}

function getTauri(): TauriGlobal | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI__?: TauriGlobal };
  return w.__TAURI__ ?? null;
}

function loadSavedTab(): MenuTab {
  try {
    const raw = localStorage.getItem(TAB_STORAGE_KEY);
    if (raw === 'tasks' || raw === 'scratchbook' || raw === 'events' || raw === 'time') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'tasks';
}

function deriveNoteTitle(html: string): string {
  const plain = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p)>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  const firstLine = plain
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean);
  return firstLine ? firstLine.slice(0, 64) : 'Untitled note';
}

interface MenuBarPopoverProps {
  standalone?: boolean;
  onClose?: () => void;
}

/**
 * Antinote-inspired Scratchbook inside the Menu Bar:
 * - Subtle tactile dot-grid paper surface
 * - Two-finger horizontal swipe flips smoothly between notes (swipe past last creates a new note)
 * - Minimal pagination dots + < > buttons at bottom, zero dropdown clutter
 */
function CompactScratchbook() {
  const { scratchNotes, saveScratchNote, deleteScratchNote } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [slideDir, setSlideDir] = useState(1);
  const [draftHtml, setDraftHtml] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [font, setFont] = useState<WritingFont>(() => {
    try {
      const saved = localStorage.getItem(FONT_STORAGE_KEY);
      if (saved === 'sans' || saved === 'comic' || saved === 'serif') return saved;
    } catch {
      // ignore
    }
    return 'sans';
  });

  const editorRef = useRef<HTMLDivElement | null>(null);
  const swipeZoneRef = useRef<HTMLDivElement | null>(null);
  const swipeAccumRef = useRef(0);
  const swipeTimerRef = useRef<number | null>(null);
  const lastSwipeRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ noteId: string | null; html: string } | null>(null);
  const notesMapRef = useRef<Map<string, ScratchNote>>(new Map());
  const activeNoteIdRef = useRef<string | null>(null);

  useEffect(() => {
    const map = new Map<string, ScratchNote>();
    for (const n of scratchNotes) map.set(n.id, n);
    notesMapRef.current = map;
  }, [scratchNotes]);

  const activeNote: ScratchNote | null = useMemo(() => {
    if (selectedId) {
      const found = scratchNotes.find((n) => n.id === selectedId);
      if (found) return found;
    }
    return scratchNotes[0] ?? null;
  }, [scratchNotes, selectedId]);

  const activeIndex = activeNote ? scratchNotes.findIndex((n) => n.id === activeNote.id) : -1;

  useEffect(() => {
    activeNoteIdRef.current = activeNote?.id ?? null;
    const clean = sanitizeNoteHtml(activeNote?.content ?? '');
    setDraftHtml(clean);
    if (editorRef.current && editorRef.current.innerHTML !== clean) {
      editorRef.current.innerHTML = clean;
    }
    if (activeNote && selectedId !== activeNote.id) {
      setSelectedId(activeNote.id);
    }
  }, [activeNote?.id]);

  const flushPendingSave = useCallback(async () => {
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
        title: deriveNoteTitle(pending.html),
        content: pending.html,
        updatedAt: now,
      });
    } else if (extractPlainText(pending.html)) {
      const note: ScratchNote = {
        id: pending.noteId ?? createId(),
        title: deriveNoteTitle(pending.html),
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
  }, [saveScratchNote]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
    };
  }, []);

  const switchFont = (next: WritingFont) => {
    setFont(next);
    try {
      localStorage.setItem(FONT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleCreateNote = useCallback(async () => {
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
    setSlideDir(1);
    await saveScratchNote(note);
    setSelectedId(note.id);
    setDraftHtml('');
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
      editorRef.current.focus();
    }
  }, [flushPendingSave, saveScratchNote]);

  const goToIndex = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= scratchNotes.length) return;
      void flushPendingSave();
      const target = scratchNotes[nextIdx];
      activeNoteIdRef.current = target.id;
      setSlideDir(nextIdx > activeIndex ? 1 : -1);
      setSelectedId(target.id);
    },
    [scratchNotes, activeIndex, flushPendingSave],
  );

  // Two-finger horizontal swipe flips between Scratchbook notes (Antinote behavior)
  useEffect(() => {
    const el = swipeZoneRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX > absY && absX > 1) {
        e.preventDefault();
        e.stopPropagation();

        const now = Date.now();
        if (now - lastSwipeRef.current < 300) return;

        swipeAccumRef.current += e.deltaX;
        if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
        swipeTimerRef.current = window.setTimeout(() => {
          swipeAccumRef.current = 0;
        }, 220);

        if (swipeAccumRef.current >= 24) {
          swipeAccumRef.current = 0;
          lastSwipeRef.current = now;
          if (activeIndex >= 0 && activeIndex < scratchNotes.length - 1) {
            goToIndex(activeIndex + 1);
          } else {
            // Swipe past last note -> create a fresh Antinote card
            void handleCreateNote();
          }
        } else if (swipeAccumRef.current <= -24) {
          swipeAccumRef.current = 0;
          lastSwipeRef.current = now;
          if (activeIndex > 0) {
            goToIndex(activeIndex - 1);
          }
        }
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [activeIndex, scratchNotes.length, draftHtml, goToIndex, handleCreateNote]);

  const scheduleSave = (rawHtml: string) => {
    const clean = sanitizeNoteHtml(rawHtml);
    const targetId = activeNoteIdRef.current;
    setDraftHtml(clean);
    setSaveState('saving');
    pendingSaveRef.current = { noteId: targetId, html: clean };

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushPendingSave();
    }, 280);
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
      if (key === 'f' || key === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      } else if (key === 'b') {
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

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    void handleAntinotePaste(e, editorRef.current, scheduleSave);
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scratchNotes;
    return scratchNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        extractPlainText(n.content).toLowerCase().includes(q),
    );
  }, [scratchNotes, searchQuery]);

  const handleTogglePin = async () => {
    if (!activeNote) return;
    await saveScratchNote({ ...activeNote, pinned: !activeNote.pinned });
  };

  const handleDeleteCurrent = async () => {
    if (!activeNote) return;
    const snapshot = { ...activeNote };
    await deleteScratchNote(activeNote.id);
    const remaining = scratchNotes.filter((n) => n.id !== activeNote.id);
    setSelectedId(remaining[0]?.id ?? null);
    toast.success('Note deleted', {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveScratchNote(snapshot);
          setSelectedId(snapshot.id);
        },
      },
    });
  };

  const plainText = extractPlainText(draftHtml);

  return (
    <div
      ref={swipeZoneRef}
      className="flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-paper shadow-2xs"
    >
      {/* Slim Zen Toolbar: Formatting + Mixed-Case Fonts + New Note */}
      <div className="flex items-center justify-between gap-1 border-b border-border/60 bg-card/55 px-2.5 py-1.5">
        <div className="inline-flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormat('bold');
            }}
            title="Bold (Cmd+B)"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Bold className="h-3 w-3" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormat('italic');
            }}
            title="Italic (Cmd+I)"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Italic className="h-3 w-3" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormat('underline');
            }}
            title="Underline (Cmd+U)"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Underline className="h-3 w-3" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormat('strikeThrough');
            }}
            title="Strikethrough (Cmd+Shift+X)"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Strikethrough className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <div className="inline-flex items-center rounded-md border border-border/70 bg-card/80 p-0.5 text-[10px]">
            {(['serif', 'sans', 'comic'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => switchFont(f)}
                className={cn(
                  'rounded px-1.5 py-0.5 capitalize transition-all cursor-pointer',
                  f === 'serif' && 'font-serif',
                  f === 'sans' && 'font-sans',
                  f === 'comic' && 'font-[family-name:var(--font-comic-body)] font-bold',
                  font === f
                    ? 'bg-[#6b1d3a] text-white dark:bg-[#88254a]'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((o) => !o);
              setSearchQuery('');
            }}
            title="Search all notes (Cmd+F)"
            aria-label="Search all notes"
            className={cn(
              'rounded-md p-1 transition-colors hover:bg-accent cursor-pointer',
              searchOpen
                ? 'bg-[#6b1d3a]/15 text-[#6b1d3a] dark:bg-[#88254a]/40 dark:text-[#f5c2d4]'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Search className="h-3 w-3" />
          </button>

          {activeNote && (
            <button
              type="button"
              onClick={handleTogglePin}
              title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
              className={cn(
                'rounded-md p-1 transition-colors hover:bg-accent cursor-pointer',
                activeNote.pinned ? 'text-[#6b1d3a] dark:text-[#f5c2d4]' : 'text-muted-foreground',
              )}
            >
              <Pin className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCreateNote()}
            title="New note"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#6b1d3a] text-white transition-colors hover:bg-[#54162d] dark:bg-[#88254a] dark:hover:bg-[#9e2c57] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Global Search Drawer across all notes */}
      <AnimatePresence initial={false}>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-b border-border/70 bg-card/85 backdrop-blur-md"
          >
            <div className="p-2">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-2.5 h-3 w-3 text-muted-foreground" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all notes..."
                  autoFocus
                  className="h-7 w-full rounded-lg border border-border/80 bg-background pl-7 pr-7 text-[11px] text-foreground placeholder:text-muted-foreground/65 focus:outline-none focus:ring-1 focus:ring-[#6b1d3a]/40"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="absolute right-1.5 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-1.5 max-h-[120px] space-y-0.5 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <p className="py-2 text-center text-[10.5px] text-muted-foreground">
                    No matching notes
                  </p>
                ) : (
                  searchResults.map((n) => {
                    const snippet = extractPlainText(n.content).slice(0, 56);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void flushPendingSave();
                          activeNoteIdRef.current = n.id;
                          setSelectedId(n.id);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className={cn(
                          'flex w-full flex-col items-start rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent cursor-pointer',
                          n.id === activeNote?.id && 'bg-secondary/80',
                        )}
                      >
                        <span className="w-full truncate text-[11px] font-semibold text-foreground">
                          {n.title || 'Untitled note'}
                        </span>
                        {snippet && (
                          <span className="w-full truncate text-[10px] text-muted-foreground">
                            {snippet}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Antinote Dot-Grid Paper Canvas with instant non-blocking note flip */}
      <div className="clarity-dot-grid relative flex-1 overflow-y-auto overscroll-contain px-4 py-3 select-text">
        <motion.div
          key={activeNote?.id ?? 'blank'}
          initial={{ opacity: 0, x: slideDir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="relative min-h-[225px]"
        >
          {!plainText && (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute left-0 top-0 text-muted-foreground/45 select-none',
                font === 'serif'
                  ? 'font-serif text-[15px] leading-[1.65]'
                  : font === 'comic'
                    ? 'font-[family-name:var(--font-comic-body)] text-[14.5px] leading-[1.6]'
                    : 'font-sans text-[13.5px] leading-[1.6]',
              )}
            >
              Jot anything... ~list, ~to-do, swipe ⇄, or paste image
            </span>
          )}
          <div
            ref={(node) => {
              editorRef.current = node;
              if (node && document.activeElement !== node) {
                const clean = sanitizeNoteHtml(activeNote?.content ?? '');
                if (node.innerHTML !== clean) node.innerHTML = clean;
              }
            }}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Menu bar scratchbook editor"
            onBeforeInput={(e) => handleAntinoteBeforeInput(e, editorRef.current, scheduleSave)}
            onInput={(e) => scheduleSave(e.currentTarget.innerHTML)}
            onClick={(e) => handleAntinoteEditorClick(e, editorRef.current, scheduleSave)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            className={cn(
              'clarity-note-editor min-h-[225px] w-full bg-transparent text-foreground focus:outline-none [&_s]:line-through [&_strike]:line-through [&_u]:underline',
              font === 'serif'
                ? 'font-serif text-[15px] leading-[1.65]'
                : font === 'comic'
                  ? 'font-[family-name:var(--font-comic-body)] text-[14.5px] leading-[1.6]'
                  : 'font-sans text-[13.5px] leading-[1.6]',
            )}
          />
        </motion.div>
      </div>

      {/* Antinote-style Pagination Dots & Quiet Status Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-card/45 px-2.5 py-1.5 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => goToIndex(activeIndex - 1)}
            title="Previous note"
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-1 px-1">
            {(() => {
              const maxDots = 7;
              const total = scratchNotes.length;
              const start =
                total <= maxDots
                  ? 0
                  : Math.max(0, Math.min(activeIndex - Math.floor(maxDots / 2), total - maxDots));
              return scratchNotes.slice(start, start + maxDots).map((n, offset) => {
                const idx = start + offset;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    title={n.title || `Note ${idx + 1}`}
                    className={cn(
                      'h-1.5 rounded-full transition-all cursor-pointer',
                      idx === activeIndex
                        ? 'w-3.5 bg-[#6b1d3a] dark:bg-[#f5c2d4]'
                        : 'w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60',
                    )}
                  />
                );
              });
            })()}
            {scratchNotes.length === 0 && (
              <span className="h-1.5 w-3.5 rounded-full bg-[#6b1d3a] dark:bg-[#f5c2d4]" />
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeIndex >= 0 && activeIndex < scratchNotes.length - 1) {
                goToIndex(activeIndex + 1);
              } else {
                void handleCreateNote();
              }
            }}
            title={
              activeIndex < scratchNotes.length - 1 ? 'Next note' : 'New note'
            }
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span>
            {scratchNotes.length > 0 ? `${activeIndex + 1}/${scratchNotes.length}` : '1/1'} ·{' '}
            {saveState === 'saving' ? 'Saving...' : 'Saved'}
          </span>
          {activeNote && (
            <button
              type="button"
              onClick={() => void handleDeleteCurrent()}
              title="Delete note"
              className="rounded p-0.5 text-muted-foreground/75 transition-colors hover:bg-destructive/10 hover:text-destructive cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MenuBarPopover({ standalone = false, onClose }: MenuBarPopoverProps) {
  const { tasks, stages, events, saveTask, deleteTask, saveEvent } = useWorkspace();
  const { preferences, activeSpace, setActiveSpace } = usePreferences();
  const { theme, cycleTheme } = useTheme();

  const [tab, setTabState] = useState<MenuTab>(() => loadSavedTab());
  const [slideDir, setSlideDir] = useState(1);
  const [quickTask, setQuickTask] = useState('');
  const [openPulse, setOpenPulse] = useState(0);
  const [arrowX, setArrowX] = useState<number | null>(null);
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);
  const [showPastEvents, setShowPastEvents] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);

  const setTab = useCallback(
    (next: MenuTab) => {
      if (next === tab) return;
      setSlideDir(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(tab) ? 1 : -1);
      setTabState(next);
      try {
        localStorage.setItem(TAB_STORAGE_KEY, next);
      } catch {
        // ignore
      }
    },
    [tab],
  );

  // Listen to native Tauri "menubar-open" (with exact tray arrowX) and "menubar-open-smart-notes"
  useEffect(() => {
    if (!standalone) return;
    const tauri = getTauri();
    if (!tauri?.event) return;
    let unlistenOpen: (() => void) | undefined;
    let unlistenSmart: (() => void) | undefined;
    tauri.event
      .listen<{ arrowX?: number }>('menubar-open', (ev) => {
        if (typeof ev.payload?.arrowX === 'number') {
          setArrowX(ev.payload.arrowX);
        }
        setOpenPulse((p) => p + 1);
      })
      .then((fn) => {
        unlistenOpen = fn;
      })
      .catch(() => {});
    tauri.event
      .listen('menubar-open-smart-notes', () => {
        setTabState('time');
        try {
          localStorage.setItem(TAB_STORAGE_KEY, 'time');
        } catch {
          // ignore
        }
        setOpenPulse((p) => p + 1);
      })
      .then((fn) => {
        unlistenSmart = fn;
      })
      .catch(() => {});
    return () => {
      unlistenOpen?.();
      unlistenSmart?.();
    };
  }, [standalone]);

  // Escape closes the native panel cleanly
  useEffect(() => {
    if (!standalone) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const tauri = getTauri();
        tauri?.core?.invoke('close_menubar').catch(() => {});
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [standalone]);

  // Prevent native horizontal overscroll/black-space across the widget
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const preventHorizontalBounce = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 1) {
        e.preventDefault();
      }
    };
    el.addEventListener('wheel', preventHorizontalBounce, { passive: false });
    return () => el.removeEventListener('wheel', preventHorizontalBounce);
  }, []);

  const today = todayISO();
  const completedStageIds = useMemo(
    () => new Set(stages.filter((s) => s.isCompleted).map((s) => s.id)),
    [stages],
  );
  const completedStage = stages.find((s) => s.isCompleted) ?? stages[stages.length - 1];
  const openStage = stages.find((s) => !s.isCompleted) ?? stages[0];
  const openTasks = useMemo(
    () =>
      tasks
        .filter((t) => !completedStageIds.has(t.stageId))
        .sort((a, b) => {
          if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          if (a.dueDate) return -1;
          if (b.dueDate) return 1;
          return a.order - b.order;
        }),
    [tasks, completedStageIds],
  );
  const completedTasks = useMemo(
    () =>
      tasks
        .filter((t) => completedStageIds.has(t.stageId))
        .sort((a, b) =>
          (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt),
        ),
    [tasks, completedStageIds],
  );
  const { upcoming, past } = useMemo(() => resolveEvents(events, today), [events, today]);

  const activeTheme = SECTION_THEMES[tab];
  const gradient = HEADER_GRADIENTS[tab];

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTask.trim();
    if (!trimmed || !openStage) return;
    const now = new Date().toISOString();
    await saveTask({
      id: createId(),
      title: trimmed,
      description: '',
      subtasks: [],
      dueDate: null,
      stageId: openStage.id,
      order: tasks.length,
      milestoneId: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    setQuickTask('');
    toast.success('Task added');
  };

  const handleToggleTaskComplete = async (taskId: string) => {
    const t = tasks.find((x) => x.id === taskId);
    if (!t || !completedStage || !openStage) return;
    const isDone = completedStageIds.has(t.stageId);
    const prevStageId = t.stageId;
    const prevCompletedAt = t.completedAt ?? null;
    const nextStage = isDone ? openStage : completedStage;
    const now = new Date().toISOString();
    await saveTask({
      ...t,
      stageId: nextStage.id,
      completedAt: isDone ? null : now,
      updatedAt: now,
    });
    toast.success(isDone ? `Restored "${t.title}"` : `Completed "${t.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask({
            ...t,
            stageId: prevStageId,
            completedAt: prevCompletedAt,
            updatedAt: new Date().toISOString(),
          });
        },
      },
    });
  };

  const handleDeleteTask = async (taskId: string) => {
    const t = tasks.find((x) => x.id === taskId);
    if (!t) return;
    const snapshot = { ...t };
    await deleteTask(taskId);
    toast.success(`Deleted "${snapshot.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          void saveTask(snapshot);
        },
      },
    });
  };

  const handleToggleEventComplete = async (eventId: string) => {
    const ev = events.find((e) => e.id === eventId);
    if (!ev || ev.recurrence !== 'none') return;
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

  const tabs: Array<{
    id: MenuTab;
    label: string;
    Icon: React.ComponentType<{ className?: string; active?: boolean; inverted?: boolean }>;
  }> = [
    { id: 'tasks', label: 'Tasks', Icon: TasksIcon },
    { id: 'scratchbook', label: 'Notes', Icon: ScratchbookIcon },
    { id: 'events', label: 'Events', Icon: EventsIcon },
    { id: 'time', label: 'Smart', Icon: TimeIcon },
  ];

  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  const themeTitle =
    theme === 'light' ? 'Theme: Light' : theme === 'dark' ? 'Theme: Dark' : 'Theme: System';

  // Caret horizontal position (relative to inner popover card, accounting for 10px wrapper padding)
  const caretLeftStyle =
    arrowX !== null ? { left: `${Math.max(24, Math.min(358, arrowX - 10))}px` } : { left: '50%' };

  return (
    <motion.div
      ref={rootRef}
      key={standalone ? `open-${openPulse}` : 'preview'}
      initial={{ opacity: 0, y: -7, scale: 0.972 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative flex flex-col pt-2',
        standalone ? 'h-full w-full' : 'h-[536px] w-[384px]',
      )}
    >
      {/* Native macOS Popover Caret Pointer connecting cleanly to the Clarity Menu Bar icon */}
      <div
        aria-hidden="true"
        style={caretLeftStyle}
        className="pointer-events-none absolute top-0 z-30 -translate-x-1/2"
      >
        <svg width="20" height="10" viewBox="0 0 20 10" fill="none">
          <path
            d="M1 10 L8.4 1.9 C9.25 1 10.75 1 11.6 1.9 L19 10 Z"
            fill={gradient.from}
          />
          <path
            d="M1.5 9.6 L8.5 1.9 C9.3 1.05 10.7 1.05 11.5 1.9 L18.5 9.6"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Main Popover Surface */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/80 text-foreground transition-colors duration-300',
          activeTheme.canvasBgClass,
          standalone
            ? 'shadow-[0_18px_42px_-12px_rgba(0,0,0,0.3)] dark:shadow-[0_22px_48px_-10px_rgba(0,0,0,0.7)] ring-1 ring-black/6 dark:ring-white/10'
            : 'shadow-2xl ring-1 ring-black/6 dark:ring-white/10',
        )}
      >
        {/* Color-Coded Editorial Header Band */}
        <div className="relative overflow-hidden px-3.5 py-2.5 text-white">
          <div
            key={`wave-${tab}`}
            aria-hidden="true"
            className="clarity-bristle-wave pointer-events-none absolute inset-y-0 left-0 flex"
            style={{ width: 'calc(100% + 56px)' }}
          >
            <div
              className="h-full flex-1"
              style={{ background: `linear-gradient(90deg, ${gradient.from}, ${gradient.to})` }}
            />
            <svg
              viewBox="0 0 56 100"
              preserveAspectRatio="none"
              className="-ml-px h-full w-14 shrink-0"
            >
              <path
                d="M0,0 L20,0 C42,14 14,30 38,48 C52,60 16,78 40,100 L0,100 Z"
                fill={gradient.to}
              />
            </svg>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2">
            {/* Dynamic Logo + Section Title */}
            <div className="flex min-w-0 items-center gap-2">
              <ClarityLogoMark
                section={tab}
                className="h-6 w-6 rounded-lg shadow-xs ring-1 ring-white/25"
              />
              <div className="min-w-0">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={tab}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      activeTheme.fontClass,
                      'truncate leading-none text-white',
                      tab === 'scratchbook'
                        ? 'text-[19px] tracking-[0.06em]'
                        : 'text-[15px] font-bold tracking-[-0.02em]',
                    )}
                  >
                    {activeTheme.label}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Right Controls: Clean Personal | Work Toggle + Theme Cycle + Optional Close */}
            <div className="flex shrink-0 items-center gap-1.5">
              {preferences.workProfileEnabled && (
                <div className="inline-flex items-center rounded-lg bg-black/20 p-0.5 text-[10px] font-bold backdrop-blur-sm ring-1 ring-white/15">
                  {(['personal', 'work'] as const).map((space) => (
                    <button
                      key={space}
                      type="button"
                      onClick={() => setActiveSpace(space)}
                      className={cn(
                        'rounded-md px-2 py-0.5 capitalize transition-all cursor-pointer',
                        activeSpace === space
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-white/75 hover:text-white',
                      )}
                    >
                      {space}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={cycleTheme}
                title={themeTitle}
                aria-label={themeTitle}
                className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-white/12 text-white/90 transition-colors hover:bg-white/22 hover:text-white cursor-pointer"
              >
                <ThemeIcon className="h-3.5 w-3.5" />
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-white/12 text-white/90 transition-colors hover:bg-white/22 hover:text-white cursor-pointer"
                  title="Close preview"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Color-Coded 4-Tab Bar with Framer Motion layoutId Spring */}
        <div className="grid grid-cols-4 gap-1 border-b border-border/70 bg-card/60 px-2 py-1.5 backdrop-blur-sm">
          {tabs.map(({ id, label, Icon }) => {
            const active = tab === id;
            const sectionTheme = SECTION_THEMES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  'relative flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold transition-colors cursor-pointer',
                  active ? 'text-white' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <motion.div
                    layoutId="menubar-active-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className={cn('absolute inset-0 rounded-xl', sectionTheme.solidPillClass)}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1">
                  <Icon className="h-3.5 w-3.5" active={active} inverted={active} />
                  <span>{label}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Animated Section Content Body */}
        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${activeSpace}-${tab}`}
              initial={{ opacity: 0, x: slideDir * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -slideDir * 16 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full overflow-y-auto overscroll-contain p-3"
            >
              {tab === 'tasks' && (
                <div className="space-y-2.5">
                  <form onSubmit={handleAddTask} className="flex gap-1.5">
                    <input
                      value={quickTask}
                      onChange={(e) => setQuickTask(e.target.value)}
                      placeholder={`Quick add to ${activeSpace}...`}
                      className="h-8.5 flex-1 rounded-xl border border-border/80 bg-card px-3 text-xs text-foreground placeholder:text-muted-foreground/65 shadow-2xs focus:border-[#1e3a8a]/50 focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15 dark:focus:border-[#93b4f8]/50"
                    />
                    <button
                      type="submit"
                      disabled={!quickTask.trim()}
                      className={cn(
                        'inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl transition-all disabled:opacity-35 active:scale-95 cursor-pointer',
                        SECTION_THEMES.tasks.ctaClass,
                      )}
                      title="Add task"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </form>

                  {openTasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-9 text-center">
                      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#1e3a8a]/10 dark:bg-[#93b4f8]/15">
                        <TasksIcon className="h-4.5 w-4.5" active />
                      </div>
                      <p className="text-xs font-medium text-foreground">All caught up</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        No open tasks in {activeSpace}.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <AnimatePresence initial={false}>
                        {openTasks.slice(0, 14).map((task) => {
                          const stage = stages.find((s) => s.id === task.stageId);
                          const isOverdue = Boolean(task.dueDate && task.dueDate < today);
                          return (
                            <motion.div
                              key={task.id}
                              layout="position"
                              initial={{ opacity: 0, y: -8, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{
                                opacity: 0,
                                x: 16,
                                height: 0,
                                paddingTop: 0,
                                paddingBottom: 0,
                                marginBottom: 0,
                                overflow: 'hidden',
                              }}
                              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                              className="group flex items-center gap-2.5 rounded-xl border border-transparent bg-card/75 px-2.5 py-2 shadow-2xs transition-colors hover:border-border/80 hover:bg-card"
                            >
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.82 }}
                                onClick={() => handleToggleTaskComplete(task.id)}
                                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-muted-foreground/45 text-transparent transition-colors hover:border-[#1e3a8a] hover:text-[#1e3a8a] dark:hover:border-[#93b4f8] dark:hover:text-[#93b4f8] cursor-pointer"
                                title="Complete task"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                              </motion.button>
                              <span className="flex-1 truncate text-xs font-medium text-foreground">
                                {task.title}
                              </span>
                              {stage && (
                                <span className="hidden shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground sm:inline-block">
                                  {stage.name}
                                </span>
                              )}
                              {task.dueDate && (
                                <span
                                  className={cn(
                                    'shrink-0 text-[10px] font-medium tabular-nums',
                                    isOverdue
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-muted-foreground',
                                  )}
                                >
                                  {formatShortDate(task.dueDate)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(task.id)}
                                title="Delete task"
                                className="rounded-md p-0.5 text-muted-foreground/0 transition-colors hover:bg-destructive/10 hover:text-destructive group-hover:text-muted-foreground/70 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}

                  {completedTasks.length > 0 && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => setShowCompletedTasks((s) => !s)}
                        className="inline-flex items-center gap-1 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                      >
                        {showCompletedTasks ? (
                          <ChevronDown className="h-3 w-3" />
                        ) : (
                          <ChevronRight className="h-3 w-3" />
                        )}
                        <span>Completed · {completedTasks.length}</span>
                      </button>

                      <AnimatePresence initial={false}>
                        {showCompletedTasks && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="mt-1.5 space-y-1 overflow-hidden"
                          >
                            <AnimatePresence initial={false}>
                              {completedTasks.slice(0, 10).map((task) => (
                                <motion.div
                                  key={task.id}
                                  layout="position"
                                  initial={{ opacity: 0, y: -4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{
                                    opacity: 0,
                                    x: -14,
                                    height: 0,
                                    paddingTop: 0,
                                    paddingBottom: 0,
                                    overflow: 'hidden',
                                  }}
                                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                  className="group flex items-center gap-2.5 rounded-xl bg-card/45 px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-card/80"
                                >
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.82 }}
                                    onClick={() => handleToggleTaskComplete(task.id)}
                                    title="Undo completion"
                                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#14532d] bg-[#14532d] text-white dark:border-[#22c55e] dark:bg-[#22c55e] cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                  </motion.button>
                                  <span className="flex-1 truncate text-xs line-through">
                                    {task.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTask(task.id)}
                                    title="Delete task"
                                    className="rounded-md p-0.5 text-muted-foreground/0 transition-colors hover:bg-destructive/10 hover:text-destructive group-hover:text-muted-foreground/70 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </motion.div>
                              ))}
                            </AnimatePresence>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {tab === 'scratchbook' && <CompactScratchbook />}

              {tab === 'events' && (
                <div className="space-y-2">
                  {upcoming.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-9 text-center">
                      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#854d0e]/12 dark:bg-[#e6c27a]/15">
                        <EventsIcon className="h-4.5 w-4.5" active />
                      </div>
                      <p className="text-xs font-medium text-foreground">No upcoming events</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Your {activeSpace} calendar is clear.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <AnimatePresence initial={false}>
                        {upcoming.slice(0, 12).map(({ event, nextDate, countdownLabel }) => (
                          <motion.div
                            key={event.id}
                            layout="position"
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{
                              opacity: 0,
                              x: 14,
                              height: 0,
                              paddingTop: 0,
                              paddingBottom: 0,
                              overflow: 'hidden',
                            }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            className="flex items-center justify-between gap-2.5 rounded-xl border border-border/75 bg-card/85 px-3 py-2.5 shadow-2xs transition-colors hover:bg-card"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              {event.recurrence === 'none' && (
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.82 }}
                                  onClick={() => handleToggleEventComplete(event.id)}
                                  title="Mark event completed"
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-muted-foreground/45 text-transparent transition-colors hover:border-[#854d0e] hover:text-[#854d0e] dark:hover:border-[#e6c27a] dark:hover:text-[#e6c27a] cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                </motion.button>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-foreground">
                                  {event.title}
                                </p>
                                <p className="mt-0.5 text-[10.5px] text-muted-foreground tabular-nums">
                                  {formatShortDate(nextDate)}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#854d0e]/12 px-2 py-0.5 text-[10px] font-semibold text-[#854d0e] dark:bg-[#e6c27a]/15 dark:text-[#fde68a]">
                              {countdownLabel}
                            </span>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  {past.length > 0 && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPastEvents((s) => !s)}
                        className="inline-flex items-center gap-1 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                      >
                        {showPastEvents ? (
                          <ChevronDown className="h-3 w-3" />
                        ) : (
                          <ChevronRight className="h-3 w-3" />
                        )}
                        <span>Completed &amp; Past · {past.length}</span>
                      </button>

                      <AnimatePresence initial={false}>
                        {showPastEvents && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="mt-1.5 space-y-1 overflow-hidden"
                          >
                            {past.slice(0, 10).map(({ event, nextDate, countdownLabel }) => (
                              <div
                                key={event.id}
                                className="flex items-center justify-between gap-2 rounded-xl bg-card/45 px-2.5 py-2 text-muted-foreground"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  {event.recurrence === 'none' && event.completed && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleEventComplete(event.id)}
                                      title="Undo completion"
                                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#14532d] bg-[#14532d] text-white dark:border-[#22c55e] dark:bg-[#22c55e] cursor-pointer"
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                    </button>
                                  )}
                                  <span
                                    className={cn(
                                      'truncate text-xs',
                                      event.completed && 'line-through',
                                    )}
                                  >
                                    {event.title}
                                  </span>
                                </div>
                                <span className="shrink-0 text-[10px] tabular-nums">
                                  {event.completed ? countdownLabel : formatShortDate(nextDate)}
                                </span>
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}

              {tab === 'time' && <TimeConversionPad compact autoFocus={standalone} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
