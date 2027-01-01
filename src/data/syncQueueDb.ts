import Dexie, { type EntityTable } from 'dexie';
import type { BackupPayload } from '@/types/models';

export type SyncSpace = 'personal' | 'work';

export type SyncTableName =
  | 'kanban_stages'
  | 'tasks'
  | 'habits'
  | 'habit_logs'
  | 'milestones'
  | 'calendar_events'
  | 'scratch_notes';

export interface OutboxMutation {
  /** Composite key `${space}:${table}:${recordId}` so repeated offline edits collapse cleanly */
  key: string;
  space: SyncSpace;
  table: SyncTableName;
  recordId: string;
  op: 'upsert' | 'delete';
  payload?: Record<string, unknown>;
  updatedAt: string;
}

export interface SafetySnapshot {
  id: string;
  createdAt: string;
  reason: string;
  personal: BackupPayload;
  work: BackupPayload;
}

export interface SyncMetaEntry {
  key: string;
  value: string;
}

class ClaritySyncMetaDatabase extends Dexie {
  outbox!: EntityTable<OutboxMutation, 'key'>;
  safetySnapshots!: EntityTable<SafetySnapshot, 'id'>;
  meta!: EntityTable<SyncMetaEntry, 'key'>;

  constructor() {
    super('ClaritySyncMetaDB');
    this.version(1).stores({
      outbox: 'key, space, table, updatedAt',
      safetySnapshots: 'id, createdAt',
      meta: 'key',
    });
  }
}

export const syncMetaDb = new ClaritySyncMetaDatabase();

export async function enqueueMutation(mutation: Omit<OutboxMutation, 'key'>): Promise<void> {
  const key = `${mutation.space}:${mutation.table}:${mutation.recordId}`;
  await syncMetaDb.outbox.put({ ...mutation, key });
}

export async function listPendingMutations(): Promise<OutboxMutation[]> {
  return syncMetaDb.outbox.orderBy('updatedAt').toArray();
}

export async function countPendingMutations(): Promise<number> {
  return syncMetaDb.outbox.count();
}

export async function removePendingMutations(keys: string[]): Promise<void> {
  if (!keys.length) return;
  await syncMetaDb.outbox.bulkDelete(keys);
}

export async function saveSafetySnapshot(
  personal: BackupPayload,
  work: BackupPayload,
  reason: string,
): Promise<SafetySnapshot> {
  const snap: SafetySnapshot = {
    id: `snap_${Date.now()}`,
    createdAt: new Date().toISOString(),
    reason,
    personal,
    work,
  };
  await syncMetaDb.safetySnapshots.put(snap);

  // Keep at most the 3 most recent safety snapshots so IndexedDB stays tiny
  const all = await syncMetaDb.safetySnapshots.orderBy('createdAt').reverse().toArray();
  if (all.length > 3) {
    await syncMetaDb.safetySnapshots.bulkDelete(all.slice(3).map((s) => s.id));
  }
  return snap;
}

export async function getLatestSafetySnapshot(): Promise<SafetySnapshot | null> {
  const all = await syncMetaDb.safetySnapshots.orderBy('createdAt').reverse().limit(1).toArray();
  return all[0] ?? null;
}

export async function getSyncMeta(key: string): Promise<string | null> {
  const row = await syncMetaDb.meta.get(key);
  return row?.value ?? null;
}

export async function setSyncMeta(key: string, value: string): Promise<void> {
  await syncMetaDb.meta.put({ key, value });
}
