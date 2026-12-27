import Dexie, { type EntityTable } from 'dexie';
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

class ClarityDatabase extends Dexie {
  stages!: EntityTable<KanbanStage, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  habits!: EntityTable<Habit, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  milestones!: EntityTable<Milestone, 'id'>;
  events!: EntityTable<CalendarEvent, 'id'>;
  scratchNotes!: EntityTable<ScratchNote, 'id'>;

  constructor(dbName: string) {
    super(dbName);
    this.version(1).stores({
      stages: 'id, order',
      tasks: 'id, stageId, milestoneId, dueDate, order',
      habits: 'id, polarity, milestoneId',
      habitLogs: 'id, habitId, date, [habitId+date]',
      milestones: 'id, targetDate, completed',
      events: 'id, date, recurrence',
      scratchNotes: 'id, pinned, updatedAt',
    });
    this.version(2).stores({
      stages: 'id, order',
      tasks: 'id, stageId, milestoneId, eventId, dueDate, order',
      habits: 'id, polarity, milestoneId, eventId',
      habitLogs: 'id, habitId, date, [habitId+date]',
      milestones: 'id, eventId, targetDate, completed',
      events: 'id, date, recurrence',
      scratchNotes: 'id, pinned, updatedAt',
    });
  }
}

export const DEFAULT_STAGES: KanbanStage[] = [
  { id: 'stage-todo', name: 'To Do', color: 'navy', order: 0, isCompleted: false },
  { id: 'stage-in-progress', name: 'In Progress', color: 'gold', order: 1, isCompleted: false },
  { id: 'stage-done', name: 'Done', color: 'forest', order: 2, isCompleted: true },
];

export class IndexedDBRepository implements DataRepository {
  private db: ClarityDatabase;

  constructor(dbName: string = 'ClarityPersonalWorkspaceDB') {
    this.db = new ClarityDatabase(dbName);
  }

  async initialize(): Promise<void> {
    const stageCount = await this.db.stages.count();
    if (stageCount === 0) {
      await this.db.stages.bulkPut(DEFAULT_STAGES);
    }
  }

  async listStages(): Promise<KanbanStage[]> {
    return this.db.stages.orderBy('order').toArray();
  }

  async saveStage(stage: KanbanStage): Promise<void> {
    await this.db.stages.put(stage);
  }

  async saveStages(stages: KanbanStage[]): Promise<void> {
    await this.db.stages.bulkPut(stages);
  }

  async deleteStage(id: string, fallbackStageId: string): Promise<void> {
    await this.db.transaction('rw', this.db.stages, this.db.tasks, async () => {
      await this.db.tasks.where('stageId').equals(id).modify({ stageId: fallbackStageId });
      await this.db.stages.delete(id);
    });
  }

  async listTasks(): Promise<Task[]> {
    return this.db.tasks.orderBy('order').toArray();
  }

  async saveTask(task: Task): Promise<void> {
    await this.db.tasks.put(task);
  }

  async saveTasks(tasks: Task[]): Promise<void> {
    await this.db.tasks.bulkPut(tasks);
  }

  async deleteTask(id: string): Promise<void> {
    await this.db.tasks.delete(id);
  }

  async listHabits(): Promise<Habit[]> {
    return this.db.habits.toArray();
  }

  async saveHabit(habit: Habit): Promise<void> {
    await this.db.habits.put(habit);
  }

