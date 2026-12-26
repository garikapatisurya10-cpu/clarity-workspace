export interface TimeZoneEntry {
  iana: string;
  label: string;
}

const ZONE_MAP: Record<string, TimeZoneEntry> = {
  // Common abbreviations
  utc: { iana: 'UTC', label: 'UTC' },
  gmt: { iana: 'Etc/GMT', label: 'GMT' },
  ist: { iana: 'Asia/Kolkata', label: 'IST (India)' },
  est: { iana: 'America/New_York', label: 'EST/EDT (New York)' },
  edt: { iana: 'America/New_York', label: 'EDT (New York)' },
  et: { iana: 'America/New_York', label: 'ET (New York)' },
  cst: { iana: 'America/Chicago', label: 'CST/CDT (Chicago)' },
  cdt: { iana: 'America/Chicago', label: 'CDT (Chicago)' },
  ct: { iana: 'America/Chicago', label: 'CT (Chicago)' },
  mst: { iana: 'America/Denver', label: 'MST/MDT (Denver)' },
  mdt: { iana: 'America/Denver', label: 'MDT (Denver)' },
  mt: { iana: 'America/Denver', label: 'MT (Denver)' },
  pst: { iana: 'America/Los_Angeles', label: 'PST/PDT (Los Angeles)' },
  pdt: { iana: 'America/Los_Angeles', label: 'PDT (Los Angeles)' },
  pt: { iana: 'America/Los_Angeles', label: 'PT (Los Angeles)' },
  bst: { iana: 'Europe/London', label: 'London' },
  cet: { iana: 'Europe/Paris', label: 'CET (Paris)' },
  cest: { iana: 'Europe/Paris', label: 'CEST (Paris)' },
  eet: { iana: 'Europe/Athens', label: 'EET (Athens)' },
  gst: { iana: 'Asia/Dubai', label: 'GST (Dubai)' },
  sgt: { iana: 'Asia/Singapore', label: 'SGT (Singapore)' },
  hkt: { iana: 'Asia/Hong_Kong', label: 'HKT (Hong Kong)' },
  jst: { iana: 'Asia/Tokyo', label: 'JST (Tokyo)' },
  kst: { iana: 'Asia/Seoul', label: 'KST (Seoul)' },
  aest: { iana: 'Australia/Sydney', label: 'Sydney' },
  aedt: { iana: 'Australia/Sydney', label: 'Sydney' },
  nzst: { iana: 'Pacific/Auckland', label: 'Auckland' },
  nzdt: { iana: 'Pacific/Auckland', label: 'Auckland' },

  // Major cities & countries (normalized lowercase without spaces/punctuation)
  newyork: { iana: 'America/New_York', label: 'New York' },
  nyc: { iana: 'America/New_York', label: 'New York' },
  boston: { iana: 'America/New_York', label: 'Boston' },
  miami: { iana: 'America/New_York', label: 'Miami' },
  atlanta: { iana: 'America/New_York', label: 'Atlanta' },
  washington: { iana: 'America/New_York', label: 'Washington, DC' },
  toronto: { iana: 'America/Toronto', label: 'Toronto' },
  montreal: { iana: 'America/Toronto', label: 'Montreal' },
  chicago: { iana: 'America/Chicago', label: 'Chicago' },
  dallas: { iana: 'America/Chicago', label: 'Dallas' },
  houston: { iana: 'America/Chicago', label: 'Houston' },
  austin: { iana: 'America/Chicago', label: 'Austin' },
  mexicocity: { iana: 'America/Mexico_City', label: 'Mexico City' },
  denver: { iana: 'America/Denver', label: 'Denver' },
  phoenix: { iana: 'America/Phoenix', label: 'Phoenix' },
  losangeles: { iana: 'America/Los_Angeles', label: 'Los Angeles' },
  la: { iana: 'America/Los_Angeles', label: 'Los Angeles' },
  sanfrancisco: { iana: 'America/Los_Angeles', label: 'San Francisco' },
  sf: { iana: 'America/Los_Angeles', label: 'San Francisco' },
  seattle: { iana: 'America/Los_Angeles', label: 'Seattle' },
  vancouver: { iana: 'America/Vancouver', label: 'Vancouver' },
  saopaulo: { iana: 'America/Sao_Paulo', label: 'São Paulo' },
  london: { iana: 'Europe/London', label: 'London' },
  uk: { iana: 'Europe/London', label: 'London' },
  dublin: { iana: 'Europe/Dublin', label: 'Dublin' },
  lisbon: { iana: 'Europe/Lisbon', label: 'Lisbon' },
  paris: { iana: 'Europe/Paris', label: 'Paris' },
  berlin: { iana: 'Europe/Berlin', label: 'Berlin' },
  amsterdam: { iana: 'Europe/Amsterdam', label: 'Amsterdam' },
  madrid: { iana: 'Europe/Madrid', label: 'Madrid' },
  rome: { iana: 'Europe/Rome', label: 'Rome' },
  zurich: { iana: 'Europe/Zurich', label: 'Zurich' },
  stockholm: { iana: 'Europe/Stockholm', label: 'Stockholm' },
  warsaw: { iana: 'Europe/Warsaw', label: 'Warsaw' },
  istanbul: { iana: 'Europe/Istanbul', label: 'Istanbul' },
  dubai: { iana: 'Asia/Dubai', label: 'Dubai' },
  abudhabi: { iana: 'Asia/Dubai', label: 'Abu Dhabi' },
  riyadh: { iana: 'Asia/Riyadh', label: 'Riyadh' },
  india: { iana: 'Asia/Kolkata', label: 'India (IST)' },
  mumbai: { iana: 'Asia/Kolkata', label: 'Mumbai' },
  delhi: { iana: 'Asia/Kolkata', label: 'Delhi' },
  newdelhi: { iana: 'Asia/Kolkata', label: 'New Delhi' },
  bangalore: { iana: 'Asia/Kolkata', label: 'Bangalore' },
  bengaluru: { iana: 'Asia/Kolkata', label: 'Bengaluru' },
  hyderabad: { iana: 'Asia/Kolkata', label: 'Hyderabad' },
  chennai: { iana: 'Asia/Kolkata', label: 'Chennai' },
  pune: { iana: 'Asia/Kolkata', label: 'Pune' },
  kolkata: { iana: 'Asia/Kolkata', label: 'Kolkata' },
  singapore: { iana: 'Asia/Singapore', label: 'Singapore' },
  bangkok: { iana: 'Asia/Bangkok', label: 'Bangkok' },
  hongkong: { iana: 'Asia/Hong_Kong', label: 'Hong Kong' },
  shanghai: { iana: 'Asia/Shanghai', label: 'Shanghai' },
  beijing: { iana: 'Asia/Shanghai', label: 'Beijing' },
  china: { iana: 'Asia/Shanghai', label: 'China' },
  taipei: { iana: 'Asia/Taipei', label: 'Taipei' },
  tokyo: { iana: 'Asia/Tokyo', label: 'Tokyo' },
  japan: { iana: 'Asia/Tokyo', label: 'Tokyo' },
  seoul: { iana: 'Asia/Seoul', label: 'Seoul' },
  sydney: { iana: 'Australia/Sydney', label: 'Sydney' },
  melbourne: { iana: 'Australia/Melbourne', label: 'Melbourne' },
  auckland: { iana: 'Pacific/Auckland', label: 'Auckland' },
};

function normalizeZoneKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function resolveTimeZone(raw: string): TimeZoneEntry | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const key = normalizeZoneKey(cleaned);
  if (ZONE_MAP[key]) return ZONE_MAP[key];

  // Try direct IANA identifier (e.g., "America/New_York" or "Asia/Kolkata")
  if (cleaned.includes('/')) {
    try {
      Intl.DateTimeFormat('en-US', { timeZone: cleaned });
      const city = cleaned.split('/').pop()?.replace(/_/g, ' ') || cleaned;
      return { iana: cleaned, label: city };
    } catch {
      return null;
    }
  }

  return null;
}

function getZoneParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const hour = get('hour') === 24 ? 0 : get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour,
    minute: get('minute'),
    second: get('second'),
  };
}

/**
 * Computes the UTC Date corresponding to a wall-clock time (year, month, day, hour, minute)
 * in the specified IANA timezone. Accurate across DST transitions.
 */
function zonedWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const targetAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = new Date(targetAsUtcMs);

  // Two iterations converge even across DST boundary shifts
  for (let i = 0; i < 2; i++) {
    const actual = getZoneParts(guess, timeZone);
    const actualAsUtcMs = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    const diffMs = targetAsUtcMs - actualAsUtcMs;
    if (diffMs === 0) break;
    guess = new Date(guess.getTime() + diffMs);
  }

  return guess;
}

function getShortZoneName(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  } catch {
    return '';
  }
}

