import { format } from "date-fns";
import type {
  AbilityAssessment,
  EscapeLogEntry,
  GrowthAbilityId,
  GrowthJournalEntry,
  GrowthPracticeData,
  PresentDanger,
  SafetyCheckIn,
  SocialLadderAttempt,
  SocialLadderStep,
  WeeklyPracticeItem,
  WeeklyPracticeRecord,
} from "./types";

export const GROWTH_ABILITIES: ReadonlyArray<{
  id: GrowthAbilityId;
  label: string;
}> = [
  { id: "initiating-conversations", label: "Initiating conversations" },
  {
    id: "expressing-needs-boundaries",
    label: "Expressing needs and boundaries",
  },
  { id: "maintaining-friendships", label: "Maintaining friendships" },
  { id: "handling-rejection", label: "Handling rejection" },
  { id: "managing-conflict", label: "Managing conflict" },
  { id: "daily-self-discipline", label: "Daily self-discipline" },
  { id: "exploring-the-world", label: "Exploring the world" },
  {
    id: "regulating-anxiety-shame",
    label: "Regulating anxiety and shame",
  },
];

export const DEFAULT_LADDER_STEPS: SocialLadderStep[] = [
  { id: "greet-classmate", label: "Greet a classmate", order: 1 },
  { id: "ask-question", label: "Ask a simple question", order: 2 },
  {
    id: "five-minute-conversation",
    label: "Have a 5-minute conversation",
    order: 3,
  },
  {
    id: "follow-up-message",
    label: "Follow up with a message after an activity",
    order: 4,
  },
  { id: "invite-to-meal", label: "Invite someone to a meal", order: 5 },
  {
    id: "different-opinion",
    label: "Express a differing opinion in a group",
    order: 6,
  },
  {
    id: "share-personal",
    label: "Share something more personal",
    order: 7,
  },
];

export const APPRENTICE_REMINDER =
  "I am an apprentice gaining experience. I can ask questions, make mistakes, be awkward, and practice repeatedly.";

export const DEFAULT_WEEKLY_ITEMS: WeeklyPracticeItem[] = [
  {
    id: "proactive-interactions",
    label: "Short proactive interactions",
    target: 3,
    order: 1,
  },
  {
    id: "group-activities",
    label: "Group activities",
    target: 2,
    order: 2,
  },
  {
    id: "deeper-conversation",
    label: "Deeper conversation or invitation",
    target: 1,
    order: 3,
  },
  {
    id: "review-session",
    label: "Review session without self-criticism",
    target: 1,
    order: 4,
  },
];

export const EMPTY_WEEKLY_PRACTICE: WeeklyPracticeRecord = {
  counts: {},
};

export function currentWeekKey(date = new Date()): string {
  return format(date, "RRRR-'W'II");
}

export function createDefaultGrowthPractice(): GrowthPracticeData {
  return {
    abilityAssessments: [],
    ladderSteps: DEFAULT_LADDER_STEPS.map((step) => ({ ...step })),
    ladderUpdatedAt: "",
    ladderAttempts: [],
    focusStepId: DEFAULT_LADDER_STEPS[0]?.id ?? null,
    journalEntries: [],
    weeklyItems: DEFAULT_WEEKLY_ITEMS.map((item) => ({ ...item })),
    weeklyItemsUpdatedAt: "",
    weeklyRecords: {},
    escapeLogs: [],
    safetyCheckIns: [],
    deletedSafetyCheckInIds: [],
  };
}

function clamp(value: unknown, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed)
    ? Math.min(max, Math.max(min, Math.round(parsed)))
    : min;
}

function validTimestamp(value: unknown, fallback: string): string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? value
    : fallback;
}

function normalizeAssessment(value: unknown): AbilityAssessment | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<AbilityAssessment>;
  if (typeof raw.id !== "string" || !raw.scores) return null;
  const scores = Object.fromEntries(
    GROWTH_ABILITIES.map(({ id }) => [id, clamp(raw.scores?.[id], 1, 10)])
  ) as AbilityAssessment["scores"];
  return {
    id: raw.id,
    assessedAt: validTimestamp(raw.assessedAt, new Date().toISOString()),
    scores,
  };
}

