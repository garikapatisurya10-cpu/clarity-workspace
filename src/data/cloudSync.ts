import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BackupPayload,
  CalendarEvent,
  Habit,
  HabitLog,
  KanbanStage,
  Milestone,
  ScratchNote,
  Task,
} from '@/types/models';
import {
  DEFAULT_STAGES,
  personalRepository,
  workRepository,
  type IndexedDBRepository,
} from './indexedDbRepository';
import {
  getLatestSafetySnapshot,
  getSyncMeta,
  listPendingMutations,
  removePendingMutations,
  saveSafetySnapshot,
  setSyncMeta,
  type OutboxMutation,
  type SyncSpace,
  type SyncTableName,
} from './syncQueueDb';
import { sanitizeNoteHtml } from '@/lib/sanitizeHtml';

export interface CloudMergeResult<T extends { id: string }> {
  merged: T[];
  toUpload: T[];
  changedLocally: boolean;
}

/**
 * Pure, deterministic, non-destructive merge between local records and cloud rows.
 * - Never drops local-only records unless cloud has an explicit `deletedAt` newer than local.
 * - When a record exists on both sides, the newer `updatedAt` wins.
 */
export function mergeEntityRecords<T extends { id: string }>(
  localItems: T[],
  cloudRows: Array<{ item: T; updatedAt: string; deletedAt: string | null }>,
  getLocalUpdatedAt: (item: T) => string,
): CloudMergeResult<T> {
  const localMap = new Map<string, T>();
  for (const item of localItems) localMap.set(item.id, item);

  const cloudMap = new Map<string, { item: T; updatedAt: string; deletedAt: string | null }>();
  for (const row of cloudRows) cloudMap.set(row.item.id, row);

  const merged: T[] = [];
  const toUpload: T[] = [];
  let changedLocally = false;

  const allIds = new Set<string>([...localMap.keys(), ...cloudMap.keys()]);

  for (const id of allIds) {
    const local = localMap.get(id);
    const cloud = cloudMap.get(id);

    if (local && !cloud) {
      // Local-only item: preserve it and upload to cloud!
      merged.push(local);
      toUpload.push(local);
      continue;
    }

    if (!local && cloud) {
      if (!cloud.deletedAt) {
        merged.push(cloud.item);
        changedLocally = true;
      }
      continue;
    }

    if (local && cloud) {
      const localTs = Date.parse(getLocalUpdatedAt(local)) || 0;
      const cloudDeletedTs = cloud.deletedAt ? Date.parse(cloud.deletedAt) || 0 : 0;
      const cloudUpdatedTs = Date.parse(cloud.updatedAt) || 0;

      if (cloud.deletedAt && cloudDeletedTs >= localTs) {
        // Cloud tombstone is newer or equal -> delete locally
        changedLocally = true;
        continue;
      }

      if (cloudUpdatedTs > localTs && !cloud.deletedAt) {
        merged.push(cloud.item);
        changedLocally = true;
      } else {
        merged.push(local);
        if (localTs > cloudUpdatedTs || cloud.deletedAt) {
          toUpload.push(local);
        }
      }
    }
  }

  return { merged, toUpload, changedLocally };
}

// ---------- Row mappers (camelCase <-> snake_case) ----------

export function stageToRow(stage: KanbanStage, userId: string, space: SyncSpace, now: string) {
  return {
    id: stage.id,
    user_id: userId,
    space,
    name: stage.name,
    color: stage.color,
    sort_order: stage.order,
    is_completed: stage.isCompleted,
    sub_buckets: stage.subBuckets ?? [],
    updated_at: now,
    deleted_at: null,
  };
}

