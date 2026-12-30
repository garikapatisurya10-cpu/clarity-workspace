import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function diffDays(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  const date = parseISODate(iso);
  const currentYear = new Date().getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== currentYear ? { year: 'numeric' } : {}),
  });
}

export function formatRelativeCountdown(targetISO: string, referenceISO: string = todayISO()): {
  label: string;
  days: number;
} {
  const days = diffDays(referenceISO, targetISO);
  if (days === 0) return { label: 'Today', days };
  if (days === 1) return { label: 'Tomorrow', days };
  if (days === -1) return { label: 'Yesterday', days };
  if (days > 1) return { label: `In ${days}d`, days };
  return { label: `${Math.abs(days)}d ago`, days };
}

/**
 * Focuses an input and places the caret cleanly at the end of any existing text
 * (or at index 0 if empty), without highlighting/selecting all text.
 */
export function focusInputAtEnd(el: HTMLInputElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  const len = el.value.length;
  try {
    el.setSelectionRange(len, len);
  } catch {
    // ignore for non-selectable input types
  }
}
