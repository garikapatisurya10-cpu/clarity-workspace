import type { BackupPayload } from '@/types/models';
import { todayISO } from './utils';

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupAsJson(payload: BackupPayload) {
  const json = JSON.stringify(payload, null, 2);
  downloadTextFile(`clarity-backup-${todayISO()}.json`, json, 'application/json');
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksAsCsv(payload: BackupPayload) {
  const stageMap = new Map(payload.stages.map((s) => [s.id, s.name]));
  const milestoneMap = new Map(payload.milestones.map((m) => [m.id, m.title]));

  const headers = ['Title', 'Description', 'Stage', 'Due Date', 'Subtasks', 'Milestone', 'Created At'];
  const rows = payload.tasks.map((t) => [
    t.title,
    t.description,
    stageMap.get(t.stageId) ?? t.stageId,
    t.dueDate ?? '',
    t.subtasks.map((s) => `${s.completed ? '[x]' : '[ ]'} ${s.title}`).join(' | '),
    t.milestoneId ? milestoneMap.get(t.milestoneId) ?? '' : '',
    t.createdAt,
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  downloadTextFile(`clarity-tasks-${todayISO()}.csv`, csv, 'text/csv;charset=utf-8;');
}
