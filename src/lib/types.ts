/**
 * Ikigai 2.0 — personal purpose map.
 */

export type SkillType = "knowledge" | "skill" | "proof" | "relationship";

/** Derived from proficiency × demand — do not set manually. */
export type SkillStatus = "asset" | "gap" | "developing";

export interface Skill {
  id: string;
  name: string;
  type: SkillType;
  /** How good you actually are (1–5), not confidence. */
  proficiency: number;
  /** How much the target direction needs it (1–5). */
  demand: number;
  /** Project, result, or artifact that proves this. */
  evidence: string;
  /** Goal/role this item is evaluated against. */
  targetDirection: string;
  /** Computed from proficiency + demand. */
  status: SkillStatus;
  /** ISO timestamp of last review. */
  lastReviewed: string;
}

export interface PurposeMap {
  /** What you love / what you want. */
  want: string;
  /** What you’re good at (reflection). */
  goodAt: string;
  /** What the world needs / who needs it. */
  need: string;
  /** What you can be paid for / how you’re rewarded. */
  reward: string;
  /** What you will deliver (center / offer). */
  offer: string;
  /** Asset portfolio + development roadmap items. */
  skills: Skill[];
  /**
   * @deprecated Migrated into `skills`. Kept optional so older payloads
   * can still be read once during normalizeMap.
   */
  skillsHave?: { id: string; name: string; note?: string }[];
  /**
   * @deprecated Migrated into `skills`.
   */
  skillsLack?: { id: string; name: string; note?: string }[];
  /** Non-negotiable values that guide choices. */
  values: string[];
  /** Plain synthesis of the above. Editable. */
  synthesis: string;
  updatedAt: string;
}

/** Default map-linked tags for notes. Alias used by the journal UI. */
export const DEFAULT_NOTE_TAGS = [
  "Want",
  "Offer",
  "Need",
  "Reward",
  "Have",
  "Gap",
  "Idea",
  "Value",
] as const;

export const NOTE_TAGS = DEFAULT_NOTE_TAGS;

export type NoteTag = (typeof NOTE_TAGS)[number] | string;

export interface Note {
  id: string;
  content: string;
  tags: NoteTag[];
  createdAt: string;
  updatedAt: string;
}

/** Classic ikigai intersections for Insights. */
export type InsightConnectionId =
  | "passion"
  | "mission"
  | "profession"
  | "vocation"
  | "ikigai";

export interface InsightIdea {
  id: string;
  connectionId: InsightConnectionId;
  text: string;
  source: "auto" | "manual";
  createdAt: string;
}

/** User-defined (or default) timeline area with a color. */
export interface TimelineAreaDef {
  id: string;
  label: string;
  color: string;
}

export interface TimelineEvent {
  id: string;
  /**
   * Partial or full date, or null when unknown:
   * - `YYYY-MM-DD` — exact day
   * - `YYYY-MM` — month + year only (day unknown)
   * - `null` — no date
   */
  date: string | null;
  title: string;
  /** References TimelineAreaDef.id */
  areaId: string;
  note: string;
  createdAt: string;
  /** Manual position on the arrow (lower = higher / earlier) */
  order: number;
}