  async deleteHabit(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.habits, this.db.habitLogs, async () => {
      await this.db.habitLogs.where('habitId').equals(id).delete();
      await this.db.habits.delete(id);
    });
  }

  async listHabitLogs(): Promise<HabitLog[]> {
    return this.db.habitLogs.toArray();
  }

  async setHabitLogCount(habitId: string, date: string, count: number): Promise<void> {
    const logId = `${habitId}_${date}`;
    if (count <= 0) {
      await this.db.habitLogs.delete(logId);
    } else {
      await this.db.habitLogs.put({ id: logId, habitId, date, count });
    }
  }

  async listMilestones(): Promise<Milestone[]> {
    return this.db.milestones.orderBy('targetDate').toArray();
  }

  async saveMilestone(milestone: Milestone): Promise<void> {
    await this.db.milestones.put(milestone);
  }

  async deleteMilestone(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.milestones, this.db.tasks, this.db.habits, async () => {
      await this.db.tasks.where('milestoneId').equals(id).modify({ milestoneId: null });
      await this.db.habits.where('milestoneId').equals(id).modify({ milestoneId: null });
      await this.db.milestones.delete(id);
    });
  }

  async listEvents(): Promise<CalendarEvent[]> {
    return this.db.events.orderBy('date').toArray();
  }

  async saveEvent(event: CalendarEvent): Promise<void> {
    await this.db.events.put(event);
  }

  async deleteEvent(id: string): Promise<void> {
    await this.db.transaction(
      'rw',
      [this.db.events, this.db.milestones, this.db.tasks, this.db.habits],
      async () => {
        await this.db.milestones.where('eventId').equals(id).modify({ eventId: null });
        await this.db.tasks.where('eventId').equals(id).modify({ eventId: null });
        await this.db.habits.where('eventId').equals(id).modify({ eventId: null });
        await this.db.events.delete(id);
      },
    );
  }

  async listScratchNotes(): Promise<ScratchNote[]> {
    const notes = await this.db.scratchNotes.toArray();
    return notes.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }

  async saveScratchNote(note: ScratchNote): Promise<void> {
    await this.db.scratchNotes.put(note);
  }

  async deleteScratchNote(id: string): Promise<void> {
    await this.db.scratchNotes.delete(id);
  }

  async exportAll(): Promise<BackupPayload> {
    const [stages, tasks, habits, habitLogs, milestones, events, scratchNotes] = await Promise.all([
      this.listStages(),
      this.listTasks(),
      this.listHabits(),
      this.listHabitLogs(),
      this.listMilestones(),
      this.listEvents(),
      this.listScratchNotes(),
    ]);

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      stages,
      tasks,
      habits,
      habitLogs,
      milestones,
      events,
      scratchNotes,
    };
  }

  async importAll(payload: BackupPayload): Promise<void> {
    await this.db.transaction(
      'rw',
      [
        this.db.stages,
        this.db.tasks,
        this.db.habits,
        this.db.habitLogs,
        this.db.milestones,
        this.db.events,
        this.db.scratchNotes,
      ],
      async () => {
        await Promise.all([
          this.db.stages.clear(),
          this.db.tasks.clear(),
          this.db.habits.clear(),
          this.db.habitLogs.clear(),
          this.db.milestones.clear(),
          this.db.events.clear(),
          this.db.scratchNotes.clear(),
        ]);

        if (payload.stages?.length) await this.db.stages.bulkPut(payload.stages);
        else await this.db.stages.bulkPut(DEFAULT_STAGES);

        if (payload.tasks?.length) await this.db.tasks.bulkPut(payload.tasks);
        if (payload.habits?.length) await this.db.habits.bulkPut(payload.habits);
        if (payload.habitLogs?.length) await this.db.habitLogs.bulkPut(payload.habitLogs);
        if (payload.milestones?.length) await this.db.milestones.bulkPut(payload.milestones);
        if (payload.events?.length) await this.db.events.bulkPut(payload.events);
        if (payload.scratchNotes?.length) await this.db.scratchNotes.bulkPut(payload.scratchNotes);
      },
    );
  }
}

export const personalRepository = new IndexedDBRepository('ClarityPersonalWorkspaceDB');
export const workRepository = new IndexedDBRepository('ClarityWorkWorkspaceDB');
export const defaultRepository = personalRepository;

export function getRepositoryForSpace(space: 'personal' | 'work'): DataRepository {
  return space === 'work' ? workRepository : personalRepository;
}
