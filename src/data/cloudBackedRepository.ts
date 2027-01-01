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
import type { DataRepository } from './repository';
import {
  IndexedDBRepository,
  personalRepository,
  workRepository,
} from './indexedDbRepository';
import { enqueueMutation, type SyncSpace } from './syncQueueDb';

type MutationListener = () => void;
const mutationListeners = new Set<MutationListener>();

export function subscribeToLocalMutations(listener: MutationListener): () => void {
  mutationListeners.add(listener);
  return () => {
    mutationListeners.delete(listener);
  };
}

function notifyLocalMutation() {
  for (const listener of mutationListeners) {
    listener();
  }
}

/**
 * Offline-first wrapper around IndexedDBRepository.
 * Every read & write executes against local IndexedDB in <5ms so the UI never blocks
 * or slows down, even completely offline. Writes are simultaneously appended to the
 * durable `ClaritySyncMetaDB.outbox` queue and flushed automatically to Supabase
 * whenever the user is signed in and online.
 */
export class CloudBackedRepository implements DataRepository {
  private local: IndexedDBRepository;
  private space: SyncSpace;

  constructor(local: IndexedDBRepository, space: SyncSpace) {
    this.local = local;
    this.space = space;
  }

  initialize(): Promise<void> {
    return this.local.initialize();
  }

  listStages(): Promise<KanbanStage[]> {
    return this.local.listStages();
  }

