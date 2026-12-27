import { parseTimeConversion, type TimeConversionResult } from './timeConversion';

export type SmartNoteResult =
  | {
      kind: 'time';
      label: string;
      secondary?: string;
      badge?: string;
      copyText: string;
      time: TimeConversionResult;
    }
  | {
      kind: 'date-to-day';
      label: string;
      secondary: string;
      copyText: string;
    }
  | {
      kind: 'day-to-date';
      label: string;
      secondary: string;
      copyText: string;
    }
  | {
      kind: 'math';
      label: string;
      secondary?: string;
      copyText: string;
    }
  | {
      kind: 'calendar';
      year: number;
      monthIndex: number; // 0-11
      monthLabel: string;
      label: string;
      copyText: string;
    };

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const WEEKDAYS: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

function formatDateNice(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function parseMonthCalendar(line: string, ref: Date): SmartNoteResult | null {
  const lower = line.toLowerCase().trim().replace(/^calendar\s+(?:for\s+|of\s+)?/, '');
  if (lower === 'this month') {
    const year = ref.getFullYear();
    const monthIndex = ref.getMonth();
    const monthLabel = `${MONTH_NAMES[monthIndex]} ${year}`;
    return { kind: 'calendar', year, monthIndex, monthLabel, label: monthLabel, copyText: monthLabel };
  }
  if (lower === 'next month') {
    const d = new Date(ref.getFullYear(), ref.getMonth() + 1, 1);
    const monthLabel = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    return {
      kind: 'calendar',
      year: d.getFullYear(),
      monthIndex: d.getMonth(),
      monthLabel,
      label: monthLabel,
      copyText: monthLabel,
    };
  }
  if (lower === 'last month') {
    const d = new Date(ref.getFullYear(), ref.getMonth() - 1, 1);
    const monthLabel = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    return {
      kind: 'calendar',
      year: d.getFullYear(),
      monthIndex: d.getMonth(),
      monthLabel,
      label: monthLabel,
      copyText: monthLabel,
    };
  }

  const m = lower.match(/^([a-z]+)(?:\s+(\d{4}))?$/);
  if (!m) return null;
  const monthIndex = MONTHS[m[1]];
  if (monthIndex === undefined) return null;
  const year = m[2] ? Number(m[2]) : ref.getFullYear();
  if (year < 1900 || year > 2200) return null;
  const monthLabel = `${MONTH_NAMES[monthIndex]} ${year}`;
  return {
    kind: 'calendar',
    year,
    monthIndex,
    monthLabel,
    label: monthLabel,
    copyText: monthLabel,
  };
}

function parseDateToDay(line: string, ref: Date): SmartNoteResult | null {
  const cleaned = line
    .trim()
    .replace(/^(?:what\s+day\s+is\s+|day\s+of\s+)/i, '')
    .replace(/\?$/, '')
    .trim();

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  // YYYY-MM-DD
  const iso = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]) - 1;
    day = Number(iso[3]);
  }

  // DD Mon YYYY or DD Mon
  if (year === null) {
    const dmy = cleaned.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]+)(?:,?\s+(\d{4}))?$/);
    if (dmy && MONTHS[dmy[2].toLowerCase()] !== undefined) {
      day = Number(dmy[1]);
      month = MONTHS[dmy[2].toLowerCase()];
      year = dmy[3] ? Number(dmy[3]) : ref.getFullYear();
    }
  }

  // Mon DD, YYYY or Mon DD
  if (year === null) {
    const mdy = cleaned.match(/^([a-zA-Z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/);
    if (mdy && MONTHS[mdy[1].toLowerCase()] !== undefined) {
      month = MONTHS[mdy[1].toLowerCase()];
      day = Number(mdy[2]);
      year = mdy[3] ? Number(mdy[3]) : ref.getFullYear();
    }
  }

  if (year === null || month === null || day === null) return null;
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;

  const weekday = WEEKDAY_NAMES[d.getDay()];
  const formatted = formatDateNice(d);
  return {
    kind: 'date-to-day',
    label: weekday,
    secondary: formatted,
    copyText: `${weekday}, ${formatted}`,
  };
}

function parseDayToDate(line: string, ref: Date): SmartNoteResult | null {
  const lower = line
    .trim()
    .toLowerCase()
    .replace(/^(?:when\s+is\s+|date\s+of\s+)/, '')
    .replace(/\?$/, '')
    .trim();

  const base = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());

  if (lower === 'today') {
    const formatted = formatDateNice(base);
    return { kind: 'day-to-date', label: formatted, secondary: WEEKDAY_NAMES[base.getDay()], copyText: formatted };
  }
  if (lower === 'tomorrow') {
    const d = new Date(base);
    d.setDate(d.getDate() + 1);
    const formatted = formatDateNice(d);
    return { kind: 'day-to-date', label: formatted, secondary: WEEKDAY_NAMES[d.getDay()], copyText: formatted };
  }
  if (lower === 'yesterday') {
    const d = new Date(base);
    d.setDate(d.getDate() - 1);
    const formatted = formatDateNice(d);
    return { kind: 'day-to-date', label: formatted, secondary: WEEKDAY_NAMES[d.getDay()], copyText: formatted };
  }

  // "in N days/weeks/months" or "N days/weeks ago"
  const relIn = lower.match(/^in\s+(\d+)\s+(day|days|week|weeks|month|months)$/);
  if (relIn) {
    const n = Number(relIn[1]);
    const unit = relIn[2];
    const d = new Date(base);
    if (unit.startsWith('day')) d.setDate(d.getDate() + n);
    else if (unit.startsWith('week')) d.setDate(d.getDate() + n * 7);
    else d.setMonth(d.getMonth() + n);
    const formatted = formatDateNice(d);
    return { kind: 'day-to-date', label: formatted, secondary: WEEKDAY_NAMES[d.getDay()], copyText: formatted };
  }

  const relAgo = lower.match(/^(\d+)\s+(day|days|week|weeks|month|months)\s+ago$/);
  if (relAgo) {
    const n = Number(relAgo[1]);
    const unit = relAgo[2];
    const d = new Date(base);
    if (unit.startsWith('day')) d.setDate(d.getDate() - n);
    else if (unit.startsWith('week')) d.setDate(d.getDate() - n * 7);
    else d.setMonth(d.getMonth() - n);
    const formatted = formatDateNice(d);
    return { kind: 'day-to-date', label: formatted, secondary: WEEKDAY_NAMES[d.getDay()], copyText: formatted };
  }

  // "(next|this|last)? <weekday>"
  const wdMatch = lower.match(/^(?:(next|this|last)\s+)?([a-z]+)$/);
  if (wdMatch && WEEKDAYS[wdMatch[2]] !== undefined) {
    const modifier = wdMatch[1] ?? 'next';
    const targetDow = WEEKDAYS[wdMatch[2]];
    const currentDow = base.getDay();
    let delta = 0;

    if (modifier === 'last') {
      delta = targetDow - currentDow;
      if (delta >= 0) delta -= 7;
    } else if (modifier === 'this') {
      delta = targetDow - currentDow;
      if (delta < 0) delta += 7;
    } else {
      // "next <day>": strictly upcoming occurrence (if today is Thursday, next Thursday is +7)
      delta = targetDow - currentDow;
      if (delta <= 0) delta += 7;
    }

    const d = new Date(base);
    d.setDate(d.getDate() + delta);
    const formatted = formatDateNice(d);
    return {
      kind: 'day-to-date',
      label: formatted,
      secondary: WEEKDAY_NAMES[d.getDay()],
      copyText: `${WEEKDAY_NAMES[d.getDay()].slice(0, 3)}, ${formatted}`,
    };
  }

  return null;
}

