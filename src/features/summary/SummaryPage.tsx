import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as ContextMenu from '@radix-ui/react-context-menu';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  Video,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useWorkspace } from '@/data/DataProvider';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { useCloudSync } from '@/components/auth/CloudSyncProvider';
import { SectionHeaderBand } from '@/components/shared/SectionHeaderBand';
import { SummaryIcon } from '@/components/brand/SectionIcons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TaskDetailSheet } from '@/features/tasks/TaskDetailSheet';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import {
  createLocalFolderBriefSource,
  evaluateBriefFreshness,
  formatBriefDateLabel,
  formatGeneratedTime,
  getTauriCore,
  loadConvertedBriefMap,
  markBriefItemConverted,
  parseBriefHtmlJson,
  pickMorningBriefsFolderNative,
  SUGGESTED_BRIEF_FOLDER,
} from '@/lib/morningBriefs';
import { createCloudBriefSource, syncMorningBriefToCloud } from '@/lib/cloudBriefs';
import { cn, createId } from '@/lib/utils';
import type {
  MorningBriefData,
  MorningBriefItem,
  MorningBriefManifest,
  MorningBriefRunSummary,
  Task,
} from '@/types/models';

const SOURCE_FILTERS = ['All', 'Email', 'Teams', 'WhatsApp', 'Meeting', 'Calendar'] as const;
type SourceFilter = (typeof SOURCE_FILTERS)[number];

function sourceBadgeClass(source: string): string {
  const s = source.toLowerCase();
  if (s === 'email') {
    return 'bg-blue-500/12 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300';
  }
  if (s === 'teams') {
    return 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300';
  }
  if (s === 'whatsapp') {
    return 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300';
  }
  if (s === 'meeting' || s === 'meetings') {
    return 'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300';
  }
  if (s === 'calendar') {
    return 'bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300';
  }
  return 'bg-secondary text-secondary-foreground';
}

function buildItemKey(date: string, sectionId: string, item: MorningBriefItem, idx: number): string {
  return `${date}::${sectionId}::${item.rank ?? idx}::${(item.title || item.ask || item.text || '').slice(0, 40)}`;
}

interface BriefItemContextMenuProps {
  itemTitle: string;
  itemSummary: string;
  sourceLine?: string;
  primaryLink?: string;
  itemKey: string;
  onConvertToTask: (
    title: string,
    description: string,
    itemKey: string,
    mode: 'backlog-sheet' | 'todo-quick',
  ) => void;
  children: React.ReactNode;
}

function BriefItemContextMenu({
  itemTitle,
  itemSummary,
  sourceLine,
  primaryLink,
  itemKey,
  onConvertToTask,
  children,
}: BriefItemContextMenuProps) {
  const [selectedText, setSelectedText] = useState('');

  const captureSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? '';
    setSelectedText(sel);
  };

  const resolvedTitle = selectedText || itemTitle || itemSummary.slice(0, 72) || 'Follow up';
  const resolvedDesc = [sourceLine, itemSummary, primaryLink ? `Link: ${primaryLink}` : '']
    .filter(Boolean)
    .join('\n\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedText || `${itemTitle}\n${itemSummary}`.trim());
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy text');
    }
  };

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild onContextMenu={captureSelection}>
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="clarity-select-content z-50 min-w-[225px] overflow-hidden rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-2xl ring-1 ring-black/8 dark:ring-white/10">
          <ContextMenu.Label className="max-w-[220px] truncate px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {selectedText ? `Selection: "${selectedText.slice(0, 28)}"` : 'Brief Action'}
          </ContextMenu.Label>

          <ContextMenu.Item
            onSelect={() => onConvertToTask(resolvedTitle, resolvedDesc, itemKey, 'backlog-sheet')}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold outline-none transition-colors hover:bg-accent focus:bg-accent"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#2e2252] dark:text-[#c4b5fd]" />
            <span>Convert to Task</span>
          </ContextMenu.Item>

          <ContextMenu.Item
            onSelect={() => onConvertToTask(resolvedTitle, resolvedDesc, itemKey, 'todo-quick')}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium outline-none transition-colors hover:bg-accent focus:bg-accent"
          >
            <Plus className="h-3.5 w-3.5 text-[#1e3a8a] dark:text-[#93b4f8]" />
            <span>Quick-Add to To Do</span>
          </ContextMenu.Item>

          <ContextMenu.Separator className="my-1.5 h-px bg-border/80" />

          <ContextMenu.Item
            onSelect={() => void handleCopy()}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus:bg-accent"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{selectedText ? 'Copy Selection' : 'Copy Summary'}</span>
          </ContextMenu.Item>

          {primaryLink && (
            <ContextMenu.Item
              onSelect={() => window.open(primaryLink, '_blank', 'noopener,noreferrer')}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus:bg-accent"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Original Thread</span>
            </ContextMenu.Item>
          )}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