function normalizeStep(value: unknown, index: number): SocialLadderStep | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<SocialLadderStep>;
  if (typeof raw.id !== "string" || typeof raw.label !== "string") return null;
  return {
    id: raw.id,
    label: raw.label.trim() || `Step ${index + 1}`,
    description:
      typeof raw.description === "string" ? raw.description.trim() : "",
    order: clamp(raw.order ?? index + 1, 1, 100),
  };
}

function normalizeAttempt(value: unknown): SocialLadderAttempt | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<SocialLadderAttempt>;
  if (typeof raw.id !== "string" || typeof raw.stepId !== "string") return null;
  return {
    id: raw.id,
    stepId: raw.stepId,
    completedAt: validTimestamp(raw.completedAt, new Date().toISOString()),
    anxiety: clamp(raw.anxiety, 1, 5),
  };
}

function normalizeJournalEntry(value: unknown): GrowthJournalEntry | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<GrowthJournalEntry>;
  if (typeof raw.id !== "string" || typeof raw.fact !== "string") return null;
  const createdAt = validTimestamp(raw.createdAt, new Date().toISOString());
  return {
    id: raw.id,
    fact: raw.fact,
    feeling: typeof raw.feeling === "string" ? raw.feeling : "",
    automaticInterpretation:
      typeof raw.automaticInterpretation === "string"
        ? raw.automaticInterpretation
        : "",
    alternativeExplanations:
      typeof raw.alternativeExplanations === "string"
        ? raw.alternativeExplanations
        : "",
    nextAction: typeof raw.nextAction === "string" ? raw.nextAction : "",
    ladderAttemptId:
      typeof raw.ladderAttemptId === "string" ? raw.ladderAttemptId : null,
    createdAt,
    updatedAt: validTimestamp(raw.updatedAt, createdAt),
  };
}

function normalizeEscapeLog(value: unknown): EscapeLogEntry | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<EscapeLogEntry>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.emotion !== "string" ||
    typeof raw.avoidedTask !== "string"
  ) {
    return null;
  }
  return {
    id: raw.id,
    emotion: raw.emotion,
    avoidedTask: raw.avoidedTask,
    createdAt: validTimestamp(raw.createdAt, new Date().toISOString()),
  };
}

const PRESENT_DANGER_VALUES = new Set<PresentDanger>(["yes", "unsure", "no"]);

function normalizeSafetyCheckIn(value: unknown): SafetyCheckIn | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<SafetyCheckIn>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.situation !== "string" ||
    typeof raw.chosenAction !== "string"
  ) {
    return null;
  }
  const situation = raw.situation.trim();
  const chosenAction = raw.chosenAction.trim();
  if (!situation || !chosenAction) return null;
  return {
    id: raw.id,
    situation,
    bodyResponses: Array.isArray(raw.bodyResponses)
      ? raw.bodyResponses
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
      : [],
    bodyResponseNote:
      typeof raw.bodyResponseNote === "string"
        ? raw.bodyResponseNote.trim()
        : "",
    dangerNow:
      typeof raw.dangerNow === "string" &&
      PRESENT_DANGER_VALUES.has(raw.dangerNow as PresentDanger)
        ? (raw.dangerNow as PresentDanger)
        : "unsure",
    needs: Array.isArray(raw.needs)
      ? raw.needs
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
      : [],
    chosenAction,
    anxietyBefore: clamp(raw.anxietyBefore, 1, 5),
    anxietyAfter: clamp(raw.anxietyAfter, 1, 5),
    createdAt: validTimestamp(raw.createdAt, new Date().toISOString()),
  };
}

function normalizeWeeklyItem(
  value: unknown,
  index: number
): WeeklyPracticeItem | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<WeeklyPracticeItem>;
  if (typeof raw.id !== "string" || typeof raw.label !== "string") return null;
  return {
    id: raw.id,
    label: raw.label.trim() || `Weekly practice ${index + 1}`,
    target: clamp(raw.target, 1, 20),
    order: clamp(raw.order ?? index + 1, 1, 100),
  };
}

