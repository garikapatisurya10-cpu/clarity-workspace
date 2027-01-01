import type {
  MorningBriefBySource,
  MorningBriefData,
  MorningBriefManifest,
  MorningBriefRunSummary,
} from '@/types/models';

export const SUGGESTED_BRIEF_FOLDER = '~/Documents/Whatsapp chat/Morning Briefs';
const CONVERTED_STORAGE_KEY = 'clarity-summary-converted-v1';

interface TauriCore {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

export function getTauriCore(): TauriCore | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI__?: { core?: TauriCore } };
  return w.__TAURI__?.core ?? null;
}

/**
 * Pluggable BriefSource interface (future-ready for online/cloud sources
 * such as Supabase, S3, or webhook feeds without rewriting Summary UI).
 */
export interface BriefSource {
  readonly kind: 'local-folder' | 'browser-import' | 'cloud';
  listRuns: () => Promise<MorningBriefManifest>;
  readBrief: (fileName: string) => Promise<MorningBriefData>;
}

/**
 * Extracts and parses `<script type="application/json" id="brief-data">...</script>`
 * from a self-contained Morning Brief HTML file.
 */
export function parseBriefHtmlJson(html: string): MorningBriefData {
  const match = html.match(
    /<script[^>]*id=["']brief-data["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  if (!match || !match[1]) {
    throw new Error('Could not find the `brief-data` JSON block in this HTML file.');
  }
  const unescaped = match[1].trim().replace(/<\\\//g, '</');
  const parsed = JSON.parse(unescaped) as MorningBriefData;
  if (!parsed || !parsed.date || !Array.isArray(parsed.sections)) {
    throw new Error('Invalid Morning Brief JSON structure.');
  }
  return parsed;
}

export function createLocalFolderBriefSource(folderPath: string): BriefSource {
  return {
    kind: 'local-folder',
    async listRuns(): Promise<MorningBriefManifest> {
      const core = getTauriCore();
      if (!core) {
        throw new Error('Local folder reading is available in the macOS Clarity desktop app.');
      }
      const raw = await core.invoke<string>('list_morning_briefs', { folderPath });
      const parsed = JSON.parse(raw) as MorningBriefManifest;
      if (!parsed || !Array.isArray(parsed.runs)) {
        throw new Error('manifest.json is malformed.');
      }
      // Sort newest-first for UI convenience while keeping date order deterministic
      const sortedRuns = [...parsed.runs].sort((a, b) => b.date.localeCompare(a.date));
      return { ...parsed, runs: sortedRuns };
    },
    async readBrief(fileName: string): Promise<MorningBriefData> {
      const core = getTauriCore();
      if (!core) {
        throw new Error('Local folder reading is available in the macOS Clarity desktop app.');
      }
      const rawJson = await core.invoke<string>('read_morning_brief', { folderPath, fileName });
      const parsed = JSON.parse(rawJson) as MorningBriefData;
      if (!parsed || !Array.isArray(parsed.sections)) {
        throw new Error(`Invalid brief-data JSON inside ${fileName}.`);
      }
      return parsed;
    },
  };
}

export async function pickMorningBriefsFolderNative(): Promise<string | null> {
  const core = getTauriCore();
  if (!core) return null;
  return core.invoke<string | null>('pick_morning_briefs_folder');
}

export interface BriefFreshnessStatus {
  isViewingOlderRun: boolean;
  isTodayMissing: boolean;
  latestRun: MorningBriefRunSummary | null;
  unavailableSources: string[];
  warningTitle: string | null;
  warningDetail: string | null;
}

/** Returns YYYY-MM-DD and { weekdayIndex (0=Sun..6=Sat), hour, minute } in Asia/Kolkata (IST). */
export function getIstClockParts(now: Date = new Date()): {
  dateIso: string;
  weekdayIndex: number;
  minutesSinceMidnight: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const wd = get('weekday');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const wdMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    dateIso: `${year}-${month}-${day}`,
    weekdayIndex: wdMap[wd] ?? now.getDay(),
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function getUnavailableSources(bySource?: MorningBriefBySource): string[] {
  if (!bySource) return [];
  const labels: Array<[keyof MorningBriefBySource, string]> = [
    ['email', 'Email'],
    ['teams', 'Teams'],
    ['meetings', 'Granola Meetings'],
    ['whatsapp', 'WhatsApp'],
    ['calendar_prep', 'Calendar'],
  ];
  const missing: string[] = [];
  for (const [key, label] of labels) {
    if (key in bySource && bySource[key] === null) {
      missing.push(label);
    }
  }
  return missing;
}

/**
 * Evaluates whether the currently displayed brief is stale:
 * 1. User is viewing an older brief while a newer run exists in manifest.json.
 * 2. Today (IST) is a weekday past 12:15 PM IST and today's brief hasn't been generated yet.
 * 3. One or more sources returned `null` (unavailable) in this run.
 */
export function evaluateBriefFreshness(
  manifest: MorningBriefManifest | null,
  selectedDate: string | null,
  activeBySource?: MorningBriefBySource,
  now: Date = new Date(),
): BriefFreshnessStatus {
  const runs = manifest?.runs ?? [];
  const latestRun =
    runs.length > 0
      ? [...runs].sort((a, b) => b.date.localeCompare(a.date))[0]
      : null;

  const isViewingOlderRun = Boolean(
    latestRun && selectedDate && selectedDate < latestRun.date,
  );

  const ist = getIstClockParts(now);
  const isWeekday = ist.weekdayIndex >= 1 && ist.weekdayIndex <= 5;
  // Morning brief normally fires at ~11:47 IST; flag after 12:15 IST if today's file is missing
  const isPastScheduledWindow = ist.minutesSinceMidnight >= 12 * 60 + 15;
  const isTodayMissing = Boolean(
    latestRun && isWeekday && isPastScheduledWindow && latestRun.date < ist.dateIso,
  );

  const unavailableSources = getUnavailableSources(activeBySource);

  let warningTitle: string | null = null;
  let warningDetail: string | null = null;

  if (isViewingOlderRun && latestRun) {
    warningTitle = 'Not viewing the latest brief';
    warningDetail = `You're viewing ${selectedDate}, but a newer brief (${latestRun.date} · ${latestRun.weekday}) is available.`;
  } else if (isTodayMissing && latestRun) {
    warningTitle = "Today's brief hasn't arrived yet";
    warningDetail = `No file found for ${ist.dateIso} yet (expected ~11:47 AM IST). Showing the last run from ${latestRun.date}.`;
  }

  return {
    isViewingOlderRun,
    isTodayMissing,
    latestRun,
    unavailableSources,
    warningTitle,
    warningDetail,
  };
}

export function formatBriefDateLabel(dateIso: string, weekday?: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const dt = new Date(y, m - 1, d);
  const shortDate = dt.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  const shortWd = weekday ? weekday.slice(0, 3) : dt.toLocaleDateString('en-US', { weekday: 'short' });
  return `${shortWd}, ${shortDate}`;
}

export function formatGeneratedTime(iso: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function loadConvertedBriefMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CONVERTED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function markBriefItemConverted(itemKey: string, taskId: string): Record<string, string> {
  const next = { ...loadConvertedBriefMap(), [itemKey]: taskId };
  try {
    localStorage.setItem(CONVERTED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
