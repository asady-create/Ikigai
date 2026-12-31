/**
 * Pure data-safety helpers (browser + server).
 * Goal: npm run dev / reload / stale tabs must never wipe saved content.
 */

import type {
  AiReflection,
  ActivityDayRecord,
  AppData,
  DailyActivity,
  DayHabits,
  GrowthPracticeData,
  PurposeMap,
  TimelineAreaDef,
  TimelineEvent,
} from "./types";
import { DEFAULT_NOTE_TAGS } from "./types";
import { DEFAULT_TIMELINE_AREAS, normalizeTimelineAreas } from "./timeline";
import { normalizeNoteTags } from "./note-tags";
import { DEFAULT_ACTIVITIES, mergeDailyItemNotes } from "./daily";
import { newestCurrentFocus } from "./current-focus";
import {
  createDefaultGrowthPractice,
  DEFAULT_LADDER_STEPS,
  normalizeGrowthPractice,
} from "./growth-practice";

export const EMPTY_APP_DATA: AppData = {
  map: null,
  notes: [],
  insights: [],
  timeline: [],
  timelineAreas: DEFAULT_TIMELINE_AREAS.map((a) => ({ ...a })),
  quotes: [],
  habits: {},
  activities: DEFAULT_ACTIVITIES.map((item) => ({ ...item })),
  activitiesUpdatedAt: "",
  activityLog: {},
  readingBooks: [],
  readingLog: {},
  readingNotes: {},
  buildingProjects: [],
  buildingLog: {},
  buildingNotes: {},
  currentFocus: null,
  aiReflection: null,
  growthPractice: createDefaultGrowthPractice(),
  noteTags: [...DEFAULT_NOTE_TAGS],
  revision: 0,
};

export function contentScore(data: AppData): number {
  let score = 0;
  const m = data.map;
  if (m) {
    for (const s of [
      m.want,
      m.goodAt,
      m.need,
      m.reward,
      m.offer,
      m.synthesis,
    ]) {
      if (s?.trim()) score += Math.min(s.trim().length, 200);
    }
    score += (m.skills?.length ?? 0) * 20;
    score += (m.values?.length ?? 0) * 10;
    for (const sk of m.skills ?? []) {
      if (sk.evidence?.trim())
        score += Math.min(sk.evidence.trim().length, 80);
    }
  }
  for (const n of data.notes ?? []) {
    if (n.content?.trim()) score += Math.min(n.content.trim().length, 200);
  }
  score += (data.insights ?? []).length * 15;
  for (const e of data.timeline ?? []) {
    if (e.title?.trim()) score += Math.min(e.title.trim().length, 80) + 10;
  }
  for (const q of data.quotes ?? []) {
    if (q.text?.trim()) score += Math.min(q.text.trim().length, 120) + 5;
  }
  score += Object.keys(data.habits ?? {}).length * 8;
  score += Object.keys(data.activityLog ?? {}).length * 6;
  if (data.activitiesUpdatedAt) score += 2;
  score += (data.readingBooks?.length ?? 0) * 8;
  score += Object.keys(data.readingLog ?? {}).length * 4;
  score += Object.keys(data.readingNotes ?? {}).length * 2;
  score += (data.buildingProjects?.length ?? 0) * 8;
  score += Object.keys(data.buildingLog ?? {}).length * 4;
  score += Object.keys(data.buildingNotes ?? {}).length * 2;
  if (data.currentFocus?.title) {
    score += Math.min(data.currentFocus.title.length, 100) + 20;
  }
  if (data.aiReflection?.mirror?.trim()) {
    score += Math.min(data.aiReflection.mirror.trim().length, 160) + 20;
    score += (data.aiReflection.pursuits?.length ?? 0) * 12;
  }
  const growth = data.growthPractice;
  score += (growth?.abilityAssessments?.length ?? 0) * 16;
  score += (growth?.ladderAttempts?.length ?? 0) * 8;
  score += (growth?.journalEntries?.length ?? 0) * 16;
  score += Object.keys(growth?.weeklyRecords ?? {}).length * 6;
  score += (growth?.escapeLogs?.length ?? 0) * 8;
  score += (growth?.safetyCheckIns?.length ?? 0) * 16;
  score += (growth?.deletedSafetyCheckInIds?.length ?? 0);
  if (
    growth?.focusStepId &&
    growth.focusStepId !== DEFAULT_LADDER_STEPS[0]?.id
  ) {
    score += 2;
  }
  if (growth?.ladderUpdatedAt) score += 2;
  if (growth?.weeklyItemsUpdatedAt) score += 2;
  return score;
}

