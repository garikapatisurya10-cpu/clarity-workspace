import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
import { defaultRepository } from './indexedDbRepository';

interface WorkspaceContextValue {
  ready: boolean;
  stages: KanbanStage[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  milestones: Milestone[];
  events: CalendarEvent[];
  scratchNotes: ScratchNote[];

  // Stage actions
  saveStage: (stage: KanbanStage) => Promise<void>;
  saveStages: (stages: KanbanStage[]) => Promise<void>;
  deleteStage: (id: string, fallbackStageId: string) => Promise<void>;

  // Task actions
  saveTask: (task: Task) => Promise<void>;
  saveTasks: (tasks: Task[]) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  // Habit actions
  saveHabit: (habit: Habit) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  setHabitLogCount: (habitId: string, date: string, count: number) => Promise<void>;

  // Milestone actions
  saveMilestone: (milestone: Milestone) => Promise<void>;
  deleteMilestone: (id: string) => Promise<void>;

  // Event actions
  saveEvent: (event: CalendarEvent) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;

  // Scratchbook actions
  saveScratchNote: (note: ScratchNote) => Promise<void>;
  deleteScratchNote: (id: string) => Promise<void>;

  // Backup / Restore
  exportAll: () => Promise<BackupPayload>;
  importAll: (payload: BackupPayload) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function DataProvider({
  repository = defaultRepository,
  children,
}: {
  repository?: DataRepository;
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [stages, setStages] = useState<KanbanStage[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [scratchNotes, setScratchNotes] = useState<ScratchNote[]>([]);

  const reloadAll = useCallback(async () => {
    const [s, t, h, hl, m, e, n] = await Promise.all([
      repository.listStages(),
      repository.listTasks(),
      repository.listHabits(),
      repository.listHabitLogs(),
      repository.listMilestones(),
      repository.listEvents(),
      repository.listScratchNotes(),
    ]);
    setStages(s);
    setTasks(t);
    setHabits(h);
    setHabitLogs(hl);
    setMilestones(m);
    setEvents(e);
    setScratchNotes(n);
  }, [repository]);

  useEffect(() => {
    let active = true;
    (async () => {
      await repository.initialize();
      if (!active) return;
      await reloadAll();
      if (active) setReady(true);
    })();
    const onCloudUpdated = () => {
      if (active) void reloadAll();
    };
    window.addEventListener('clarity-cloud-updated', onCloudUpdated);
    return () => {
      active = false;
      window.removeEventListener('clarity-cloud-updated', onCloudUpdated);
    };
  }, [repository, reloadAll]);

  const saveStage = useCallback(
    async (stage: KanbanStage) => {
      await repository.saveStage(stage);
      setStages(await repository.listStages());
    },
    [repository],
  );

  const saveStages = useCallback(
    async (nextStages: KanbanStage[]) => {
      await repository.saveStages(nextStages);
      setStages(await repository.listStages());
    },
    [repository],
  );

  const deleteStage = useCallback(
    async (id: string, fallbackStageId: string) => {
      await repository.deleteStage(id, fallbackStageId);
      const [s, t] = await Promise.all([repository.listStages(), repository.listTasks()]);
      setStages(s);
      setTasks(t);
    },
    [repository],
  );

  const saveTask = useCallback(
    async (task: Task) => {
      await repository.saveTask(task);
      setTasks(await repository.listTasks());
    },
    [repository],
  );

  const saveTasks = useCallback(
    async (nextTasks: Task[]) => {
      await repository.saveTasks(nextTasks);
      setTasks(await repository.listTasks());
    },
    [repository],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      await repository.deleteTask(id);
      setTasks(await repository.listTasks());
    },
    [repository],
  );

  const saveHabit = useCallback(
    async (habit: Habit) => {
      await repository.saveHabit(habit);
      setHabits(await repository.listHabits());
    },
    [repository],
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      await repository.deleteHabit(id);
      const [h, hl] = await Promise.all([repository.listHabits(), repository.listHabitLogs()]);
      setHabits(h);
      setHabitLogs(hl);
    },
    [repository],
  );

  const setHabitLogCount = useCallback(
    async (habitId: string, date: string, count: number) => {
      await repository.setHabitLogCount(habitId, date, count);
      setHabitLogs(await repository.listHabitLogs());
    },
    [repository],
  );

  const saveMilestone = useCallback(
    async (milestone: Milestone) => {
      await repository.saveMilestone(milestone);
      setMilestones(await repository.listMilestones());
    },
    [repository],
  );

  const deleteMilestone = useCallback(
    async (id: string) => {
      await repository.deleteMilestone(id);
      const [m, t, h] = await Promise.all([
        repository.listMilestones(),
        repository.listTasks(),
        repository.listHabits(),
      ]);
      setMilestones(m);
      setTasks(t);
      setHabits(h);
    },
    [repository],
  );

  const saveEvent = useCallback(
    async (event: CalendarEvent) => {
      await repository.saveEvent(event);
      setEvents(await repository.listEvents());
    },
    [repository],
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      await repository.deleteEvent(id);
      const [e, m, t, h] = await Promise.all([
        repository.listEvents(),
        repository.listMilestones(),
        repository.listTasks(),
        repository.listHabits(),
      ]);
      setEvents(e);
      setMilestones(m);
      setTasks(t);
      setHabits(h);
    },
    [repository],
  );

  const saveScratchNote = useCallback(
    async (note: ScratchNote) => {
      await repository.saveScratchNote(note);
      setScratchNotes(await repository.listScratchNotes());
    },
    [repository],
  );

  const deleteScratchNote = useCallback(
    async (id: string) => {
      await repository.deleteScratchNote(id);
      setScratchNotes(await repository.listScratchNotes());
    },
    [repository],
  );

  const exportAll = useCallback(() => repository.exportAll(), [repository]);

  const importAll = useCallback(
    async (payload: BackupPayload) => {
      await repository.importAll(payload);
      await reloadAll();
    },
    [repository, reloadAll],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        ready,
        stages,
        tasks,
        habits,
        habitLogs,
        milestones,
        events,
        scratchNotes,
        saveStage,
        saveStages,
        deleteStage,
        saveTask,
        saveTasks,
        deleteTask,
        saveHabit,
        deleteHabit,
        setHabitLogCount,
        saveMilestone,
        deleteMilestone,
        saveEvent,
        deleteEvent,
        saveScratchNote,
        deleteScratchNote,
        exportAll,
        importAll,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside DataProvider');
  return ctx;
}
