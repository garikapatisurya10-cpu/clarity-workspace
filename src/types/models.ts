export const BACKLOG_STAGE_ID = '';

export interface KanbanSubBucket {
  id: string;
  name: string;
}

export interface KanbanStage {
  id: string;
  name: string;
  color: string;
  order: number;
  isCompleted: boolean;
  /** Optional 3-lane sub-buckets inside the same stage rectangle (e.g. Delegate -> Person 1/2/3) */
  subBuckets?: KanbanSubBucket[];
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  subtasks: Subtask[];
  dueDate: string | null; // YYYY-MM-DD
  stageId: string;
  /** Optional sub-bucket inside a split stage (e.g. Delegate person lane) */
  subBucketId?: string | null;
  order: number;
  milestoneId: string | null;
  eventId?: string | null;
  completedAt?: string | null; // ISO timestamp when completed (for daily/weekly analytics)
  createdAt: string;
  updatedAt: string;
}

export type HabitPolarity = 'good' | 'bad';
export type HabitFrequencyUnit = 'daily' | 'weekly' | 'monthly';

export interface Habit {
  id: string;
  title: string;
  description: string;
  polarity: HabitPolarity;
  targetCount: number;
  frequencyUnit: HabitFrequencyUnit;
  milestoneId: string | null;
  eventId?: string | null;
  coverId?: string;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  count: number;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  targetDate: string; // YYYY-MM-DD
  completed: boolean;
  eventId?: string | null;
  coverId?: string;
  journalHtml?: string;
  journalUpdatedAt?: string | null;
  createdAt: string;
}

export type EventRecurrence = 'none' | 'monthly' | 'yearly';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  recurrence: EventRecurrence;
  notes: string;
  coverId?: string;
  completed?: boolean;
  completedAt?: string | null;
  journalHtml?: string;
  journalUpdatedAt?: string | null;
  createdAt: string;
}

export interface ScratchNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  stages: KanbanStage[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  milestones: Milestone[];
  events: CalendarEvent[];
  scratchNotes: ScratchNote[];
}

export type AppSection =
  | 'home'
  | 'tasks'
  | 'habits'
  | 'milestones'
  | 'events'
  | 'summary'
  | 'time'
  | 'scratchbook';

export interface MorningBriefBySource {
  email?: number | null;
  teams?: number | null;
  meetings?: number | null;
  whatsapp?: number | null;
  calendar_prep?: number | null;
  [key: string]: number | null | undefined;
}

export interface MorningBriefRunSummary {
  date: string; // YYYY-MM-DD (IST)
  weekday: string;
  file: string; // morning-brief_YYYY-MM-DD.html
  generated_at: string;
  artifact_url?: string;
  headline: string;
  needs_attention: number;
  by_source: MorningBriefBySource;
  sections: string[];
}

export interface MorningBriefManifest {
  schema: string;
  folder?: string;
  updated_at: string;
  runs: MorningBriefRunSummary[];
}

export interface MorningBriefLink {
  text: string;
  href: string;
}

export interface MorningBriefItem {
  rank?: number;
  title?: string;
  source_line?: string;
  text?: string;
  sources?: string[];
  follow_up_count?: number | null;
  links?: MorningBriefLink[];
  // Table fields (whatsapp_open_asks / whatsapp_older_asks)
  date?: string;
  group?: string;
  who_asked?: string;
  ask?: string;
}

export interface MorningBriefSection {
  id: string;
  title: string;
  item_count: number;
  items: MorningBriefItem[];
}

export interface MorningBriefDayAct {
  time: string;
  text: string;
}

export interface MorningBriefData {
  schema?: string;
  date: string;
  weekday: string;
  timezone?: string;
  generated_at: string;
  artifact_url?: string;
  headline: string;
  counts?: {
    needs_attention?: number;
    by_source?: MorningBriefBySource;
    summary_line?: string;
  };
  notes?: string[];
  day_acts?: MorningBriefDayAct[];
  sections: MorningBriefSection[];
}