export function isEffectivelyEmpty(data: AppData): boolean {
  return contentScore(data) === 0;
}

function mapScore(m: PurposeMap | null | undefined): number {
  if (!m) return 0;
  return contentScore({ ...EMPTY_APP_DATA, map: m });
}

function eventWeight(e: TimelineEvent): number {
  return e.title?.trim() ? Math.min(e.title.trim().length, 80) + 10 : 0;
}

function preferByTime<T extends { updatedAt?: string; createdAt?: string }>(
  a: T,
  b: T
): T {
  const ta = Date.parse(a.updatedAt || a.createdAt || "") || 0;
  const tb = Date.parse(b.updatedAt || b.createdAt || "") || 0;
  return tb >= ta ? b : a;
}

function unionById<T extends { id: string }>(
  left: T[],
  right: T[],
  prefer: (a: T, b: T) => T
): T[] {
  const map = new Map<string, T>();
  for (const item of left) map.set(item.id, item);
  for (const item of right) {
    const prev = map.get(item.id);
    map.set(item.id, prev ? prefer(prev, item) : item);
  }
  return [...map.values()];
}

function pickAreas(
  a: TimelineAreaDef[] | undefined,
  b: TimelineAreaDef[] | undefined
): TimelineAreaDef[] {
  const areasA = normalizeTimelineAreas(a);
  const areasB = normalizeTimelineAreas(b);
  const customized = (areas: TimelineAreaDef[]) =>
    areas.length !== DEFAULT_TIMELINE_AREAS.length ||
    areas.some((x, i) => x.label !== DEFAULT_TIMELINE_AREAS[i]?.label);
  if (customized(areasA)) return areasA;
  if (customized(areasB)) return areasB;
  return areasA;
}

function pickNoteTags(
  a: string[] | undefined,
  b: string[] | undefined
): string[] {
  return normalizeNoteTags([...(a ?? []), ...(b ?? [])]);
}

function pickActivities(
  a: Pick<AppData, "activities" | "activitiesUpdatedAt">,
  b: Pick<AppData, "activities" | "activitiesUpdatedAt">
): { activities: DailyActivity[]; activitiesUpdatedAt: string } {
  const timeA = Date.parse(a.activitiesUpdatedAt) || 0;
  const timeB = Date.parse(b.activitiesUpdatedAt) || 0;
  if (timeA !== timeB) {
    return timeB > timeA
      ? {
          activities: b.activities,
          activitiesUpdatedAt: b.activitiesUpdatedAt,
        }
      : {
          activities: a.activities,
          activitiesUpdatedAt: a.activitiesUpdatedAt,
        };
  }
  return {
    activities: unionById(
      a.activities ?? [],
      b.activities ?? [],
      (_left, right) => right
    ).sort((x, y) => x.order - y.order),
    activitiesUpdatedAt: b.activitiesUpdatedAt || a.activitiesUpdatedAt,
  };
}

function mergeActivityLog(
  a: Record<string, ActivityDayRecord> | undefined,
  b: Record<string, ActivityDayRecord> | undefined
): Record<string, ActivityDayRecord> {
  const dates = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  return Object.fromEntries(
    [...dates].map((dateKey) => {
      const left = a?.[dateKey];
      const right = b?.[dateKey];
      if (!left) return [dateKey, right as ActivityDayRecord];
      if (!right) return [dateKey, left];
      const leftTime = Date.parse(left.updatedAt) || 0;
      const rightTime = Date.parse(right.updatedAt) || 0;
      return [dateKey, rightTime >= leftTime ? right : left];
    })
  );
}

