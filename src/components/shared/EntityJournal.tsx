import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Strikethrough, Underline } from 'lucide-react';
import { extractPlainText, sanitizeNoteHtml } from '@/lib/sanitizeHtml';
import { cn } from '@/lib/utils';

type WritingFont = 'serif' | 'sans' | 'comic';
const FONT_STORAGE_KEY = 'clarity-scratch-font';

interface EntityJournalProps {
  entityKey: string;
  initialHtml: string;
  placeholder?: string;
  accentClass?: string;
  onSave: (cleanHtml: string) => Promise<void>;
}

export function EntityJournal({
  entityKey,
  initialHtml,
  placeholder = 'Write your thoughts, reflections, lessons learned, or plans...',
  accentClass = 'bg-secondary text-foreground',
  onSave,
}: EntityJournalProps) {
  const [draftHtml, setDraftHtml] = useState(() => sanitizeNoteHtml(initialHtml));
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

  const editorRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clean = sanitizeNoteHtml(initialHtml);
    setDraftHtml(clean);
    if (editorRef.current && editorRef.current.innerHTML !== clean) {
      editorRef.current.innerHTML = clean;
    }
  }, [entityKey]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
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

  const scheduleSave = (rawHtml: string) => {
    const clean = sanitizeNoteHtml(rawHtml);
    setDraftHtml(clean);
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await onSave(clean);
      setSaveState('saved');
    }, 350);
  };

  const applyFormat = (cmd: 'bold' | 'italic' | 'underline' | 'strikeThrough') => {
    editorRef.current?.focus();
    document.execCommand(cmd, false);
    if (editorRef.current) {
      scheduleSave(editorRef.current.innerHTML);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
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

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, plain);
    if (editorRef.current) {
      scheduleSave(editorRef.current.innerHTML);
    }
  };

  const plainText = extractPlainText(draftHtml);
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-paper shadow-2xs">
      {/* Minimalist Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/50 px-4 py-2">
        <div className="inline-flex items-center rounded-lg border border-border/80 bg-card/80 p-0.5">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormat('bold');
            }}
            title="Bold (Cmd+B)"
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
            title="Italic (Cmd+I)"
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
            title="Underline (Cmd+U)"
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
            title="Strikethrough (Cmd+Shift+X)"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border/80 bg-card/80 p-0.5 text-[11px]">
          {(['serif', 'sans', 'comic'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => switchFont(f)}
              className={cn(
                'rounded-md px-2 py-0.5 capitalize transition-all cursor-pointer',
                f === 'serif' && 'font-serif',
                f === 'sans' && 'font-sans',
                f === 'comic' && 'font-[family-name:var(--font-comic-body)] font-bold',
                font === f ? accentClass : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Paper Canvas */}
      <div className="relative min-h-[300px] px-5 py-5 sm:px-7">
        {!plainText && (
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute left-5 top-5 text-muted-foreground/45 select-none sm:left-7',
              font === 'serif'
                ? 'font-serif text-[17px] leading-[1.8]'
                : font === 'comic'
                  ? 'font-[family-name:var(--font-comic-body)] text-[17px] leading-[1.75]'
                  : 'font-sans text-[14.5px] leading-[1.75]',
            )}
          >
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Journal editor"
          onInput={(e) => scheduleSave(e.currentTarget.innerHTML)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          className={cn(
            'min-h-[260px] w-full bg-transparent text-foreground focus:outline-none [&_s]:line-through [&_strike]:line-through [&_u]:underline',
            font === 'serif'
              ? 'font-serif text-[17px] leading-[1.8]'
              : font === 'comic'
                ? 'font-[family-name:var(--font-comic-body)] text-[17px] leading-[1.75]'
                : 'font-sans text-[14.5px] leading-[1.75]',
          )}
        />
      </div>

      {/* Quiet status bar */}
      <div className="flex items-center justify-between border-t border-border/60 px-5 py-2 text-[11px] text-muted-foreground/75">
        <span>
          {wordCount} {wordCount === 1 ? 'word' : 'words'} · Cmd+B/I/U
        </span>
        <span>{saveState === 'saving' ? 'Saving...' : 'Saved'}</span>
      </div>
    </div>
  );
}