  async saveStage(stage: KanbanStage): Promise<void> {
    await this.local.saveStage(stage);
    await enqueueMutation({
      space: this.space,
      table: 'kanban_stages',
      recordId: stage.id,
      op: 'upsert',
      payload: stage as unknown as Record<string, unknown>,
      updatedAt: new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  async saveStages(stages: KanbanStage[]): Promise<void> {
    await this.local.saveStages(stages);
    const now = new Date().toISOString();
    await Promise.all(
      stages.map((stage) =>
        enqueueMutation({
          space: this.space,
          table: 'kanban_stages',
          recordId: stage.id,
          op: 'upsert',
          payload: stage as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
    );
    notifyLocalMutation();
  }

  async deleteStage(id: string, fallbackStageId: string): Promise<void> {
    const affectedTasks = (await this.local.listTasks()).filter((t) => t.stageId === id);
    await this.local.deleteStage(id, fallbackStageId);
    const now = new Date().toISOString();
    await Promise.all([
      enqueueMutation({
        space: this.space,
        table: 'kanban_stages',
        recordId: id,
        op: 'delete',
        updatedAt: now,
      }),
      ...affectedTasks.map((t) =>
        enqueueMutation({
          space: this.space,
          table: 'tasks',
          recordId: t.id,
          op: 'upsert',
          payload: { ...t, stageId: fallbackStageId, updatedAt: now } as unknown as Record<
            string,
            unknown
          >,
          updatedAt: now,
        }),
      ),
    ]);
    notifyLocalMutation();
  }

  listTasks(): Promise<Task[]> {
    return this.local.listTasks();
  }

  async saveTask(task: Task): Promise<void> {
    await this.local.saveTask(task);
    await enqueueMutation({
      space: this.space,
      table: 'tasks',
      recordId: task.id,
      op: 'upsert',
      payload: task as unknown as Record<string, unknown>,
      updatedAt: task.updatedAt || new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  async saveTasks(tasks: Task[]): Promise<void> {
    await this.local.saveTasks(tasks);
    const now = new Date().toISOString();
    await Promise.all(
      tasks.map((task) =>
        enqueueMutation({
          space: this.space,
          table: 'tasks',
          recordId: task.id,
          op: 'upsert',
          payload: task as unknown as Record<string, unknown>,
          updatedAt: task.updatedAt || now,
        }),
      ),
    );
    notifyLocalMutation();
  }

  async deleteTask(id: string): Promise<void> {
    await this.local.deleteTask(id);
    await enqueueMutation({
      space: this.space,
      table: 'tasks',
      recordId: id,
      op: 'delete',
      updatedAt: new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  listHabits(): Promise<Habit[]> {
    return this.local.listHabits();
  }

  async saveHabit(habit: Habit): Promise<void> {
    await this.local.saveHabit(habit);
    await enqueueMutation({
      space: this.space,
      table: 'habits',
      recordId: habit.id,
      op: 'upsert',
      payload: habit as unknown as Record<string, unknown>,
      updatedAt: new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  async deleteHabit(id: string): Promise<void> {
    const relatedLogs = (await this.local.listHabitLogs()).filter((l) => l.habitId === id);
    await this.local.deleteHabit(id);
    const now = new Date().toISOString();
    await Promise.all([
      enqueueMutation({
        space: this.space,
        table: 'habits',
        recordId: id,
        op: 'delete',
        updatedAt: now,
      }),
      ...relatedLogs.map((l) =>
        enqueueMutation({
          space: this.space,
          table: 'habit_logs',
          recordId: l.id,
          op: 'delete',
          updatedAt: now,
        }),
      ),
    ]);
    notifyLocalMutation();
  }

  listHabitLogs(): Promise<HabitLog[]> {
    return this.local.listHabitLogs();
  }

  async setHabitLogCount(habitId: string, date: string, count: number): Promise<void> {
    await this.local.setHabitLogCount(habitId, date, count);
    const logId = `${habitId}_${date}`;
    const now = new Date().toISOString();
    if (count <= 0) {
      await enqueueMutation({
        space: this.space,
        table: 'habit_logs',
        recordId: logId,
        op: 'delete',
        updatedAt: now,
      });
    } else {
      await enqueueMutation({
        space: this.space,
        table: 'habit_logs',
        recordId: logId,
        op: 'upsert',
        payload: { id: logId, habitId, date, count },
        updatedAt: now,
      });
    }
    notifyLocalMutation();
  }

  listMilestones(): Promise<Milestone[]> {
    return this.local.listMilestones();
  }

  async saveMilestone(milestone: Milestone): Promise<void> {
    await this.local.saveMilestone(milestone);
    await enqueueMutation({
      space: this.space,
      table: 'milestones',
      recordId: milestone.id,
      op: 'upsert',
      payload: milestone as unknown as Record<string, unknown>,
      updatedAt: milestone.journalUpdatedAt || new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  async deleteMilestone(id: string): Promise<void> {
    const [tasks, habits] = await Promise.all([this.local.listTasks(), this.local.listHabits()]);
    const linkedTasks = tasks.filter((t) => t.milestoneId === id);
    const linkedHabits = habits.filter((h) => h.milestoneId === id);
    await this.local.deleteMilestone(id);
    const now = new Date().toISOString();
    await Promise.all([
      enqueueMutation({
        space: this.space,
        table: 'milestones',
        recordId: id,
        op: 'delete',
        updatedAt: now,
      }),
      ...linkedTasks.map((t) =>
        enqueueMutation({
          space: this.space,
          table: 'tasks',
          recordId: t.id,
          op: 'upsert',
          payload: { ...t, milestoneId: null, updatedAt: now } as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
      ...linkedHabits.map((h) =>
        enqueueMutation({
          space: this.space,
          table: 'habits',
          recordId: h.id,
          op: 'upsert',
          payload: { ...h, milestoneId: null } as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
    ]);
    notifyLocalMutation();
  }

  listEvents(): Promise<CalendarEvent[]> {
    return this.local.listEvents();
  }

  async saveEvent(event: CalendarEvent): Promise<void> {
    await this.local.saveEvent(event);
    await enqueueMutation({
      space: this.space,
      table: 'calendar_events',
      recordId: event.id,
      op: 'upsert',
      payload: event as unknown as Record<string, unknown>,
      updatedAt: event.journalUpdatedAt || event.completedAt || new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  async deleteEvent(id: string): Promise<void> {
    const [milestones, tasks, habits] = await Promise.all([
      this.local.listMilestones(),
      this.local.listTasks(),
      this.local.listHabits(),
    ]);
    await this.local.deleteEvent(id);
    const now = new Date().toISOString();
    await Promise.all([
      enqueueMutation({
        space: this.space,
        table: 'calendar_events',
        recordId: id,
        op: 'delete',
        updatedAt: now,
      }),
      ...milestones
        .filter((m) => m.eventId === id)
        .map((m) =>
          enqueueMutation({
            space: this.space,
            table: 'milestones',
            recordId: m.id,
            op: 'upsert',
            payload: { ...m, eventId: null } as unknown as Record<string, unknown>,
            updatedAt: now,
          }),
        ),
      ...tasks
        .filter((t) => t.eventId === id)
        .map((t) =>
          enqueueMutation({
            space: this.space,
            table: 'tasks',
            recordId: t.id,
            op: 'upsert',
            payload: { ...t, eventId: null, updatedAt: now } as unknown as Record<string, unknown>,
            updatedAt: now,
          }),
        ),
      ...habits
        .filter((h) => h.eventId === id)
        .map((h) =>
          enqueueMutation({
            space: this.space,
            table: 'habits',
            recordId: h.id,
            op: 'upsert',
            payload: { ...h, eventId: null } as unknown as Record<string, unknown>,
            updatedAt: now,
          }),
        ),
    ]);
    notifyLocalMutation();
  }

  listScratchNotes(): Promise<ScratchNote[]> {
    return this.local.listScratchNotes();
  }

  async saveScratchNote(note: ScratchNote): Promise<void> {
    await this.local.saveScratchNote(note);
    await enqueueMutation({
      space: this.space,
      table: 'scratch_notes',
      recordId: note.id,
      op: 'upsert',
      payload: note as unknown as Record<string, unknown>,
      updatedAt: note.updatedAt || new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  async deleteScratchNote(id: string): Promise<void> {
    await this.local.deleteScratchNote(id);
    await enqueueMutation({
      space: this.space,
      table: 'scratch_notes',
      recordId: id,
      op: 'delete',
      updatedAt: new Date().toISOString(),
    });
    notifyLocalMutation();
  }

  exportAll(): Promise<BackupPayload> {
    return this.local.exportAll();
  }

  async importAll(payload: BackupPayload): Promise<void> {
    await this.local.importAll(payload);
    const now = new Date().toISOString();
    const stages = await this.local.listStages();
    await Promise.all([
      ...stages.map((s) =>
        enqueueMutation({
          space: this.space,
          table: 'kanban_stages',
          recordId: s.id,
          op: 'upsert',
          payload: s as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
      ...(payload.tasks ?? []).map((t) =>
        enqueueMutation({
          space: this.space,
          table: 'tasks',
          recordId: t.id,
          op: 'upsert',
          payload: t as unknown as Record<string, unknown>,
          updatedAt: t.updatedAt || now,
        }),
      ),
      ...(payload.habits ?? []).map((h) =>
        enqueueMutation({
          space: this.space,
          table: 'habits',
          recordId: h.id,
          op: 'upsert',
          payload: h as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
      ...(payload.habitLogs ?? []).map((l) =>
        enqueueMutation({
          space: this.space,
          table: 'habit_logs',
          recordId: l.id,
          op: 'upsert',
          payload: l as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
      ...(payload.milestones ?? []).map((m) =>
        enqueueMutation({
          space: this.space,
          table: 'milestones',
          recordId: m.id,
          op: 'upsert',
          payload: m as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
      ...(payload.events ?? []).map((e) =>
        enqueueMutation({
          space: this.space,
          table: 'calendar_events',
          recordId: e.id,
          op: 'upsert',
          payload: e as unknown as Record<string, unknown>,
          updatedAt: now,
        }),
      ),
      ...(payload.scratchNotes ?? []).map((n) =>
        enqueueMutation({
          space: this.space,
          table: 'scratch_notes',
          recordId: n.id,
          op: 'upsert',
          payload: n as unknown as Record<string, unknown>,
          updatedAt: n.updatedAt || now,
        }),
      ),
    ]);
    notifyLocalMutation();
  }
}

export const cloudPersonalRepository = new CloudBackedRepository(personalRepository, 'personal');
export const cloudWorkRepository = new CloudBackedRepository(workRepository, 'work');

export function getCloudBackedRepositoryForSpace(space: SyncSpace): DataRepository {
  return space === 'work' ? cloudWorkRepository : cloudPersonalRepository;
}