/** Union merge — never drops items that exist on only one side. */
export function mergeAppData(a: AppData, b: AppData): AppData {
  const map = mapScore(a.map) >= mapScore(b.map) ? a.map : b.map;
  const notes = unionById(a.notes ?? [], b.notes ?? [], preferByTime);
  const insights = unionById(
    a.insights ?? [],
    b.insights ?? [],
    preferByTime
  );
  const timeline = unionById(
    a.timeline ?? [],
    b.timeline ?? [],
    (x, y) => {
      const wx = eventWeight(x);
      const wy = eventWeight(y);
      if (wy !== wx) return wy > wx ? y : x;
      return preferByTime(x, y);
    }
  );
  const revision = Math.max(a.revision ?? 0, b.revision ?? 0);
  const activityData = pickActivities(a, b);
  const readingLog = mergeReadingLog(a.readingLog, b.readingLog);
  const buildingLog = mergeReadingLog(a.buildingLog, b.buildingLog);

  return {
    map: map ?? null,
    notes,
    insights,
    timeline,
    timelineAreas: pickAreas(a.timelineAreas, b.timelineAreas),
    quotes: unionById(a.quotes ?? [], b.quotes ?? [], preferByTime),
    habits: mergeHabits(a.habits, b.habits),
    activities: activityData.activities,
    activitiesUpdatedAt: activityData.activitiesUpdatedAt,
    activityLog: mergeActivityLog(a.activityLog, b.activityLog),
    readingBooks: unionById(
      a.readingBooks ?? [],
      b.readingBooks ?? [],
      preferByTime
    ),
    readingLog,
    readingNotes: mergeDailyItemNotes(
      a.readingNotes ?? {},
      b.readingNotes ?? {},
      readingLog
    ),
    buildingProjects: unionById(
      a.buildingProjects ?? [],
      b.buildingProjects ?? [],
      preferByTime
    ),
    buildingLog,
    buildingNotes: mergeDailyItemNotes(
      a.buildingNotes ?? {},
      b.buildingNotes ?? {},
      buildingLog
    ),
    currentFocus: newestCurrentFocus(a.currentFocus, b.currentFocus),
    aiReflection: pickAiReflection(a.aiReflection, b.aiReflection),
    growthPractice: mergeGrowthPractice(a.growthPractice, b.growthPractice),
    noteTags: pickNoteTags(a.noteTags, b.noteTags),
    revision,
  };
}

function mergeGrowthPractice(
  a: GrowthPracticeData | undefined,
  b: GrowthPracticeData | undefined
): GrowthPracticeData {
  const left = normalizeGrowthPractice(a);
  const right = normalizeGrowthPractice(b);
  const ladderTimeLeft = Date.parse(left.ladderUpdatedAt) || 0;
  const ladderTimeRight = Date.parse(right.ladderUpdatedAt) || 0;
  const ladderSteps =
    ladderTimeLeft === ladderTimeRight
      ? unionById(
          left.ladderSteps,
          right.ladderSteps,
          (_x, y) => y
        ).sort((x, y) => x.order - y.order)
      : ladderTimeRight > ladderTimeLeft
        ? right.ladderSteps
        : left.ladderSteps;
  const weeklyTimeLeft = Date.parse(left.weeklyItemsUpdatedAt) || 0;
  const weeklyTimeRight = Date.parse(right.weeklyItemsUpdatedAt) || 0;
  const weeklyItems =
    weeklyTimeLeft === weeklyTimeRight
      ? unionById(
          left.weeklyItems,
          right.weeklyItems,
          (_x, y) => y
        ).sort((x, y) => x.order - y.order)
      : weeklyTimeRight > weeklyTimeLeft
        ? right.weeklyItems
        : left.weeklyItems;
  const stepIds = new Set(ladderSteps.map((step) => step.id));
  const requestedFocus =
    ladderTimeRight > ladderTimeLeft
      ? right.focusStepId
      : ladderTimeLeft > ladderTimeRight
        ? left.focusStepId
        : b?.focusStepId ??
          a?.focusStepId ??
          right.focusStepId ??
          left.focusStepId;
  const weekKeys = new Set([
    ...Object.keys(left.weeklyRecords),
    ...Object.keys(right.weeklyRecords),
  ]);
  const weeklyRecords = Object.fromEntries(
    [...weekKeys].map((key) => [
      key,
      {
        counts: {
          ...(left.weeklyRecords[key]?.counts ?? {}),
          ...(right.weeklyRecords[key]?.counts ?? {}),
        },
      },
    ])
  );
  const deletedSafetyCheckInIds = [
    ...new Set([
      ...left.deletedSafetyCheckInIds,
      ...right.deletedSafetyCheckInIds,
    ]),
  ];
  const deletedSafetyIds = new Set(deletedSafetyCheckInIds);
  const safetyCheckIns = unionById(
    left.safetyCheckIns,
    right.safetyCheckIns,
    (_x, y) => y
  ).filter((entry) => !deletedSafetyIds.has(entry.id));

  return {
    abilityAssessments: unionById(
      left.abilityAssessments,
      right.abilityAssessments,
      (x, y) =>
        Date.parse(y.assessedAt) >= Date.parse(x.assessedAt) ? y : x
    ),
    ladderSteps,
    ladderUpdatedAt:
      ladderTimeRight >= ladderTimeLeft
        ? right.ladderUpdatedAt
        : left.ladderUpdatedAt,
    ladderAttempts: unionById(
      left.ladderAttempts,
      right.ladderAttempts,
      (x, y) =>
        Date.parse(y.completedAt) >= Date.parse(x.completedAt) ? y : x
    ),
    focusStepId:
      requestedFocus && stepIds.has(requestedFocus)
        ? requestedFocus
        : ladderSteps[0]?.id ?? null,
    journalEntries: unionById(
      left.journalEntries,
      right.journalEntries,
      preferByTime
    ),
    weeklyItems,
    weeklyItemsUpdatedAt:
      weeklyTimeRight >= weeklyTimeLeft
        ? right.weeklyItemsUpdatedAt
        : left.weeklyItemsUpdatedAt,
    weeklyRecords,
    escapeLogs: unionById(
      left.escapeLogs,
      right.escapeLogs,
      preferByTime
    ),
    safetyCheckIns,
    deletedSafetyCheckInIds,
  };
}