export interface TimeConversionResult {
  formattedTime: string;     // e.g. "10:00 AM"
  formattedTime24: string;   // e.g. "10:00"
  targetZoneLabel: string;   // e.g. "New York"
  targetZoneShort: string;   // e.g. "EDT"
  sourceZoneLabel: string;
  dayShift: -1 | 0 | 1;
  dayShiftLabel: string;     // "", "Tomorrow", "Yesterday"
  summary: string;           // e.g. "10:00 AM EDT"
}

function parseTimeToken(token: string): { hour: number; minute: number } | null {
  const lower = token.trim().toLowerCase();
  if (lower === 'noon') return { hour: 12, minute: 0 };
  if (lower === 'midnight') return { hour: 0, minute: 0 };

  const match = lower.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];

  if (minute < 0 || minute > 59) return null;

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === 'pm' && hour !== 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
  } else {
    if (hour < 0 || hour > 23) return null;
  }

  return { hour, minute };
}

/**
 * Parses natural-language time conversion expressions like:
 * - "9AM CST to EST"
 * - "9AM IST to NewYork"
 * - "3:30 pm London to Tokyo"
 * - "14:00 UTC in Bangalore"
 * - "now in New York"
 */
export function parseTimeConversion(
  input: string,
  referenceDate: Date = new Date(),
): TimeConversionResult | null {
  const line = input.trim();
  if (!line) return null;

  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  // Pattern 1: "now in <target>" or "now to <target>"
  const nowMatch = line.match(/^now\s+(?:in|to|at)\s+(.+)$/i);
  if (nowMatch) {
    const target = resolveTimeZone(nowMatch[1]);
    if (!target) return null;
    return formatConversionResult(referenceDate, { iana: localZone, label: 'Local' }, target);
  }

  // Pattern 2: "<time> <sourceZone?> (to|in|->) <targetZone>"
  const convMatch = line.match(
    /^((?:noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm)?))\s*([a-zA-Z/_ .-]*?)\s+(?:to|in|->|=>)\s+(.+)$/i,
  );
  if (!convMatch) return null;

  const timeParsed = parseTimeToken(convMatch[1]);
  if (!timeParsed) return null;

  const sourceRaw = convMatch[2].trim();
  const targetRaw = convMatch[3].trim();

  const target = resolveTimeZone(targetRaw);
  if (!target) return null;

  const source: TimeZoneEntry = sourceRaw
    ? resolveTimeZone(sourceRaw) ?? { iana: '', label: '' }
    : { iana: localZone, label: 'Local' };

  if (!source.iana) return null;

  // Use today's date in the source timezone
  const refSourceParts = getZoneParts(referenceDate, source.iana);
  const utcDate = zonedWallClockToUtc(
    refSourceParts.year,
    refSourceParts.month,
    refSourceParts.day,
    timeParsed.hour,
    timeParsed.minute,
    source.iana,
  );

  return formatConversionResult(utcDate, source, target);
}

function formatConversionResult(
  utcDate: Date,
  source: TimeZoneEntry,
  target: TimeZoneEntry,
): TimeConversionResult {
  const srcParts = getZoneParts(utcDate, source.iana);
  const tgtParts = getZoneParts(utcDate, target.iana);

  const srcDayMs = Date.UTC(srcParts.year, srcParts.month - 1, srcParts.day);
  const tgtDayMs = Date.UTC(tgtParts.year, tgtParts.month - 1, tgtParts.day);
  const rawShift = Math.round((tgtDayMs - srcDayMs) / 86_400_000);
  const dayShift: -1 | 0 | 1 = rawShift > 0 ? 1 : rawShift < 0 ? -1 : 0;
  const dayShiftLabel = dayShift === 1 ? 'Tomorrow' : dayShift === -1 ? 'Yesterday' : '';

  const formattedTime = new Intl.DateTimeFormat('en-US', {
    timeZone: target.iana,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(utcDate);

  const formattedTime24 = new Intl.DateTimeFormat('en-GB', {
    timeZone: target.iana,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(utcDate);

  const targetZoneShort = getShortZoneName(utcDate, target.iana);

  return {
    formattedTime,
    formattedTime24,
    targetZoneLabel: target.label,
    targetZoneShort,
    sourceZoneLabel: source.label,
    dayShift,
    dayShiftLabel,
    summary: `${formattedTime}${targetZoneShort ? ` ${targetZoneShort}` : ''}${dayShiftLabel ? ` (${dayShiftLabel})` : ''}`,
  };
}