function normalizeWeeklyRecord(value: unknown): WeeklyPracticeRecord {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_WEEKLY_PRACTICE, counts: {} };
  }
  const raw = value as Partial<WeeklyPracticeRecord> & {
    proactiveInteractions?: unknown;
    groupActivities?: unknown;
    deeperConversation?: unknown;
    reviewSession?: unknown;
  };
  const counts: Record<string, number> =
    raw.counts && typeof raw.counts === "object"
      ? Object.fromEntries(
          Object.entries(raw.counts).map(([id, count]) => [
            id,
            clamp(count, 0, 99),
          ])
        )
      : {};

  // One-time migration from the original four fixed weekly fields.
  if ("proactiveInteractions" in raw) {
    counts["proactive-interactions"] = clamp(raw.proactiveInteractions, 0, 99);
  }
  if ("groupActivities" in raw) {
    counts["group-activities"] = clamp(raw.groupActivities, 0, 99);
  }
  if ("deeperConversation" in raw) {
    counts["deeper-conversation"] = clamp(raw.deeperConversation, 0, 99);
  }
  if ("reviewSession" in raw) {
    counts["review-session"] = raw.reviewSession === true ? 1 : 0;
  }

  return {
    counts,
  };
}

export function normalizeGrowthPractice(value: unknown): GrowthPracticeData {
  const defaults = createDefaultGrowthPractice();
  if (!value || typeof value !== "object") return defaults;
  const raw = value as Partial<GrowthPracticeData>;
  const normalizedSteps = (raw.ladderSteps ?? [])
    .map(normalizeStep)
    .filter((step): step is SocialLadderStep => step !== null)
    .sort((a, b) => a.order - b.order);
  const ladderSteps = Array.isArray(raw.ladderSteps)
    ? normalizedSteps
    : defaults.ladderSteps;
  const stepIds = new Set(ladderSteps.map((step) => step.id));
  const normalizedWeeklyItems = (raw.weeklyItems ?? [])
    .map(normalizeWeeklyItem)
    .filter((item): item is WeeklyPracticeItem => item !== null)
    .sort((a, b) => a.order - b.order);
  const weeklyItems = Array.isArray(raw.weeklyItems)
    ? normalizedWeeklyItems
    : defaults.weeklyItems;
  const weeklyRecords = Object.fromEntries(
    Object.entries(raw.weeklyRecords ?? {}).map(([key, record]) => [
      key,
      normalizeWeeklyRecord(record),
    ])
  );
  const deletedSafetyCheckInIds = Array.isArray(
    raw.deletedSafetyCheckInIds
  )
    ? raw.deletedSafetyCheckInIds.filter(
        (id): id is string => typeof id === "string"
      )
    : [];
  const deletedSafetyIds = new Set(deletedSafetyCheckInIds);
  const safetyCheckIns = (Array.isArray(raw.safetyCheckIns)
    ? raw.safetyCheckIns
    : []
  )
    .map(normalizeSafetyCheckIn)
    .filter(
      (item): item is SafetyCheckIn =>
        item !== null && !deletedSafetyIds.has(item.id)
    );

  return {
    abilityAssessments: (raw.abilityAssessments ?? [])
      .map(normalizeAssessment)
      .filter((item): item is AbilityAssessment => item !== null),
    ladderSteps,
    ladderUpdatedAt:
      typeof raw.ladderUpdatedAt === "string" &&
      !Number.isNaN(Date.parse(raw.ladderUpdatedAt))
        ? raw.ladderUpdatedAt
        : "",
    ladderAttempts: (raw.ladderAttempts ?? [])
      .map(normalizeAttempt)
      .filter((item): item is SocialLadderAttempt => item !== null),
    focusStepId:
      typeof raw.focusStepId === "string" && stepIds.has(raw.focusStepId)
        ? raw.focusStepId
        : ladderSteps[0]?.id ?? null,
    journalEntries: (raw.journalEntries ?? [])
      .map(normalizeJournalEntry)
      .filter((item): item is GrowthJournalEntry => item !== null),
    weeklyItems,
    weeklyItemsUpdatedAt:
      typeof raw.weeklyItemsUpdatedAt === "string" &&
      !Number.isNaN(Date.parse(raw.weeklyItemsUpdatedAt))
        ? raw.weeklyItemsUpdatedAt
        : "",
    weeklyRecords,
    escapeLogs: (raw.escapeLogs ?? [])
      .map(normalizeEscapeLog)
      .filter((item): item is EscapeLogEntry => item !== null),
    safetyCheckIns,
    deletedSafetyCheckInIds,
  };
}
