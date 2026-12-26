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

/**
 * Clean storage abstraction.
 * Phase 1 uses IndexedDBRepository (100% offline local).
 * Phase 2 can swap in SupabaseRepository without changing any UI component.
 */
export interface DataRepository {
  initialize(): Promise<void>;

  // Kanban Stages
  listStages(): Promise<KanbanStage[]>;
  saveStage(stage: KanbanStage): Promise<void>;
  saveStages(stages: KanbanStage[]): Promise<void>;
  deleteStage(id: string, fallbackStageId: string): Promise<void>;

  // Tasks
  listTasks(): Promise<Task[]>;
  saveTask(task: Task): Promise<void>;
  saveTasks(tasks: Task[]): Promise<void>;
  deleteTask(id: string): Promise<void>;

  // Habits & Logs
  listHabits(): Promise<Habit[]>;
  saveHabit(habit: Habit): Promise<void>;
  deleteHabit(id: string): Promise<void>;
  listHabitLogs(): Promise<HabitLog[]>;
  setHabitLogCount(habitId: string, date: string, count: number): Promise<void>;

  // Milestones
  listMilestones(): Promise<Milestone[]>;
  saveMilestone(milestone: Milestone): Promise<void>;
  deleteMilestone(id: string): Promise<void>;

  // Events
  listEvents(): Promise<CalendarEvent[]>;
  saveEvent(event: CalendarEvent): Promise<void>;
  deleteEvent(id: string): Promise<void>;

  // Scratchbook Notes
  listScratchNotes(): Promise<ScratchNote[]>;
  saveScratchNote(note: ScratchNote): Promise<void>;
  deleteScratchNote(id: string): Promise<void>;

  // Backup / Restore
  exportAll(): Promise<BackupPayload>;
  importAll(payload: BackupPayload): Promise<void>;
}