export function SummaryPage() {
  const { tasks, stages, saveTask } = useWorkspace();
  const { preferences, updatePreferences } = usePreferences();
  const { user: cloudUser, isOnline } = useCloudSync();
  const isDesktopApp = Boolean(getTauriCore());
  const folderPath = preferences.morningBriefsFolder.trim();

  const [manifest, setManifest] = useState<MorningBriefManifest | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [brief, setBrief] = useState<MorningBriefData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    waiting_on_others: true,
    resolved: false,
    whatsapp_fyi: false,
    whatsapp_open_asks: false,
    whatsapp_older_asks: false,
  });
  const [convertedMap, setConvertedMap] = useState<Record<string, string>>(() =>
    loadConvertedBriefMap(),
  );
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [draftFolder, setDraftFolder] = useState(folderPath || SUGGESTED_BRIEF_FOLDER);

  // Browser / PWA fallback store for locally dropped/uploaded HTML files
  const [browserBriefs, setBrowserBriefs] = useState<Record<string, MorningBriefData>>({});
  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const latestKnownDateRef = useRef<string | null>(null);

  const editingTask = editingTaskId ? tasks.find((t) => t.id === editingTaskId) ?? null : null;

  const loadLocalBriefs = useCallback(
    async (explicitFile?: string | null, silent = false) => {
      if (!isDesktopApp || !folderPath) return;
      if (!silent) setLoading(true);
      setError(null);

      try {
        const source = createLocalFolderBriefSource(folderPath);
        const mf = await source.listRuns();
        setManifest(mf);

        const latest = mf.runs[0] ?? null;
        if (!latest) {
          setBrief(null);
          setSelectedFile(null);
          setError('No Morning Brief runs found in manifest.json yet.');
          return;
        }

        // Auto-advance to latest file when a brand-new brief arrives
        const prevLatest = latestKnownDateRef.current;
        latestKnownDateRef.current = latest.date;
        const shouldAutoAdvance = Boolean(prevLatest && latest.date > prevLatest);

        const targetFile =
          explicitFile ??
          (shouldAutoAdvance || !selectedFile || !mf.runs.some((r) => r.file === selectedFile)
            ? latest.file
            : selectedFile);

        setSelectedFile(targetFile);
        const loaded = await source.readBrief(targetFile);
        setBrief(loaded);

        // Silently mirror loaded local brief to Supabase so iPhone & Windows can read it too
        void syncMorningBriefToCloud(loaded, targetFile);

        if (shouldAutoAdvance) {
          toast.success(`Updated to latest brief (${formatBriefDateLabel(latest.date, latest.weekday)})`);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : typeof err === 'string'
              ? err
              : 'Could not load Morning Briefs.';
        setError(msg);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isDesktopApp, folderPath, selectedFile],
  );

  const loadCloudBriefs = useCallback(
    async (explicitFile?: string | null, silent = false) => {
      if (!cloudUser || !isOnline) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const source = createCloudBriefSource();
        const mf = await source.listRuns();
        if (mf.runs.length === 0) return;
        setManifest(mf);
        const targetFile =
          explicitFile ??
          (selectedFile && mf.runs.some((r) => r.file === selectedFile)
            ? selectedFile
            : mf.runs[0].file);
        setSelectedFile(targetFile);
        const loaded = await source.readBrief(targetFile);
        setBrief(loaded);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Could not load cloud Morning Briefs.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [cloudUser, isOnline, selectedFile],
  );

  // Initial load when folderPath changes (desktop) or from Supabase Cloud (iPhone / Windows PWA)
  useEffect(() => {
    if (isDesktopApp && folderPath) {
      void loadLocalBriefs(null, false);
    } else if (cloudUser && isOnline) {
      void loadCloudBriefs(null, false);
    }
  }, [isDesktopApp, folderPath, cloudUser, isOnline]);

  // Lightweight auto-refresh on window focus & 5-min visibility-aware interval (0 idle CPU)
  useEffect(() => {
    if (!isDesktopApp || !folderPath) return;
    const onFocus = () => {
      void loadLocalBriefs(undefined, true);
    };
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadLocalBriefs(undefined, true);
      }
    }, 5 * 60 * 1000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [isDesktopApp, folderPath, loadLocalBriefs]);

  const handleSelectDateFile = async (fileName: string) => {
    setSelectedFile(fileName);
    if (isDesktopApp && folderPath) {
      await loadLocalBriefs(fileName, false);
    } else if (browserBriefs[fileName]) {
      setBrief(browserBriefs[fileName]);
    } else if (cloudUser && isOnline) {
      await loadCloudBriefs(fileName, false);
    }
  };

  // Web/PWA multi-HTML upload handler (works identically with real Morning Brief HTML files)
  const handleBrowserFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextMap: Record<string, MorningBriefData> = { ...browserBriefs };
    const runs: MorningBriefRunSummary[] = manifest ? [...manifest.runs] : [];
    let importedCount = 0;

    for (const file of Array.from(files)) {
      if (!file.name.endsWith('.html')) continue;
      try {
        const text = await file.text();
        const parsed = parseBriefHtmlJson(text);
        nextMap[file.name] = parsed;
        void syncMorningBriefToCloud(parsed, file.name);
        const summary: MorningBriefRunSummary = {
          date: parsed.date,
          weekday: parsed.weekday,
          file: file.name,
          generated_at: parsed.generated_at,
          artifact_url: parsed.artifact_url,
          headline: parsed.headline,
          needs_attention: parsed.counts?.needs_attention ?? 0,
          by_source: parsed.counts?.by_source ?? {},
          sections: parsed.sections.map((s) => s.id),
        };
        const existingIdx = runs.findIndex((r) => r.date === parsed.date);
        if (existingIdx >= 0) runs[existingIdx] = summary;
        else runs.push(summary);
        importedCount++;
      } catch {
        toast.error(`Skipped "${file.name}" — missing brief-data JSON`);
      }
    }

    if (importedCount > 0) {
      runs.sort((a, b) => b.date.localeCompare(a.date));
      const nextManifest: MorningBriefManifest = {
        schema: 'morning-brief-manifest/v1',
        updated_at: new Date().toISOString(),
        runs,
      };
      setBrowserBriefs(nextMap);
      setManifest(nextManifest);
      const latest = runs[0];
      setSelectedFile(latest.file);
      setBrief(nextMap[latest.file]);
      setError(null);
      toast.success(`Loaded ${importedCount} Morning Brief${importedCount > 1 ? 's' : ''}`);
    }
    if (fileUploadRef.current) fileUploadRef.current.value = '';
  };

  const handleConvertToTask = async (
    title: string,
    description: string,
    itemKey: string,
    mode: 'backlog-sheet' | 'todo-quick',
  ) => {
    const cleanTitle = title.trim().slice(0, 140) || 'Untitled task';
    const openStage = stages.find((s) => !s.isCompleted) ?? stages[0];
    const now = new Date().toISOString();
    const newTask: Task = {
      id: createId(),
      title: cleanTitle,
      description: description.trim(),
      subtasks: [],
      dueDate: null,
      // Backlog by default when opening TaskDetailSheet; To Do on Quick-Add
      stageId: mode === 'todo-quick' ? openStage?.id ?? '' : '',
      subBucketId: null,
      order: tasks.length,
      milestoneId: null,
      eventId: null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await saveTask(newTask);
    setConvertedMap(markBriefItemConverted(itemKey, newTask.id));

    if (mode === 'backlog-sheet') {
      setEditingTaskId(newTask.id);
      toast.success('Created in Backlog — customize details');
    } else {
      toast.success(`Added to ${openStage?.name ?? 'To Do'}: "${cleanTitle}"`);
    }
  };

  const handleBrowseFolder = async () => {
    try {
      const chosen = await pickMorningBriefsFolderNative();
      if (chosen) {
        setDraftFolder(chosen);
        updatePreferences({ morningBriefsFolder: chosen });
        toast.success('Morning Briefs folder connected');
      }
    } catch {
      toast.error('Could not open macOS folder picker');
    }
  };

  const freshness = useMemo(
    () => evaluateBriefFreshness(manifest, brief?.date ?? null, brief?.counts?.by_source),
    [manifest, brief],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesItem = useCallback(
    (item: MorningBriefItem): boolean => {
      if (sourceFilter !== 'All') {
        const srcs = (item.sources ?? []).map((s) => s.toLowerCase());
        const target = sourceFilter.toLowerCase();
        const line = `${item.source_line ?? ''} ${item.group ?? ''}`.toLowerCase();
        const hasMatch =
          srcs.some((s) => s === target || (target === 'meeting' && s.includes('meeting'))) ||
          (srcs.length === 0 && line.includes(target));
        if (!hasMatch) return false;
      }
      if (!normalizedQuery) return true;
      const haystack = [
        item.title,
        item.source_line,
        item.text,
        item.group,
        item.who_asked,
        item.ask,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    },
    [sourceFilter, normalizedQuery],
  );

  const sectionById = useMemo(() => {
    const map = new Map(brief?.sections.map((s) => [s.id, s]) ?? []);
    return map;
  }, [brief]);

  const needsAttentionSection = sectionById.get('needs_attention');
  const meetingsSection = sectionById.get('meetings_since_last_brief');
  const secondarySections = useMemo(
    () =>
      (brief?.sections ?? []).filter(
        (s) => s.id !== 'needs_attention' && s.id !== 'meetings_since_last_brief',
      ),
    [brief],
  );

  const filteredNeedsAttention = useMemo(
    () => (needsAttentionSection?.items ?? []).filter(matchesItem),
    [needsAttentionSection, matchesItem],
  );

  const filteredMeetings = useMemo(
    () => (meetingsSection?.items ?? []).filter((it) => {
      if (!normalizedQuery) return true;
      return `${it.title ?? ''} ${it.source_line ?? ''} ${it.text ?? ''}`
        .toLowerCase()
        .includes(normalizedQuery);
    }),
    [meetingsSection, normalizedQuery],
  );

  const bySource = brief?.counts?.by_source;
  const sourceStats: Array<{ label: string; value: number | null | undefined }> = [
    { label: 'Email', value: bySource?.email },
    { label: 'Teams', value: bySource?.teams },
    { label: 'WhatsApp', value: bySource?.whatsapp },
    { label: 'Meetings', value: bySource?.meetings },
    ...(bySource && 'calendar_prep' in bySource
      ? [{ label: 'Calendar', value: bySource.calendar_prep }]
      : []),
  ];

  const subtitleText = brief
    ? `${brief.weekday}, ${formatBriefDateLabel(brief.date, brief.weekday).replace(/^[^,]+,\s*/, '')} · ${brief.counts?.needs_attention ?? needsAttentionSection?.item_count ?? 0} needs attention`
    : 'Daily WhatsApp, Granola, Teams & Email digest';

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-5 py-6 md:px-8 md:py-8">
      {/* Hidden browser HTML uploader (Web / PWA fallback) */}
      <input
        ref={fileUploadRef}
        type="file"
        accept=".html,text/html"
        multiple
        className="hidden"
        onChange={(e) => void handleBrowserFiles(e.target.files)}
      />

      {/* Deep Midnight Indigo Editorial Header Band */}
      <SectionHeaderBand
        colorFrom="#2e2252"
        colorTo="#21183c"
        title="Summary"
        subtitle={subtitleText}
        fontClass={SECTION_THEMES.summary.fontClass}
        icon={<SummaryIcon inverted className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            {!isDesktopApp && (
              <button
                type="button"
                onClick={() => fileUploadRef.current?.click()}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white ring-1 ring-white/20 transition-all hover:bg-white/25 active:scale-[0.97] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Load HTML</span>
              </button>
            )}
            {isDesktopApp && folderPath && (
              <button
                type="button"
                onClick={() => void loadLocalBriefs(selectedFile, false)}
                disabled={loading}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white ring-1 ring-white/20 transition-all hover:bg-white/25 active:scale-[0.97] disabled:opacity-50 cursor-pointer"
                title="Check for newer brief"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
                <span>Refresh</span>
              </button>
            )}
          </div>
        }
      />

      {/* Setup Card when no folder configured (Desktop) or no HTML imported yet (Web/PWA) */}
      {!brief && !loading && (
        <div className="rounded-2xl border border-dashed border-border bg-card/70 p-6 shadow-2xs">
          <div className="mx-auto max-w-lg space-y-4 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2e2252]/12 text-[#2e2252] dark:bg-[#c4b5fd]/15 dark:text-[#c4b5fd]">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-foreground">
                {error ? 'Could not read Morning Briefs' : 'Connect your Morning Briefs folder'}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {error
                  ? error
                  : isDesktopApp
                    ? 'Select the local folder containing manifest.json and morning-brief_YYYY-MM-DD.html files. You can change this path anytime in Settings.'
                    : 'Running in Web/PWA mode — load one or more morning-brief_YYYY-MM-DD.html files from your device to view and convert items into tasks.'}
              </p>
            </div>

            {isDesktopApp ? (
              <div className="space-y-2.5 text-left">
                <div className="flex gap-2">
                  <Input
                    value={draftFolder}
                    onChange={(e) => setDraftFolder(e.target.value)}
                    placeholder={SUGGESTED_BRIEF_FOLDER}
                    aria-label="Morning Briefs folder path"
                    className="h-9 flex-1 rounded-xl font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleBrowseFolder()}
                    className="h-9 shrink-0 rounded-xl px-3 text-xs font-semibold"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Browse
                  </Button>
                </div>
                <div className="flex justify-center">
                  <Button
                    type="button"
                    onClick={() => {
                      const trimmed = draftFolder.trim();
                      if (!trimmed) return;
                      updatePreferences({ morningBriefsFolder: trimmed });
                      toast.success('Folder saved — loading briefs...');
                    }}
                    className={cn('h-9 rounded-xl px-5 text-xs font-semibold', SECTION_THEMES.summary.ctaClass)}
                  >
                    Connect Folder
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-center">
                <Button
                  type="button"
                  onClick={() => fileUploadRef.current?.click()}
                  className={cn('h-9 rounded-xl px-5 text-xs font-semibold', SECTION_THEMES.summary.ctaClass)}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Load Morning Brief HTML
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Brief Content */}
      {brief && (
        <motion.div
          key={brief.date}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5"
        >
          {/* Explicit Stale / Outdated File Error Banner */}
          <AnimatePresence initial={false}>
            {freshness.warningTitle && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-0.5">
                    <p className="font-bold">{freshness.warningTitle}</p>
                    <p className="text-[11.5px] opacity-90">{freshness.warningDetail}</p>
                  </div>
                </div>
                {freshness.isViewingOlderRun && freshness.latestRun && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSelectDateFile(freshness.latestRun!.file)}
                    className="h-8 shrink-0 rounded-lg bg-amber-500 px-3 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Load Latest ({formatBriefDateLabel(freshness.latestRun.date, freshness.latestRun.weekday)})
                  </Button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Top Control Strip: Date Dropdown (historical summaries) + Source Filters + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {SOURCE_FILTERS.map((f) => {
                const active = sourceFilter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSourceFilter(f)}
                    className={cn(
                      'rounded-xl px-2.5 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer',
                      active
                        ? 'bg-[#2e2252] text-white shadow-2xs dark:bg-[#46347c]'
                        : 'bg-card/80 text-muted-foreground ring-1 ring-border/70 hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {f === 'Meeting' ? 'Meetings' : f}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-44 sm:w-52">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter brief..."
                  className="h-8.5 w-full rounded-xl border border-border/80 bg-card pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground/65 focus:outline-none focus:ring-1 focus:ring-[#2e2252]/40 dark:focus:ring-[#c4b5fd]/40"
                />
              </div>

              {manifest && manifest.runs.length > 0 && (
                <div className="w-48">
                  <Select
                    value={selectedFile ?? manifest.runs[0].file}
                    onValueChange={(val) => void handleSelectDateFile(val)}
                  >
                    <SelectTrigger className="h-8.5 rounded-xl bg-card text-xs font-semibold" aria-label="Select brief date">
                      <Calendar className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                      <SelectValue placeholder="Select date" />
                    </SelectTrigger>
                    <SelectContent>
                      {manifest.runs.map((run, idx) => (
                        <SelectItem key={run.file} value={run.file}>
                          <span className="inline-flex items-center gap-1.5">
                            <span>{formatBriefDateLabel(run.date, run.weekday)}</span>
                            {idx === 0 && (
                              <span className="rounded bg-[#2e2252]/12 px-1 py-px text-[9.5px] font-bold text-[#2e2252] dark:bg-[#c4b5fd]/20 dark:text-[#ddd6fe]">
                                Latest
                              </span>
                            )}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Editorial Headline, Day Acts & Source Breakdown Card */}
          <div className="space-y-3 rounded-2xl border border-border/80 bg-card/85 p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="font-semibold uppercase tracking-wider">
                {brief.weekday}, {brief.date}
                {brief.generated_at ? ` · Generated ${formatGeneratedTime(brief.generated_at)}` : ''}
              </span>
              {brief.artifact_url && (
                <a
                  href={brief.artifact_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#2e2252] hover:underline dark:text-[#c4b5fd]"
                >
                  Open Claude Brief
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-[19px]">
              {brief.headline}
            </h2>

            {/* Source Breakdown (cleanly distinguishes 0 vs null/unavailable) */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11.5px]">
              {sourceStats.map(({ label, value }) => (
                <span
                  key={label}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium tabular-nums',
                    value === null
                      ? 'border-dashed border-amber-500/35 bg-amber-500/8 text-amber-700 dark:text-amber-300'
                      : 'border-border/70 bg-background/70 text-foreground/85',
                  )}
                >
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-bold">{value === null ? 'Unavailable' : value ?? 0}</span>
                </span>
              ))}
            </div>

            {/* Day Acts (Morning / Afternoon / Evening) */}
            {brief.day_acts && brief.day_acts.length > 0 && (
              <div className="grid grid-cols-1 gap-2 border-t border-border/60 pt-3 sm:grid-cols-3">
                {brief.day_acts.map((act, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-background/60 px-3 py-2 text-xs ring-1 ring-border/50"
                  >
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#2e2252] dark:text-[#c4b5fd]">
                      {act.time}
                    </p>
                    <p className="mt-0.5 leading-snug text-foreground/85">{act.text}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Brief Notes / Assumptions */}
            {brief.notes && brief.notes.length > 0 && (
              <div className="space-y-1 border-t border-border/60 pt-2.5 text-[11.5px] text-muted-foreground">
                {brief.notes.map((n, i) => (
                  <p key={i} className="leading-relaxed">
                    • {n}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Section 1: Needs Attention */}
          {needsAttentionSection && (
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <h3 className="font-display text-sm font-bold tracking-tight text-foreground">
                  {needsAttentionSection.title}{' '}
                  <span className="ml-1 rounded-full bg-[#2e2252]/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#2e2252] dark:bg-[#c4b5fd]/18 dark:text-[#ddd6fe]">
                    {filteredNeedsAttention.length}
                  </span>
                </h3>
                <span className="text-[11px] text-muted-foreground">
                  Right-click any item or highlighted text → Convert to Task
                </span>
              </div>

              {filteredNeedsAttention.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                  No items match the current filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredNeedsAttention.map((item, idx) => {
                    const key = buildItemKey(brief.date, needsAttentionSection.id, item, idx);
                    const linkedTaskId = convertedMap[key];
                    const linkedTaskExists = Boolean(
                      linkedTaskId && tasks.some((t) => t.id === linkedTaskId),
                    );
                    const primaryLink = item.links?.[0]?.href;

                    return (
                      <BriefItemContextMenu
                        key={key}
                        itemTitle={item.title ?? ''}
                        itemSummary={item.text ?? ''}
                        sourceLine={item.source_line}
                        primaryLink={primaryLink}
                        itemKey={key}
                        onConvertToTask={(t, d, k, mode) => void handleConvertToTask(t, d, k, mode)}
                      >
                        <div className="group rounded-xl border border-border/80 bg-card/85 p-4 shadow-2xs transition-all hover:border-[#2e2252]/45 hover:bg-card dark:hover:border-[#c4b5fd]/35">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.rank !== undefined && (
                                  <span className="text-[11px] font-bold tabular-nums text-muted-foreground">
                                    #{item.rank}
                                  </span>
                                )}
                                <h4 className="text-[13.5px] font-bold leading-snug text-foreground">
                                  {item.title}
                                </h4>
                                {(item.sources ?? []).map((src) => (
                                  <span
                                    key={src}
                                    className={cn(
                                      'rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
                                      sourceBadgeClass(src),
                                    )}
                                  >
                                    {src}
                                  </span>
                                ))}
                                {item.follow_up_count && item.follow_up_count >= 2 && (
                                  <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                    Chased {item.follow_up_count}×
                                  </span>
                                )}
                                {linkedTaskExists && (
                                  <button
                                    type="button"
                                    onClick={() => setEditingTaskId(linkedTaskId)}
                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 transition-colors hover:bg-emerald-500/25 dark:text-emerald-300 cursor-pointer"
                                    title="Open converted task"
                                  >
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    In Tasks
                                  </button>
                                )}
                              </div>

                              {item.source_line && (
                                <p className="text-[11px] font-medium text-muted-foreground">
                                  {item.source_line}
                                </p>
                              )}

                              {item.text && (
                                <p className="select-text text-[12.5px] leading-relaxed text-foreground/85">
                                  {item.text}
                                </p>
                              )}
                            </div>

                            {primaryLink && (
                              <a
                                href={primaryLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open original thread"
                                className="mt-0.5 shrink-0 rounded-lg p-1.5 text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </BriefItemContextMenu>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Section 2: Dedicated First-Class Meetings & Granola Section */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-[#2e2252] dark:text-[#c4b5fd]" />
                <h3 className="font-display text-sm font-bold tracking-tight text-foreground">
                  Meetings &amp; Granola
                </h3>
                <span className="rounded-full bg-violet-500/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-violet-700 dark:text-violet-300">
                  {bySource?.meetings === null
                    ? 'Unavailable'
                    : filteredMeetings.filter((m) => Boolean(m.title)).length}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {filteredMeetings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-4 text-xs text-muted-foreground">
                  No Granola meeting summaries were included in this brief.
                </div>
              ) : (
                filteredMeetings.map((item, idx) => {
                  const key = buildItemKey(brief.date, 'meetings_since_last_brief', item, idx);
                  const isPlaceholder = !item.title && Boolean(item.text);
                  if (isPlaceholder) {
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-3.5 text-xs text-muted-foreground"
                      >
                        {item.text}
                      </div>
                    );
                  }
                  const linkedTaskId = convertedMap[key];
                  const linkedTaskExists = Boolean(
                    linkedTaskId && tasks.some((t) => t.id === linkedTaskId),
                  );
                  return (
                    <BriefItemContextMenu
                      key={key}
                      itemTitle={item.title ?? 'Meeting action item'}
                      itemSummary={item.text ?? ''}
                      sourceLine={item.source_line}
                      primaryLink={item.links?.[0]?.href}
                      itemKey={key}
                      onConvertToTask={(t, d, k, mode) => void handleConvertToTask(t, d, k, mode)}
                    >
                      <div className="rounded-xl border border-border/80 bg-card/85 p-4 shadow-2xs transition-all hover:border-violet-500/40 hover:bg-card">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-[13.5px] font-bold text-foreground">{item.title}</h4>
                          <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-semibold', sourceBadgeClass('Meeting'))}>
                            Granola
                          </span>
                          {linkedTaskExists && (
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(linkedTaskId)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                            >
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              In Tasks
                            </button>
                          )}
                        </div>
                        {item.source_line && (
                          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                            {item.source_line}
                          </p>
                        )}
                        {item.text && (
                          <p className="mt-1 select-text text-[12.5px] leading-relaxed text-foreground/85">
                            {item.text}
                          </p>
                        )}
                      </div>
                    </BriefItemContextMenu>
                  );
                })
              )}
            </div>
          </section>

          {/* Section 3: Collapsible Secondary Sections (Waiting, Resolved, WhatsApp FYI, All Open WhatsApp Asks) */}
          <div className="space-y-3">
            {secondarySections.map((sec) => {
              const isOpen = Boolean(expandedSections[sec.id]);
              const isAsksTable =
                sec.id === 'whatsapp_open_asks' || sec.id === 'whatsapp_older_asks';
              const secItems = sec.items.filter((it) => {
                if (!normalizedQuery) return true;
                return [it.title, it.source_line, it.text, it.group, it.who_asked, it.ask]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                  .includes(normalizedQuery);
              });

              return (
                <div
                  key={sec.id}
                  className="overflow-hidden rounded-2xl border border-border/80 bg-card/75 shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSections((prev) => ({ ...prev, [sec.id]: !prev[sec.id] }))
                    }
                    className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-accent/50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="font-display text-xs font-bold tracking-tight text-foreground">
                        {sec.title}
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-bold tabular-nums text-muted-foreground">
                        {secItems.length}
                      </span>
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden border-t border-border/60"
                      >
                        {isAsksTable ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-border/60 bg-muted/30 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                                  <th className="px-3.5 py-2">Date</th>
                                  <th className="px-3.5 py-2">Group</th>
                                  <th className="px-3.5 py-2">Who</th>
                                  <th className="px-3.5 py-2">Ask</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/50">
                                {secItems.map((row, rIdx) => {
                                  const key = buildItemKey(brief.date, sec.id, row, rIdx);
                                  const linkedTaskId = convertedMap[key];
                                  const linkedExists = Boolean(
                                    linkedTaskId && tasks.some((t) => t.id === linkedTaskId),
                                  );
                                  return (
                                    <BriefItemContextMenu
                                      key={key}
                                      itemTitle={row.ask ?? row.title ?? 'WhatsApp follow-up'}
                                      itemSummary={`${row.group ?? ''} · ${row.who_asked ?? ''} (${row.date ?? ''})\n${row.ask ?? row.text ?? ''}`}
                                      itemKey={key}
                                      onConvertToTask={(t, d, k, mode) =>
                                        void handleConvertToTask(t, d, k, mode)
                                      }
                                    >
                                      <tr className="transition-colors hover:bg-accent/40">
                                        <td className="whitespace-nowrap px-3.5 py-2.5 text-[11px] text-muted-foreground tabular-nums">
                                          {row.date ?? '—'}
                                        </td>
                                        <td className="max-w-[180px] truncate px-3.5 py-2.5 font-semibold text-foreground">
                                          {row.group ?? '—'}
                                        </td>
                                        <td className="max-w-[160px] truncate px-3.5 py-2.5 text-[11.5px] text-muted-foreground">
                                          {row.who_asked ?? '—'}
                                        </td>
                                        <td className="select-text px-3.5 py-2.5 leading-relaxed text-foreground/90">
                                          <span>{row.ask ?? row.text}</span>
                                          {linkedExists && (
                                            <button
                                              type="button"
                                              onClick={() => setEditingTaskId(linkedTaskId)}
                                              className="ml-2 inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                                            >
                                              ✓ In Tasks
                                            </button>
                                          )}
                                        </td>
                                      </tr>
                                    </BriefItemContextMenu>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="divide-y divide-border/50">
                            {secItems.map((item, iIdx) => {
                              const key = buildItemKey(brief.date, sec.id, item, iIdx);
                              const linkedTaskId = convertedMap[key];
                              const linkedExists = Boolean(
                                linkedTaskId && tasks.some((t) => t.id === linkedTaskId),
                              );
                              return (
                                <BriefItemContextMenu
                                  key={key}
                                  itemTitle={item.title || item.text?.slice(0, 72) || 'Follow-up'}
                                  itemSummary={item.text ?? ''}
                                  sourceLine={item.source_line}
                                  primaryLink={item.links?.[0]?.href}
                                  itemKey={key}
                                  onConvertToTask={(t, d, k, mode) =>
                                    void handleConvertToTask(t, d, k, mode)
                                  }
                                >
                                  <div className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-accent/40">
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {item.title && (
                                          <span className="text-xs font-bold text-foreground">
                                            {item.title}
                                          </span>
                                        )}
                                        {(item.sources ?? []).map((src) => (
                                          <span
                                            key={src}
                                            className={cn(
                                              'rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
                                              sourceBadgeClass(src),
                                            )}
                                          >
                                            {src}
                                          </span>
                                        ))}
                                        {linkedExists && (
                                          <button
                                            type="button"
                                            onClick={() => setEditingTaskId(linkedTaskId)}
                                            className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                                          >
                                            ✓ In Tasks
                                          </button>
                                        )}
                                      </div>
                                      {item.text && (
                                        <p className="select-text text-xs leading-relaxed text-muted-foreground">
                                          {item.text}
                                        </p>
                                      )}
                                    </div>
                                    {item.links?.[0]?.href && (
                                      <a
                                        href={item.links[0].href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="shrink-0 rounded-md p-1 text-muted-foreground/60 hover:bg-accent hover:text-foreground"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    )}
                                  </div>
                                </BriefItemContextMenu>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Opens immediately after right-click -> Convert to Task so user can set due date, stage, milestone */}
      <TaskDetailSheet task={editingTask} onClose={() => setEditingTaskId(null)} />
    </div>
  );
}