/** VibeTrack quote library entry. */
export interface Quote {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface ReadingBook {
  /** Immutable opaque ID; the title may be renamed safely. */
  id: string;
  title: string;
  normalizedTitle: string;
  createdAt: string;
  updatedAt: string;
}

export interface BuildingProject {
  /** Immutable opaque ID; the project name may be renamed safely. */
  id: string;
  name: string;
  normalizedName: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyItemNote {
  text: string;
  updatedAt: string;
}

/** Notes keyed by YYYY-MM-DD, then by book/project ID. */
export type DailyItemNotes = Record<
  string,
  Record<string, DailyItemNote>
>;

export type HabitId =
  | "gym"
  | "running"
  | "cycling"
  | "swimming"
  | "squash"
  | "meditation"
  | "reading"
  | "learning"
  | "building"
  | "investing"
  | "praying";

export type ActivityCategory = "body" | "mind" | "soul";
export type ActivityKind = "reading" | "building";

export interface DailyActivity {
  id: string;
  label: string;
  category: ActivityCategory;
  /** Optional stable behavior independent of the editable display label. */
  kind?: ActivityKind;
  order: number;
}

export interface ActivityDayRecord {
  /** Stable DailyActivity IDs completed on this date. */
  activityIds: string[];
  /** Resolves check/uncheck conflicts between browser and disk copies. */
  updatedAt: string;
}

export interface DayHabits {
  checks: Record<HabitId, boolean>;
  /** @deprecated Migrated to AppData.readingLog. */
  readingBooks: string;
  /** Optional override of the auto quote-of-the-day for this date. */
  featuredQuoteId: string | null;
}

export type GrowthAbilityId =
  | "initiating-conversations"
  | "expressing-needs-boundaries"
  | "maintaining-friendships"
  | "handling-rejection"
  | "managing-conflict"
  | "daily-self-discipline"
  | "exploring-the-world"
  | "regulating-anxiety-shame";

export interface AbilityAssessment {
  id: string;
  assessedAt: string;
  scores: Record<GrowthAbilityId, number>;
}

export interface SocialLadderStep {
  id: string;
  label: string;
  /** Optional compact guidance or context for this step. */
  description?: string;
  order: number;
}

export interface SocialLadderAttempt {
  id: string;
  stepId: string;
  completedAt: string;
  /** Subjective anxiety immediately around the attempt (1–5). */
  anxiety: number;
}

export interface GrowthJournalEntry {
  id: string;
  fact: string;
  feeling: string;
  automaticInterpretation: string;
  alternativeExplanations: string;
  nextAction: string;
  /** Soft reference: the journal remains valid if the attempt is unavailable. */
  ladderAttemptId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyPracticeItem {
  id: string;
  label: string;
  /** Number of completions needed for the weekly minimum. */
  target: number;
  order: number;
}

export interface WeeklyPracticeRecord {
  /** Completion counts keyed by stable WeeklyPracticeItem.id. */
  counts: Record<string, number>;
}

export interface EscapeLogEntry {
  id: string;
  emotion: string;
  avoidedTask: string;
  createdAt: string;
}

export type PresentDanger = "yes" | "unsure" | "no";

export interface SafetyCheckIn {
  id: string;
  situation: string;
  bodyResponses: string[];
  bodyResponseNote: string;
  dangerNow: PresentDanger;
  needs: string[];
  chosenAction: string;
  anxietyBefore: number;
  anxietyAfter: number;
  createdAt: string;
}

export interface GrowthPracticeData {
  abilityAssessments: AbilityAssessment[];
  ladderSteps: SocialLadderStep[];
  /** Last structural ladder edit; used to preserve deletions during merges. */
  ladderUpdatedAt: string;
  ladderAttempts: SocialLadderAttempt[];
  focusStepId: string | null;
  journalEntries: GrowthJournalEntry[];
  weeklyItems: WeeklyPracticeItem[];
  /** Last checklist-definition edit; weekly completion records are separate. */
  weeklyItemsUpdatedAt: string;
  /** Weekly practice records keyed by ISO week, e.g. 2026-W35. */
  weeklyRecords: Record<string, WeeklyPracticeRecord>;
  escapeLogs: EscapeLogEntry[];
  /** Private observations for distinguishing present danger from old alarms. */
  safetyCheckIns: SafetyCheckIn[];
  /** Tombstones stop deleted check-ins from returning after stale-data merges. */
  deletedSafetyCheckInIds: string[];
}

export type CurrentFocusStatus = "active" | "paused" | "ended";

export interface CurrentFocus {
  id: string;
  title: string;
  summary: string;
  timeHorizon: string;
  meaning: string;
  nonMeaning: string;
  status: CurrentFocusStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  map: PurposeMap | null;
  notes: Note[];
  insights: InsightIdea[];
  timeline: TimelineEvent[];
  timelineAreas: TimelineAreaDef[];
  /** Quote library from VibeTrack Daily. */
  quotes: Quote[];
  /** Habit checks keyed by YYYY-MM-DD. */
  habits: Record<string, DayHabits>;
  /** User-editable activity definitions. */
  activities: DailyActivity[];
  /** Last definition edit; allows removals to survive stale-data merges. */
  activitiesUpdatedAt: string;
  /** Daily completion records keyed by YYYY-MM-DD. */
  activityLog: Record<string, ActivityDayRecord>;
  /** Normalized book catalog referenced by readingLog. */
  readingBooks: ReadingBook[];
  /** Distinct book IDs read on each YYYY-MM-DD date. */
  readingLog: Record<string, string[]>;
  /** Optional note for each book on each reading day. */
  readingNotes: DailyItemNotes;
  /** Reusable project catalog referenced by buildingLog. */
  buildingProjects: BuildingProject[];
  /** Distinct project IDs worked on each YYYY-MM-DD date. */
  buildingLog: Record<string, string[]>;
  /** Optional note for each project on each building day. */
  buildingNotes: DailyItemNotes;
  /** One deliberate primary focus for the lightweight prototype. */
  currentFocus: CurrentFocus | null;
  /** Latest AI / reflective Ikigai contemplation. */
  aiReflection: AiReflection | null;
  /** Optional, self-contained real-world practice module. */
  growthPractice: GrowthPracticeData;
  /** User-editable hashtag vocabulary for the mini journal. */
  noteTags?: string[];
  /**
   * Monotonic client save counter. Used for backup conflict detection
   * and to ignore stale in-flight writes.
   */
  revision?: number;
}

export type AiReflectionSource = "local" | "openai" | "outsourced";

export interface IkigaiPursuit {
  id: string;
  title: string;
  summary: string;
  /** Reasons grounded in the user’s own words. */
  why: string[];
  intersections: InsightConnectionId[];
  /** Questions for contemplation, not tasks. */
  questions: string[];
}

export interface AiReflection {
  id: string;
  createdAt: string;
  /** A calm mirror of what their inputs suggest. */
  mirror: string;
  pursuits: IkigaiPursuit[];
  /** Honest tensions / unanswered edges to sit with. */
  tensions: string[];
  source: AiReflectionSource;
}