function mergeHabits(
  a: Record<string, DayHabits> | undefined,
  b: Record<string, DayHabits> | undefined
): Record<string, DayHabits> {
  return { ...(a ?? {}), ...(b ?? {}) };
}

function mergeReadingLog(
  a: Record<string, string[]> | undefined,
  b: Record<string, string[]> | undefined
): Record<string, string[]> {
  const dates = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  return Object.fromEntries(
    [...dates].map((dateKey) => [
      dateKey,
      [...new Set([...(a?.[dateKey] ?? []), ...(b?.[dateKey] ?? [])])],
    ])
  );
}

function pickAiReflection(
  a: AiReflection | null | undefined,
  b: AiReflection | null | undefined
): AiReflection | null {
  if (!a) return b ?? null;
  if (!b) return a;
  const ta = Date.parse(a.createdAt) || 0;
  const tb = Date.parse(b.createdAt) || 0;
  return tb >= ta ? b : a;
}

/**
 * Protect existing disk/local data from a destructive incoming payload.
 * - Never replace a non-empty collection with []
 * - Never replace a rich map with null/empty
 * - If incoming revision is behind, merge instead of replace
 */
export function protectAgainstLoss(
  existing: AppData | null | undefined,
  incoming: AppData
): { data: AppData; protected: boolean; reason?: string } {
  if (!existing || isEffectivelyEmpty(existing)) {
    return { data: incoming, protected: false };
  }

  if (isEffectivelyEmpty(incoming)) {
    return {
      data: existing,
      protected: true,
      reason: "empty_overwrite_blocked",
    };
  }

  const existingRev = existing.revision ?? 0;
  const incomingRev = incoming.revision ?? 0;
  /** Only a newer revision may clear a collection to []. */
  const mayClearCollections = incomingRev > existingRev;

  // Stale writer (old tab / pre-hydrate) — merge, never replace
  if (incomingRev < existingRev) {
    return {
      data: {
        ...mergeAppData(existing, incoming),
        revision: existingRev,
      },
      protected: true,
      reason: "stale_revision_merged",
    };
  }

  let protectedWrite = false;
  const reasons: string[] = [];

  const map =
    mapScore(incoming.map) === 0 &&
    mapScore(existing.map) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true), reasons.push("map"), existing.map)
      : incoming.map ?? (mapScore(existing.map) > 0 ? existing.map : null);

  const notes =
    (incoming.notes?.length ?? 0) === 0 &&
    (existing.notes?.length ?? 0) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true), reasons.push("notes"), existing.notes)
      : incoming.notes;

  const insights =
    (incoming.insights?.length ?? 0) === 0 &&
    (existing.insights?.length ?? 0) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("insights"),
        existing.insights)
      : incoming.insights;

  const timeline =
    (incoming.timeline?.length ?? 0) === 0 &&
    (existing.timeline?.length ?? 0) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("timeline"),
        existing.timeline)
      : incoming.timeline;

  const timelineAreas =
    incoming.timelineAreas?.length
      ? incoming.timelineAreas
      : existing.timelineAreas;

  // If overall score dropped sharply while revision didn't advance much,
  // merge as a safety net (catches partial wipes that aren't full empties).
  const quotes =
    (incoming.quotes?.length ?? 0) === 0 &&
    (existing.quotes?.length ?? 0) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true), reasons.push("quotes"), existing.quotes)
      : incoming.quotes;

  const habits =
    Object.keys(incoming.habits ?? {}).length === 0 &&
    Object.keys(existing.habits ?? {}).length > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true), reasons.push("habits"), existing.habits)
      : incoming.habits;

  const readingBooks =
    (incoming.readingBooks?.length ?? 0) === 0 &&
    (existing.readingBooks?.length ?? 0) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("readingBooks"),
        existing.readingBooks)
      : incoming.readingBooks;

  const readingLog =
    Object.keys(incoming.readingLog ?? {}).length === 0 &&
    Object.keys(existing.readingLog ?? {}).length > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("readingLog"),
        existing.readingLog)
      : mergeReadingLog(existing.readingLog, incoming.readingLog);
  const buildingProjects =
    (incoming.buildingProjects?.length ?? 0) === 0 &&
    (existing.buildingProjects?.length ?? 0) > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("buildingProjects"),
        existing.buildingProjects)
      : incoming.buildingProjects;
  const buildingLog =
    Object.keys(incoming.buildingLog ?? {}).length === 0 &&
    Object.keys(existing.buildingLog ?? {}).length > 0 &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("buildingLog"),
        existing.buildingLog)
      : mergeReadingLog(existing.buildingLog, incoming.buildingLog);
  const readingNotes = mergeDailyItemNotes(
    existing.readingNotes ?? {},
    incoming.readingNotes ?? {},
    readingLog
  );
  const buildingNotes = mergeDailyItemNotes(
    existing.buildingNotes ?? {},
    incoming.buildingNotes ?? {},
    buildingLog
  );
  const activityData = pickActivities(existing, incoming);
  const activityLog = mergeActivityLog(
    existing.activityLog,
    incoming.activityLog
  );

  const aiReflection =
    !incoming.aiReflection &&
    existing.aiReflection &&
    !mayClearCollections
      ? ((protectedWrite = true),
        reasons.push("aiReflection"),
        existing.aiReflection)
      : incoming.aiReflection ?? existing.aiReflection ?? null;

  const candidate: AppData = {
    map: map ?? null,
    notes: notes ?? [],
    insights: insights ?? [],
    timeline: timeline ?? [],
    timelineAreas: timelineAreas ?? existing.timelineAreas,
    quotes: quotes ?? existing.quotes ?? [],
    habits: habits ?? existing.habits ?? {},
    activities: activityData.activities,
    activitiesUpdatedAt: activityData.activitiesUpdatedAt,
    activityLog,
    readingBooks: readingBooks ?? existing.readingBooks ?? [],
    readingLog: readingLog ?? existing.readingLog ?? {},
    readingNotes,
    buildingProjects:
      buildingProjects ?? existing.buildingProjects ?? [],
    buildingLog: buildingLog ?? existing.buildingLog ?? {},
    buildingNotes,
    currentFocus: newestCurrentFocus(
      existing.currentFocus,
      incoming.currentFocus
    ),
    aiReflection,
    growthPractice: mergeGrowthPractice(
      existing.growthPractice,
      incoming.growthPractice
    ),
    noteTags: normalizeNoteTags([
      ...(incoming.noteTags ?? []),
      ...(existing.noteTags ?? []),
    ]),
    revision: Math.max(existingRev, incomingRev),
  };

  if (contentScore(candidate) < contentScore(existing) * 0.5) {
    return {
      data: {
        ...mergeAppData(existing, candidate),
        revision: Math.max(existingRev, incomingRev),
      },
      protected: true,
      reason: "score_drop_merged",
    };
  }

  return {
    data: candidate,
    protected: protectedWrite,
    reason: protectedWrite ? `kept:${reasons.join(",")}` : undefined,
  };
}

export function bumpRevision(data: AppData): AppData {
  return { ...data, revision: (data.revision ?? 0) + 1 };
}