function rowToStage(row: Record<string, unknown>): {
  item: KanbanStage;
  updatedAt: string;
  deletedAt: string | null;
} {
  return {
    item: {
      id: String(row.id),
      name: String(row.name ?? ''),
      color: String(row.color ?? 'navy'),
      order: Number(row.sort_order ?? 0),
      isCompleted: Boolean(row.is_completed),
      subBuckets: Array.isArray(row.sub_buckets) && row.sub_buckets.length > 0
        ? (row.sub_buckets as KanbanStage['subBuckets'])
        : undefined,
    },
    updatedAt: String(row.updated_at ?? new Date(0).toISOString()),
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export function taskToRow(task: Task, userId: string, space: SyncSpace) {
  return {
    id: task.id,
    user_id: userId,
    space,
    title: task.title,
    description: task.description ?? '',
    subtasks: task.subtasks ?? [],
    due_date: task.dueDate ?? null,
    stage_id: task.stageId ?? '',
    sub_bucket_id: task.subBucketId ?? null,
    sort_order: task.order ?? 0,
    milestone_id: task.milestoneId ?? null,
    event_id: task.eventId ?? null,
    completed_at: task.completedAt ?? null,
    created_at: task.createdAt || new Date().toISOString(),
    updated_at: task.updatedAt || new Date().toISOString(),
    deleted_at: null,
  };
}

function rowToTask(row: Record<string, unknown>): {
  item: Task;
  updatedAt: string;
  deletedAt: string | null;
} {
  const updatedAt = String(row.updated_at ?? new Date(0).toISOString());
  return {
    item: {
      id: String(row.id),
      title: String(row.title ?? ''),
      description: String(row.description ?? ''),
      subtasks: Array.isArray(row.subtasks) ? (row.subtasks as Task['subtasks']) : [],
      dueDate: (row.due_date as string | null) ?? null,
      stageId: String(row.stage_id ?? ''),
      subBucketId: (row.sub_bucket_id as string | null) ?? null,
      order: Number(row.sort_order ?? 0),
      milestoneId: (row.milestone_id as string | null) ?? null,
      eventId: (row.event_id as string | null) ?? null,
      completedAt: (row.completed_at as string | null) ?? null,
      createdAt: String(row.created_at ?? updatedAt),
      updatedAt,
    },
    updatedAt,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export function habitToRow(habit: Habit, userId: string, space: SyncSpace, now: string) {
  return {
    id: habit.id,
    user_id: userId,
    space,
    title: habit.title,
    description: habit.description ?? '',
    polarity: habit.polarity,
    target_count: habit.targetCount,
    frequency_unit: habit.frequencyUnit,
    milestone_id: habit.milestoneId ?? null,
    event_id: habit.eventId ?? null,
    cover_id: habit.coverId ?? null,
    created_at: habit.createdAt || now,
    updated_at: now,
    deleted_at: null,
  };
}

function rowToHabit(row: Record<string, unknown>): {
  item: Habit;
  updatedAt: string;
  deletedAt: string | null;
} {
  const updatedAt = String(row.updated_at ?? new Date(0).toISOString());
  return {
    item: {
      id: String(row.id),
      title: String(row.title ?? ''),
      description: String(row.description ?? ''),
      polarity: row.polarity === 'bad' ? 'bad' : 'good',
      targetCount: Number(row.target_count ?? 1),
      frequencyUnit:
        row.frequency_unit === 'weekly' || row.frequency_unit === 'monthly'
          ? row.frequency_unit
          : 'daily',
      milestoneId: (row.milestone_id as string | null) ?? null,
      eventId: (row.event_id as string | null) ?? null,
      coverId: (row.cover_id as string | undefined) ?? undefined,
      createdAt: String(row.created_at ?? updatedAt),
    },
    updatedAt,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export function habitLogToRow(log: HabitLog, userId: string, space: SyncSpace, now: string) {
  return {
    id: log.id,
    user_id: userId,
    space,
    habit_id: log.habitId,
    log_date: log.date,
    count: log.count,
    updated_at: now,
    deleted_at: null,
  };
}

function rowToHabitLog(row: Record<string, unknown>): {
  item: HabitLog;
  updatedAt: string;
  deletedAt: string | null;
} {
  return {
    item: {
      id: String(row.id),
      habitId: String(row.habit_id ?? ''),
      date: String(row.log_date ?? ''),
      count: Number(row.count ?? 0),
    },
    updatedAt: String(row.updated_at ?? new Date(0).toISOString()),
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export function milestoneToRow(m: Milestone, userId: string, space: SyncSpace, now: string) {
  return {
    id: m.id,
    user_id: userId,
    space,
    title: m.title,
    description: m.description ?? '',
    target_date: m.targetDate,
    completed: Boolean(m.completed),
    event_id: m.eventId ?? null,
    cover_id: m.coverId ?? null,
    journal_html: m.journalHtml ? sanitizeNoteHtml(m.journalHtml) : '',
    journal_updated_at: m.journalUpdatedAt ?? null,
    created_at: m.createdAt || now,
    updated_at: m.journalUpdatedAt || now,
    deleted_at: null,
  };
}

function rowToMilestone(row: Record<string, unknown>): {
  item: Milestone;
  updatedAt: string;
  deletedAt: string | null;
} {
  const updatedAt = String(row.updated_at ?? new Date(0).toISOString());
  return {
    item: {
      id: String(row.id),
      title: String(row.title ?? ''),
      description: String(row.description ?? ''),
      targetDate: String(row.target_date ?? ''),
      completed: Boolean(row.completed),
      eventId: (row.event_id as string | null) ?? null,
      coverId: (row.cover_id as string | undefined) ?? undefined,
      journalHtml: row.journal_html ? sanitizeNoteHtml(String(row.journal_html)) : undefined,
      journalUpdatedAt: (row.journal_updated_at as string | null) ?? null,
      createdAt: String(row.created_at ?? updatedAt),
    },
    updatedAt,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export function eventToRow(ev: CalendarEvent, userId: string, space: SyncSpace, now: string) {
  return {
    id: ev.id,
    user_id: userId,
    space,
    title: ev.title,
    event_date: ev.date,
    recurrence: ev.recurrence ?? 'none',
    notes: ev.notes ?? '',
    cover_id: ev.coverId ?? null,
    completed: Boolean(ev.completed),
    completed_at: ev.completedAt ?? null,
    journal_html: ev.journalHtml ? sanitizeNoteHtml(ev.journalHtml) : '',
    journal_updated_at: ev.journalUpdatedAt ?? null,
    created_at: ev.createdAt || now,
    updated_at: ev.journalUpdatedAt || ev.completedAt || now,
    deleted_at: null,
  };
}

function rowToEvent(row: Record<string, unknown>): {
  item: CalendarEvent;
  updatedAt: string;
  deletedAt: string | null;
} {
  const updatedAt = String(row.updated_at ?? new Date(0).toISOString());
  return {
    item: {
      id: String(row.id),
      title: String(row.title ?? ''),
      date: String(row.event_date ?? ''),
      recurrence:
        row.recurrence === 'monthly' || row.recurrence === 'yearly' ? row.recurrence : 'none',
      notes: String(row.notes ?? ''),
      coverId: (row.cover_id as string | undefined) ?? undefined,
      completed: Boolean(row.completed),
      completedAt: (row.completed_at as string | null) ?? null,
      journalHtml: row.journal_html ? sanitizeNoteHtml(String(row.journal_html)) : undefined,
      journalUpdatedAt: (row.journal_updated_at as string | null) ?? null,
      createdAt: String(row.created_at ?? updatedAt),
    },
    updatedAt,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export function scratchNoteToRow(note: ScratchNote, userId: string, space: SyncSpace) {
  return {
    id: note.id,
    user_id: userId,
    space,
    title: note.title ?? '',
    content: sanitizeNoteHtml(note.content ?? ''),
    pinned: Boolean(note.pinned),
    created_at: note.createdAt || new Date().toISOString(),
    updated_at: note.updatedAt || new Date().toISOString(),
    deleted_at: null,
  };
}

function rowToScratchNote(row: Record<string, unknown>): {
  item: ScratchNote;
  updatedAt: string;
  deletedAt: string | null;
} {
  const updatedAt = String(row.updated_at ?? new Date(0).toISOString());
  return {
    item: {
      id: String(row.id),
      title: String(row.title ?? ''),
      content: sanitizeNoteHtml(String(row.content ?? '')),
      pinned: Boolean(row.pinned),
      createdAt: String(row.created_at ?? updatedAt),
      updatedAt,
    },
    updatedAt,
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

// ---------- Outbox Flusher ----------

function buildRowFromMutation(m: OutboxMutation, userId: string): Record<string, unknown> {
  if (m.op === 'delete') {
    return {
      id: m.recordId,
      user_id: userId,
      space: m.space,
      deleted_at: m.updatedAt,
      updated_at: m.updatedAt,
    };
  }
  const p = m.payload ?? {};
  switch (m.table) {
    case 'kanban_stages':
      return stageToRow(p as unknown as KanbanStage, userId, m.space, m.updatedAt);
    case 'tasks':
      return taskToRow(p as unknown as Task, userId, m.space);
    case 'habits':
      return habitToRow(p as unknown as Habit, userId, m.space, m.updatedAt);
    case 'habit_logs':
      return habitLogToRow(p as unknown as HabitLog, userId, m.space, m.updatedAt);
    case 'milestones':
      return milestoneToRow(p as unknown as Milestone, userId, m.space, m.updatedAt);
    case 'calendar_events':
      return eventToRow(p as unknown as CalendarEvent, userId, m.space, m.updatedAt);
    case 'scratch_notes':
      return scratchNoteToRow(p as unknown as ScratchNote, userId, m.space);
  }
}

export async function flushPendingOutbox(
  client: SupabaseClient,
  userId: string,
): Promise<{ flushed: number; failed: number }> {
  const pending = await listPendingMutations();
  if (pending.length === 0) return { flushed: 0, failed: 0 };

  const succeededKeys: string[] = [];
  let failed = 0;

  // Group upserts by table for fast batch network calls
  const upsertsByTable = new Map<SyncTableName, OutboxMutation[]>();
  const deletes: OutboxMutation[] = [];

  for (const m of pending) {
    if (m.op === 'delete') {
      deletes.push(m);
    } else {
      const list = upsertsByTable.get(m.table) ?? [];
      list.push(m);
      upsertsByTable.set(m.table, list);
    }
  }

  for (const [table, mutations] of upsertsByTable.entries()) {
    const rows = mutations.map((m) => buildRowFromMutation(m, userId));
    const { error } = await client
      .from(table)
      .upsert(rows, { onConflict: 'user_id,space,id' });
    if (error) {
      failed += mutations.length;
    } else {
      succeededKeys.push(...mutations.map((m) => m.key));
    }
  }

  for (const m of deletes) {
    // Soft delete (tombstone) if row exists, so other devices learn about the delete
    const { error } = await client
      .from(m.table)
      .update({ deleted_at: m.updatedAt, updated_at: m.updatedAt })
      .eq('user_id', userId)
      .eq('space', m.space)
      .eq('id', m.recordId);
    if (error) {
      failed += 1;
    } else {
      succeededKeys.push(m.key);
    }
  }

  await removePendingMutations(succeededKeys);
  return { flushed: succeededKeys.length, failed };
}

// ---------- Safe Zero-Data-Loss Full Sync ----------

function hasSubstantialLocalData(payload: BackupPayload): boolean {
  return (
    payload.tasks.length > 0 ||
    payload.habits.length > 0 ||
    payload.habitLogs.length > 0 ||
    payload.milestones.length > 0 ||
    payload.events.length > 0 ||
    payload.scratchNotes.length > 0
  );
}

async function upsertInChunks(
  client: SupabaseClient,
  table: SyncTableName,
  rows: Record<string, unknown>[],
): Promise<void> {
  if (rows.length === 0) return;
  const CHUNK_SIZE = 100;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error } = await client.from(table).upsert(chunk, { onConflict: 'user_id,space,id' });
    if (error) {
      throw new Error(`Cloud upload failed on ${table}: ${error.message}`);
    }
  }
}

async function syncSingleSpace(
  client: SupabaseClient,
  userId: string,
  space: SyncSpace,
  repo: IndexedDBRepository,
): Promise<{ uploaded: number; downloaded: number; changedLocally: boolean }> {
  await repo.initialize();
  const local = await repo.exportAll();
  const now = new Date().toISOString();

  // Pull all tables for this space in parallel
  const [
    stagesRes,
    tasksRes,
    habitsRes,
    habitLogsRes,
    milestonesRes,
    eventsRes,
    notesRes,
  ] = await Promise.all([
    client.from('kanban_stages').select('*').eq('user_id', userId).eq('space', space),
    client.from('tasks').select('*').eq('user_id', userId).eq('space', space),
    client.from('habits').select('*').eq('user_id', userId).eq('space', space),
    client.from('habit_logs').select('*').eq('user_id', userId).eq('space', space),
    client.from('milestones').select('*').eq('user_id', userId).eq('space', space),
    client.from('calendar_events').select('*').eq('user_id', userId).eq('space', space),
    client.from('scratch_notes').select('*').eq('user_id', userId).eq('space', space),
  ]);

  for (const res of [stagesRes, tasksRes, habitsRes, habitLogsRes, milestonesRes, eventsRes, notesRes]) {
    if (res.error) throw new Error(`Cloud fetch failed: ${res.error.message}`);
  }

  const cloudStages = (stagesRes.data ?? []).map(rowToStage);
  const cloudTasks = (tasksRes.data ?? []).map(rowToTask);
  const cloudHabits = (habitsRes.data ?? []).map(rowToHabit);
  const cloudHabitLogs = (habitLogsRes.data ?? []).map(rowToHabitLog);
  const cloudMilestones = (milestonesRes.data ?? []).map(rowToMilestone);
  const cloudEvents = (eventsRes.data ?? []).map(rowToEvent);
  const cloudNotes = (notesRes.data ?? []).map(rowToScratchNote);

  const cloudIsEmpty =
    cloudStages.length === 0 &&
    cloudTasks.length === 0 &&
    cloudHabits.length === 0 &&
    cloudHabitLogs.length === 0 &&
    cloudMilestones.length === 0 &&
    cloudEvents.length === 0 &&
    cloudNotes.length === 0;

  // CASE 1: Cloud is empty (e.g., MacBook signing in for the first time!)
  // Export ALL local data to cloud FIRST before ever touching local IndexedDB.
  if (cloudIsEmpty) {
    const stagesToUpload = local.stages.length > 0 ? local.stages : DEFAULT_STAGES;
    await Promise.all([
      upsertInChunks(client, 'kanban_stages', stagesToUpload.map((s) => stageToRow(s, userId, space, now))),
      upsertInChunks(client, 'tasks', local.tasks.map((t) => taskToRow(t, userId, space))),
      upsertInChunks(client, 'habits', local.habits.map((h) => habitToRow(h, userId, space, now))),
      upsertInChunks(client, 'habit_logs', local.habitLogs.map((l) => habitLogToRow(l, userId, space, now))),
      upsertInChunks(client, 'milestones', local.milestones.map((m) => milestoneToRow(m, userId, space, now))),
      upsertInChunks(client, 'calendar_events', local.events.map((e) => eventToRow(e, userId, space, now))),
      upsertInChunks(client, 'scratch_notes', local.scratchNotes.map((n) => scratchNoteToRow(n, userId, space))),
    ]);

    const uploaded =
      stagesToUpload.length +
      local.tasks.length +
      local.habits.length +
      local.habitLogs.length +
      local.milestones.length +
      local.events.length +
      local.scratchNotes.length;

    return { uploaded, downloaded: 0, changedLocally: false };
  }

  // CASE 2: Cloud has data -> non-destructive merge by ID (never loses local-only records)
  // If local only has default empty-device stages and zero user data, let cloud stages win cleanly.
  const localIsFreshEmptyDevice = !hasSubstantialLocalData(local);
  const stageMerge = localIsFreshEmptyDevice && cloudStages.some((s) => !s.deletedAt)
    ? {
        merged: cloudStages.filter((s) => !s.deletedAt).map((s) => s.item),
        toUpload: [] as KanbanStage[],
        changedLocally: true,
      }
    : mergeEntityRecords(local.stages, cloudStages, () => new Date(0).toISOString());

  const taskMerge = mergeEntityRecords(local.tasks, cloudTasks, (t) => t.updatedAt || t.createdAt);
  const habitMerge = mergeEntityRecords(local.habits, cloudHabits, (h) => h.createdAt);
  const logMerge = mergeEntityRecords(local.habitLogs, cloudHabitLogs, () => new Date(0).toISOString());
  const milestoneMerge = mergeEntityRecords(
    local.milestones,
    cloudMilestones,
    (m) => m.journalUpdatedAt || m.createdAt,
  );
  const eventMerge = mergeEntityRecords(
    local.events,
    cloudEvents,
    (e) => e.journalUpdatedAt || e.completedAt || e.createdAt,
  );
  const noteMerge = mergeEntityRecords(local.scratchNotes, cloudNotes, (n) => n.updatedAt || n.createdAt);

  // Step 1: Upload any local-only or locally-newer records to cloud FIRST
  await Promise.all([
    upsertInChunks(client, 'kanban_stages', stageMerge.toUpload.map((s) => stageToRow(s, userId, space, now))),
    upsertInChunks(client, 'tasks', taskMerge.toUpload.map((t) => taskToRow(t, userId, space))),
    upsertInChunks(client, 'habits', habitMerge.toUpload.map((h) => habitToRow(h, userId, space, now))),
    upsertInChunks(client, 'habit_logs', logMerge.toUpload.map((l) => habitLogToRow(l, userId, space, now))),
    upsertInChunks(client, 'milestones', milestoneMerge.toUpload.map((m) => milestoneToRow(m, userId, space, now))),
    upsertInChunks(client, 'calendar_events', eventMerge.toUpload.map((e) => eventToRow(e, userId, space, now))),
    upsertInChunks(client, 'scratch_notes', noteMerge.toUpload.map((n) => scratchNoteToRow(n, userId, space))),
  ]);

  const changedLocally =
    stageMerge.changedLocally ||
    taskMerge.changedLocally ||
    habitMerge.changedLocally ||
    logMerge.changedLocally ||
    milestoneMerge.changedLocally ||
    eventMerge.changedLocally ||
    noteMerge.changedLocally;

  // Step 2: Only after cloud uploads succeeded, apply merged dataset to local IndexedDB
  if (changedLocally) {
    const mergedPayload: BackupPayload = {
      version: 1,
      exportedAt: now,
      stages: stageMerge.merged.length > 0 ? stageMerge.merged : DEFAULT_STAGES,
      tasks: taskMerge.merged,
      habits: habitMerge.merged,
      habitLogs: logMerge.merged,
      milestones: milestoneMerge.merged,
      events: eventMerge.merged,
      scratchNotes: noteMerge.merged,
    };
    await repo.importAll(mergedPayload);
  }

  const uploaded =
    stageMerge.toUpload.length +
    taskMerge.toUpload.length +
    habitMerge.toUpload.length +
    logMerge.toUpload.length +
    milestoneMerge.toUpload.length +
    eventMerge.toUpload.length +
    noteMerge.toUpload.length;

  const downloaded = changedLocally ? 1 : 0;
  return { uploaded, downloaded, changedLocally };
}

export interface FullSyncSummary {
  uploaded: number;
  downloaded: number;
  flushedOutbox: number;
  changedLocally: boolean;
  snapshotCreated: boolean;
}

/**
 * Orchestrates safe, zero-data-loss full synchronization across both Personal and Work spaces.
 * On first sync for a user on this device, automatically saves a local safety snapshot first.
 */
export async function syncAllSpacesWithCloud(
  client: SupabaseClient,
  userId: string,
): Promise<FullSyncSummary> {
  // 1. Create a pre-sync safety snapshot if this device hasn't synced with this user yet
  let snapshotCreated = false;
  const migratedKey = `migrated_user_${userId}`;
  const alreadyMigrated = await getSyncMeta(migratedKey);
  if (!alreadyMigrated) {
    await Promise.all([personalRepository.initialize(), workRepository.initialize()]);
    const [personalBackup, workBackup] = await Promise.all([
      personalRepository.exportAll(),
      workRepository.exportAll(),
    ]);
    const existingSnap = await getLatestSafetySnapshot();
    if (!existingSnap || hasSubstantialLocalData(personalBackup) || hasSubstantialLocalData(workBackup)) {
      await saveSafetySnapshot(personalBackup, workBackup, 'pre-cloud-sync-migration');
      snapshotCreated = true;
    }
  }

  // 2. Flush any queued offline mutations FIRST
  const outboxRes = await flushPendingOutbox(client, userId);

  // 3. Sync Personal and Work spaces cleanly in parallel
  const [personalRes, workRes] = await Promise.all([
    syncSingleSpace(client, userId, 'personal', personalRepository),
    syncSingleSpace(client, userId, 'work', workRepository),
  ]);

  if (!alreadyMigrated) {
    await setSyncMeta(migratedKey, new Date().toISOString());
  }
  await setSyncMeta('last_synced_at', new Date().toISOString());

  return {
    uploaded: personalRes.uploaded + workRes.uploaded,
    downloaded: personalRes.downloaded + workRes.downloaded,
    flushedOutbox: outboxRes.flushed,
    changedLocally: personalRes.changedLocally || workRes.changedLocally,
    snapshotCreated,
  };
}