// Safe recursive-descent math parser (zero eval)
function evaluateArithmeticExpr(expr: string): number | null {
  const tokens: string[] = [];
  let i = 0;
  const s = expr.replace(/,/g, '').replace(/\s+/g, '');

  while (i < s.length) {
    const ch = s[i];
    if ('+-*/^()%'.includes(ch)) {
      tokens.push(ch);
      i++;
    } else if ((ch >= '0' && ch <= '9') || ch === '.') {
      let num = '';
      while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
        num += s[i++];
      }
      if (Number.isNaN(Number(num))) return null;
      tokens.push(num);
    } else {
      return null;
    }
  }

  if (tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number | null {
    const first = parseTerm();
    if (first === null) return null;
    let left: number = first;
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      if (right === null) return null;
      // Support "200 + 18%" or "500 - 20%"
      if (peek() === '%') {
        consume();
        const delta: number = left * (right / 100);
        left = op === '+' ? left + delta : left - delta;
      } else {
        left = op === '+' ? left + right : left - right;
      }
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (right === null) return null;
      if (op === '/') {
        if (right === 0) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower(): number | null {
    let base = parseUnary();
    if (base === null) return null;
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number | null {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      const v = parseUnary();
      return v === null ? null : -v;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    const tok = peek();
    if (!tok) return null;
    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (val === null || peek() !== ')') return null;
      consume();
      return val;
    }
    consume();
    const num = Number(tok);
    if (Number.isNaN(num)) return null;
    return num;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
  return result;
}

function formatNumber(n: number): string {
  const rounded = Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : Number(n.toFixed(4));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

function parseMath(line: string): SmartNoteResult | null {
  const raw = line.trim().replace(/^=\s*/, '');
  if (!raw) return null;

  // Natural language percentage: "15% of 4800" or "what is 15% of 4800"
  const pctOf = raw.match(/^(?:what\s+is\s+)?([\d.,]+)\s*%\s+of\s+([\d.,]+)\??$/i);
  if (pctOf) {
    const a = Number(pctOf[1].replace(/,/g, ''));
    const b = Number(pctOf[2].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const val = (a / 100) * b;
      const formatted = formatNumber(val);
      return { kind: 'math', label: formatted, copyText: formatted };
    }
  }

  // Natural word operations: "add 45 and 18", "multiply 12 by 8", "divide 100 by 4", "subtract 30 from 120"
  const addMatch = raw.match(/^(?:add|sum(?:\s+of)?)\s+([\d.,\s,and+]+)$/i);
  if (addMatch) {
    const nums = addMatch[1]
      .split(/(?:\s+and\s+|\s*,\s*|\s*\+\s*)/i)
      .map((s) => Number(s.replace(/,/g, '').trim()))
      .filter((n) => Number.isFinite(n));
    if (nums.length >= 2) {
      const formatted = formatNumber(nums.reduce((a, b) => a + b, 0));
      return { kind: 'math', label: formatted, copyText: formatted };
    }
  }

  const mulMatch = raw.match(/^multiply\s+([\d.,]+)\s+(?:by|and|with|x|\*)\s+([\d.,]+)$/i);
  if (mulMatch) {
    const a = Number(mulMatch[1].replace(/,/g, ''));
    const b = Number(mulMatch[2].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const formatted = formatNumber(a * b);
      return { kind: 'math', label: formatted, copyText: formatted };
    }
  }

  const divMatch = raw.match(/^divide\s+([\d.,]+)\s+by\s+([\d.,]+)$/i);
  if (divMatch) {
    const a = Number(divMatch[1].replace(/,/g, ''));
    const b = Number(divMatch[2].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b) && b !== 0) {
      const formatted = formatNumber(a / b);
      return { kind: 'math', label: formatted, copyText: formatted };
    }
  }

  const subFromMatch = raw.match(/^subtract\s+([\d.,]+)\s+from\s+([\d.,]+)$/i);
  if (subFromMatch) {
    const a = Number(subFromMatch[1].replace(/,/g, ''));
    const b = Number(subFromMatch[2].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const formatted = formatNumber(b - a);
      return { kind: 'math', label: formatted, copyText: formatted };
    }
  }

  // Inline word operators: "12 plus 8", "50 minus 12", "9 times 7", "144 divided by 12"
  const normalized = raw
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\b(?:times|multiplied\s+by)\b/gi, '*')
    .replace(/\bdivided\s+by\b/gi, '/')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');

  // Must contain at least one math operator so plain numbers don't clutter with redundant pills
  if (!/[+\-*/^%]/.test(normalized)) return null;

  const val = evaluateArithmeticExpr(normalized);
  if (val === null) return null;
  const formatted = formatNumber(val);
  return { kind: 'math', label: formatted, copyText: formatted };
}

/**
 * Evaluates a single line in Clarity's Smart Notes pad.
 * Priority: Time conversion -> Date to Day -> Day to Date -> Math -> Month Calendar.
 */
export function evaluateSmartNoteLine(
  input: string,
  referenceDate: Date = new Date(),
): SmartNoteResult | null {
  const line = input.trim();
  if (!line) return null;

  const time = parseTimeConversion(line, referenceDate);
  if (time) {
    return {
      kind: 'time',
      label: time.formattedTime,
      secondary: time.targetZoneShort || time.targetZoneLabel,
      badge: time.dayShift === 1 ? '+1d' : time.dayShift === -1 ? '-1d' : undefined,
      copyText: time.summary,
      time,
    };
  }

  const dateToDay = parseDateToDay(line, referenceDate);
  if (dateToDay) return dateToDay;

  const dayToDate = parseDayToDate(line, referenceDate);
  if (dayToDate) return dayToDate;

  const math = parseMath(line);
  if (math) return math;

  const cal = parseMonthCalendar(line, referenceDate);
  if (cal) return cal;

  return null;
}

export interface LocalLlmStatus {
  available: boolean;
  provider: string;
  endpoint: string;
  activeModel: string;
  models: string[];
  message: string;
}

/**
 * Checks whether a local LLM server (LM Studio :1234 or Ollama :11434) is running on this laptop.
 */
export async function detectLocalLlm(preferredEndpoint: string): Promise<LocalLlmStatus> {
  const w =
    typeof window !== 'undefined'
      ? (window as unknown as {
          __TAURI__?: {
            core?: { invoke: <T>(cmd: string, args: Record<string, unknown>) => Promise<T> };
          };
        })
      : null;

  if (w?.__TAURI__?.core) {
    return w.__TAURI__.core.invoke<LocalLlmStatus>('detect_local_llm', {
      preferredEndpoint,
    });
  }

  // Browser / PWA probe for local LM Studio or Ollama (requires CORS enabled on server)
  const bases = [
    preferredEndpoint.replace(/\/v1\/chat\/completions\/?$/, ''),
    'http://127.0.0.1:1234',
    'http://127.0.0.1:11434',
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  for (const base of bases) {
    try {
      const res = await fetch(`${base}/v1/models`, { signal: AbortSignal.timeout(2000) });
      if (!res.ok) continue;
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const models = (data.data ?? [])
        .map((m) => m.id ?? '')
        .filter((id) => id && !id.toLowerCase().includes('embed'));
      const provider = base.includes(':11434') ? 'Ollama' : base.includes(':1234') ? 'LM Studio' : 'Local LLM';
      if (models.length === 0) {
        return {
          available: false,
          provider,
          endpoint: `${base}/v1/chat/completions`,
          activeModel: '',
          models: [],
          message: `${provider} server is running, but no chat model is loaded.`,
        };
      }
      return {
        available: true,
        provider,
        endpoint: `${base}/v1/chat/completions`,
        activeModel: models[0],
        models,
        message: `Connected to ${provider} (${models[0]})`,
      };
    } catch {
      // try next candidate
    }
  }

  return {
    available: false,
    provider: 'None',
    endpoint: preferredEndpoint,
    activeModel: '',
    models: [],
    message:
      'No local LLM detected on this device. Start LM Studio (port 1234) or Ollama (port 11434).',
  };
}

/**
 * Calls a local OpenAI-compatible LLM (LM Studio on :1234 or Ollama on :11434).
 * Uses native Tauri command when inside macOS Clarity.app to avoid WKWebView CORS issues.
 */
export async function askLocalLlm(
  prompt: string,
  endpoint: string,
  model: string,
): Promise<string> {
  const w = typeof window !== 'undefined'
    ? (window as unknown as {
        __TAURI__?: {
          core?: { invoke: <T>(cmd: string, args: Record<string, unknown>) => Promise<T> };
        };
      })
    : null;

  if (w?.__TAURI__?.core) {
    return w.__TAURI__.core.invoke<string>('ask_local_llm', {
      endpoint,
      model,
      prompt,
    });
  }

  const detected = await detectLocalLlm(endpoint);
  if (!detected.available) {
    throw new Error(detected.message);
  }

  const resolvedModel = model.trim() || detected.activeModel;
  const res = await fetch(detected.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(resolvedModel ? { model: resolvedModel } : {}),
      messages: [
        {
          role: 'system',
          content:
            'You are Clarity Smart Notes assistant. Reply with a concise, direct answer (1-2 short sentences max, no markdown fluff).',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.2,
      max_tokens: 140,
    }),
  });

  if (!res.ok) {
    throw new Error(`Local LLM returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error('Empty response from local LLM');
  return answer;
}
