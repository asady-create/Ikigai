/**
 * AppData normalize + localStorage fallback.
 * IndexedDB (see persist.ts) is the primary client store.
 * /api/data is an optional desktop backup, not the live path.
 */

import type {
  AiReflection,
  ActivityDayRecord,
  AppData,
  BuildingProject,
  CurrentFocus,
  DailyActivity,
  DailyItemNotes,
  DayHabits,
  GrowthPracticeData,
  InsightIdea,
  Note,
  NoteTag,
  PurposeMap,
  Quote,
  ReadingBook,
  TimelineAreaDef,
  TimelineEvent,
} from "./types";
import { NOTE_TAGS } from "./types";
import { createEmptyMap, normalizeMap } from "./synthesis";
import { migrateHaveLackToSkills, skillsByStatus } from "./skills";
import { isNoteTag } from "./note-tags";
import { normalizeInsights } from "./insights";
import {
  DEFAULT_TIMELINE_AREAS,
  normalizeTimelineAreas,
  normalizeTimelineEvent,
} from "./timeline";
import {
  composeCatalogAliases,
  DEFAULT_ACTIVITIES,
  emptyChecks,
  isQuote,
  mergeBuildingData,
  mergeDailyItemNotes,
  mergeReadingData,
  mergeQuotes,
  normalizeActivityData,
  normalizeBuildingData,
  normalizeDailyItemNotes,
  normalizeDayHabits,
  normalizeHabitsLog,
  normalizeQuotes,
  normalizeReadingData,
  readLegacyVibeTrackHabits,
  readLegacyVibeTrackQuotes,
  SEED_QUOTES,
} from "./daily";
import {
  createDefaultGrowthPractice,
  DEFAULT_LADDER_STEPS,
  normalizeGrowthPractice,
} from "./growth-practice";
import { normalizeCurrentFocus } from "./current-focus";

const STORAGE_KEY = "ikigai:v2";
const SNAPSHOT_KEY = "ikigai:v2:snapshot";
const BACKUP_KEY = "ikigai:v2:backup";
const LEGACY_KEY = "ikigai:v1";
const VIBETRACK_MIGRATED_KEY = "ikigai:vibetrack-migrated";

const DEFAULT_DATA: AppData = {
  map: null,
  notes: [],
  insights: [],
  timeline: [],
  timelineAreas: DEFAULT_TIMELINE_AREAS.map((a) => ({ ...a })),
  quotes: SEED_QUOTES.map((q) => ({ ...q })),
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
  noteTags: [...NOTE_TAGS],
  revision: 0,
};

export function createDefaultAppData(): AppData {
  return structuredClone(DEFAULT_DATA);
}

function isBrowser() {
  return typeof window !== "undefined";
}

function normalizeNote(
  raw: Partial<Note> & { id: string; content: string }
): Note {
  const tags = Array.isArray(raw.tags)
    ? (raw.tags.filter((t) => isNoteTag(String(t))) as NoteTag[])
    : [];
  return {
    id: raw.id,
    content: raw.content ?? "",
    tags: NOTE_TAGS.filter((t) => tags.includes(t)),
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? raw.createdAt ?? new Date().toISOString(),
  };
}

export function normalizeAppData(raw: Partial<AppData> | null): AppData {
  if (!raw) return structuredClone(DEFAULT_DATA);
  const timelineAreas = normalizeTimelineAreas(raw.timelineAreas);
  const legacyHabits = normalizeHabitsLog(raw.habits);
  const reading = normalizeReadingData(
    raw.readingBooks,
    raw.readingLog,
    legacyHabits
  );
  const building = normalizeBuildingData(
    raw.buildingProjects,
    raw.buildingLog
  );
  const activityData = normalizeActivityData(
    raw.activities,
    raw.activitiesUpdatedAt,
    raw.activityLog,
    legacyHabits
  );
  const habits = Object.fromEntries(
    Object.entries(legacyHabits).map(([dateKey, day]) => [
      dateKey,
      { ...day, checks: emptyChecks(), readingBooks: "" },
    ])
  );
  return {
    ...structuredClone(DEFAULT_DATA),
    ...raw,
    map: raw.map ? normalizeMap(raw.map) : null,
    notes: (raw.notes ?? []).map((n) => normalizeNote(n)),
    insights: normalizeInsights(raw.insights),
    timelineAreas,
    timeline: (raw.timeline ?? []).map((e, i) =>
      normalizeTimelineEvent(
        e as TimelineEvent & { area?: string },
        timelineAreas,
        i
      )
    ),
    quotes: normalizeQuotes(raw.quotes),
    habits,
    activities: activityData.activities,
    activitiesUpdatedAt: activityData.activitiesUpdatedAt,
    activityLog: activityData.activityLog,
    readingBooks: reading.books,
    readingLog: reading.log,
    readingNotes: normalizeDailyItemNotes(
      raw.readingNotes,
      reading.log,
      reading.aliases
    ),
    buildingProjects: building.projects,
    buildingLog: building.log,
    buildingNotes: normalizeDailyItemNotes(
      raw.buildingNotes,
      building.log,
      building.aliases
    ),
    currentFocus: normalizeCurrentFocus(raw.currentFocus),
    aiReflection: normalizeAiReflection(raw.aiReflection),
    growthPractice: normalizeGrowthPractice(raw.growthPractice),
    noteTags: raw.noteTags ?? [...NOTE_TAGS],
    revision: raw.revision ?? 0,
  };
}

function normalizeAiReflection(raw: unknown): AiReflection | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<AiReflection>;
  if (typeof value.id !== "string" || typeof value.createdAt !== "string") {
    return null;
  }
  if (typeof value.mirror !== "string" || !Array.isArray(value.pursuits)) {
    return null;
  }
  const pursuits = value.pursuits
    .filter((p): p is NonNullable<typeof p> => Boolean(p && typeof p === "object"))
    .map((p) => {
      const item = p as Partial<AiReflection["pursuits"][number]>;
      return {
        id: typeof item.id === "string" ? item.id : `pursuit-${Math.random().toString(36).slice(2, 8)}`,
        title: typeof item.title === "string" ? item.title : "Untitled direction",
        summary: typeof item.summary === "string" ? item.summary : "",
        why: Array.isArray(item.why)
          ? item.why.filter((x): x is string => typeof x === "string")
          : [],
        intersections: Array.isArray(item.intersections)
          ? item.intersections.filter(
              (x): x is AiReflection["pursuits"][number]["intersections"][number] =>
                typeof x === "string"
            )
          : [],
        questions: Array.isArray(item.questions)
          ? item.questions.filter((x): x is string => typeof x === "string")
          : [],
      };
    });
  return {
    id: value.id,
    createdAt: value.createdAt,
    mirror: value.mirror,
    pursuits,
    tensions: Array.isArray(value.tensions)
      ? value.tensions.filter((t): t is string => typeof t === "string")
      : [],
    source:
      value.source === "openai" || value.source === "outsourced"
        ? value.source
        : "local",
  };
}

function parsePayload(raw: string): AppData | null {
  try {
    return normalizeAppData(JSON.parse(raw) as Partial<AppData>);
  } catch {
    return null;
  }
}

/** How much real content is in this payload — used to block empty overwrites. */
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
    score += (m.skillsHave?.length ?? 0) * 20;
    score += (m.skillsLack?.length ?? 0) * 20;
    score += (m.values?.length ?? 0) * 10;
    for (const sk of m.skills ?? []) {
      if (sk.evidence?.trim())
        score += Math.min(sk.evidence.trim().length, 80);
    }
    for (const sk of [...(m.skillsHave ?? []), ...(m.skillsLack ?? [])]) {
      if (sk.note?.trim()) score += Math.min(sk.note.trim().length, 80);
    }
  }
  for (const n of data.notes) {
    if (n.content?.trim()) score += Math.min(n.content.trim().length, 200);
  }
  score += data.insights.length * 15;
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

function migrateLegacy(): AppData | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      canvas?: {
        ikigai?: {
          love?: string;
          goodAt?: string;
          worldNeeds?: string;
          paidFor?: string;
        };
        visionStatement?: string;
      };
      reflections?: {
        id: string;
        content: string;
        createdAt: string;
        updatedAt: string;
      }[];
    };

    const map = createEmptyMap();
    const ik = parsed.canvas?.ikigai;
    if (ik) {
      map.want = ik.love ?? "";
      map.goodAt = ik.goodAt ?? "";
      map.offer = ik.worldNeeds ?? "";
      map.need = ik.worldNeeds ?? "";
      map.reward = ik.paidFor ?? "";
      if (ik.goodAt?.trim()) {
        map.skills = migrateHaveLackToSkills(
          ik.goodAt
            .split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((name, i) => ({
              id: `migrated-have-${i}`,
              name,
              note: "",
            })),
          [],
          map.want,
          map.offer
        );
      }
      map.synthesis = parsed.canvas?.visionStatement ?? "";
    }

    const notes: Note[] = (parsed.reflections ?? [])
      .filter((r) => r.content?.trim())
      .map((r) =>
        normalizeNote({
          id: r.id,
          content: r.content,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          tags: [],
        })
      );

    const data: AppData = {
      map: parsed.canvas ? map : null,
      notes,
      insights: [],
      timeline: [],
      timelineAreas: DEFAULT_TIMELINE_AREAS.map((a) => ({ ...a })),
      quotes: SEED_QUOTES.map((q) => ({ ...q })),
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
      noteTags: [...NOTE_TAGS],
      revision: 1,
    };
    saveAppDataLocal(data, { force: true });
    window.localStorage.removeItem(LEGACY_KEY);
    return data;
  } catch {
    return null;
  }
}

function quotesFromUnknown(raw: string | null): Quote[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return parsed.filter(isQuote);
    if (parsed && typeof parsed === "object") {
      const quotes = (parsed as { quotes?: unknown }).quotes;
      if (Array.isArray(quotes)) return quotes.filter(isQuote);
    }
  } catch {
    /* ignore */
  }
  return [];
}

/**
 * Union quotes from every local copy we still have.
 * A Skills-only save can win on total score while an older snapshot
 * still holds the full Daily library.
 */
function collectBrowserQuotes(): Quote[] {
  if (!isBrowser()) return [];
  let quotes: Quote[] = [];
  const localKeys = [STORAGE_KEY, SNAPSHOT_KEY, "vibetrack:quotes"];
  for (const key of localKeys) {
    try {
      quotes = mergeQuotes(
        quotes,
        quotesFromUnknown(window.localStorage.getItem(key))
      );
    } catch {
      /* ignore */
    }
  }
  try {
    quotes = mergeQuotes(
      quotes,
      quotesFromUnknown(window.sessionStorage.getItem(BACKUP_KEY))
    );
  } catch {
    /* ignore */
  }
  return quotes;
}

export function recoverBrowserQuotes(data: AppData): AppData {
  const recovered = collectBrowserQuotes();
  if (recovered.length === 0) return data;
  return {
    ...data,
    quotes: mergeQuotes(data.quotes ?? [], recovered),
  };
}

function readKey(key: string): AppData | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return parsePayload(raw);
  } catch {
    return null;
  }
}

/** Synchronous browser cache only. */
export function loadAppDataLocal(): AppData {
  if (!isBrowser()) return structuredClone(DEFAULT_DATA);

  const primary = readKey(STORAGE_KEY);
  const snapshot = readKey(SNAPSHOT_KEY);

  let loaded: AppData | null = null;

  if (primary && snapshot) {
    loaded =
      contentScore(snapshot) > contentScore(primary) ? snapshot : primary;
  } else if (primary && !isEffectivelyEmpty(primary)) {
    loaded = primary;
  } else if (snapshot && !isEffectivelyEmpty(snapshot)) {
    loaded = snapshot;
  } else if (primary) {
    loaded = primary;
  }

  if (!loaded) {
    try {
      const backup = window.sessionStorage.getItem(BACKUP_KEY);
      if (backup) {
        const parsed = parsePayload(backup);
        if (parsed && !isEffectivelyEmpty(parsed)) loaded = parsed;
      }
    } catch {
      /* ignore */
    }
  }

  if (!loaded) loaded = migrateLegacy() ?? structuredClone(DEFAULT_DATA);
  return recoverBrowserQuotes(loaded);
}

/** @deprecated use hydrateClientStore from persist.ts */
export function loadAppData(): AppData {
  return loadAppDataLocal();
}

export function saveAppDataLocal(
  data: AppData,
  opts: { force?: boolean } = {}
): boolean {
  if (!isBrowser()) return false;

  if (!opts.force) {
    const existing = readKey(STORAGE_KEY) ?? readKey(SNAPSHOT_KEY);
    if (
      existing &&
      !isEffectivelyEmpty(existing) &&
      isEffectivelyEmpty(data)
    ) {
      console.warn(
        "[ikigai] Blocked empty overwrite — your saved data was kept."
      );
      return false;
    }
  }

  const json = JSON.stringify(data);
  try {
    window.localStorage.setItem(STORAGE_KEY, json);
  } catch (err) {
    console.warn("[ikigai] localStorage write failed", err);
  }

  if (!isEffectivelyEmpty(data)) {
    try {
      window.localStorage.setItem(SNAPSHOT_KEY, json);
    } catch {
      /* ignore */
    }
  }

  try {
    window.sessionStorage.setItem(BACKUP_KEY, json);
  } catch {
    /* ignore */
  }
  return true;
}

function applyVibeTrackMigration(data: AppData): AppData {
  if (!isBrowser()) return data;
  try {
    if (window.localStorage.getItem(VIBETRACK_MIGRATED_KEY) === "1") {
      return data;
    }
  } catch {
    return data;
  }

  const legacyQuotes = readLegacyVibeTrackQuotes();
  const legacyHabits = readLegacyVibeTrackHabits();
  if (legacyQuotes.length === 0 && Object.keys(legacyHabits).length === 0) {
    try {
      window.localStorage.setItem(VIBETRACK_MIGRATED_KEY, "1");
    } catch {
      /* ignore */
    }
    return data;
  }

  const next: AppData = {
    ...data,
    quotes: mergeQuotes(data.quotes, legacyQuotes),
    habits: { ...legacyHabits, ...data.habits },
  };
  const normalizedNext = normalizeAppData(next);

  try {
    window.localStorage.setItem(VIBETRACK_MIGRATED_KEY, "1");
  } catch {
    /* ignore */
  }
  saveAppDataLocal(normalizedNext, { force: true });
  return normalizedNext;
}

export function hasBrowserStore(): boolean {
  if (!isBrowser()) return false;
  try {
    if (window.localStorage.getItem(STORAGE_KEY)) return true;
    if (window.localStorage.getItem(SNAPSHOT_KEY)) return true;
    if (window.localStorage.getItem(LEGACY_KEY)) return true;
  } catch {
    /* ignore */
  }
  try {
    if (window.sessionStorage.getItem(BACKUP_KEY)) return true;
  } catch {
    /* ignore */
  }
  return false;
}

/** Existing localStorage / session / legacy payload, or null if none. */
export function readExistingBrowserStore(): AppData | null {
  if (!hasBrowserStore()) return null;
  return recoverBrowserQuotes(applyVibeTrackMigration(loadAppDataLocal()));
}

export function applyMap(data: AppData, map: PurposeMap): AppData {
  return {
    ...data,
    map: normalizeMap({ ...map, updatedAt: new Date().toISOString() }),
  };
}

export function applyNote(data: AppData, note: Note): AppData {
  const normalized = normalizeNote(note);
  const notes = [...data.notes];
  const idx = notes.findIndex((n) => n.id === normalized.id);
  if (idx === -1) notes.push(normalized);
  else notes[idx] = normalized;
  return { ...data, notes };
}

export function applyDeleteNote(data: AppData, id: string): AppData {
  return { ...data, notes: data.notes.filter((n) => n.id !== id) };
}

export function applyInsights(
  data: AppData,
  insights: InsightIdea[]
): AppData {
  return { ...data, insights: normalizeInsights(insights) };
}

export function applyTimeline(
  data: AppData,
  timeline: TimelineEvent[]
): AppData {
  const areas = normalizeTimelineAreas(data.timelineAreas);
  return {
    ...data,
    timelineAreas: areas,
    timeline: timeline.map((e, i) => normalizeTimelineEvent(e, areas, i)),
  };
}

export function applyTimelineAreas(
  data: AppData,
  areas: TimelineAreaDef[]
): AppData {
  const nextAreas = normalizeTimelineAreas(areas);
  const ids = new Set(nextAreas.map((a) => a.id));
  const fallback = nextAreas[0]?.id ?? "other";
  return {
    ...data,
    timelineAreas: nextAreas,
    timeline: (data.timeline ?? []).map((e, i) =>
      normalizeTimelineEvent(
        { ...e, areaId: ids.has(e.areaId) ? e.areaId : fallback },
        nextAreas,
        i
      )
    ),
  };
}

export function applyQuotes(data: AppData, quotes: Quote[]): AppData {
  return { ...data, quotes: normalizeQuotes(quotes) };
}

export function applyDayHabits(
  data: AppData,
  dateKey: string,
  day: DayHabits
): AppData {
  return {
    ...data,
    habits: {
      ...normalizeHabitsLog(data.habits),
      [dateKey]: normalizeDayHabits(day),
    },
  };
}

export function applyActivityData(
  data: AppData,
  activities: DailyActivity[],
  activitiesUpdatedAt: string,
  activityLog: Record<string, ActivityDayRecord>
): AppData {
  const normalized = normalizeActivityData(
    activities,
    activitiesUpdatedAt,
    activityLog,
    data.habits
  );
  return {
    ...data,
    activities: normalized.activities,
    activitiesUpdatedAt: normalized.activitiesUpdatedAt,
    activityLog: normalized.activityLog,
  };
}

export function applyReadingData(
  data: AppData,
  readingBooks: ReadingBook[],
  readingLog: Record<string, string[]>,
  readingNotes: DailyItemNotes
): AppData {
  const normalized = normalizeReadingData(
    readingBooks,
    readingLog,
    data.habits
  );
  const merged = mergeReadingData(
    data.readingBooks,
    data.readingLog,
    normalized.books,
    normalized.log
  );
  const currentNotes = normalizeDailyItemNotes(
    data.readingNotes,
    merged.log,
    merged.aliases
  );
  const incomingNotes = normalizeDailyItemNotes(
    readingNotes,
    merged.log,
    composeCatalogAliases(normalized.aliases, merged.aliases)
  );
  return {
    ...data,
    readingBooks: merged.books,
    readingLog: merged.log,
    readingNotes: mergeDailyItemNotes(
      currentNotes,
      incomingNotes,
      merged.log
    ),
  };
}

export function applyBuildingData(
  data: AppData,
  buildingProjects: BuildingProject[],
  buildingLog: Record<string, string[]>,
  buildingNotes: DailyItemNotes
): AppData {
  const normalized = normalizeBuildingData(buildingProjects, buildingLog);
  const merged = mergeBuildingData(
    data.buildingProjects,
    data.buildingLog,
    normalized.projects,
    normalized.log
  );
  const currentNotes = normalizeDailyItemNotes(
    data.buildingNotes,
    merged.log,
    merged.aliases
  );
  const incomingNotes = normalizeDailyItemNotes(
    buildingNotes,
    merged.log,
    composeCatalogAliases(normalized.aliases, merged.aliases)
  );
  return {
    ...data,
    buildingProjects: merged.projects,
    buildingLog: merged.log,
    buildingNotes: mergeDailyItemNotes(
      currentNotes,
      incomingNotes,
      merged.log
    ),
  };
}

export function applyCurrentFocus(
  data: AppData,
  focus: CurrentFocus
): AppData {
  return { ...data, currentFocus: normalizeCurrentFocus(focus) };
}

export function applyAiReflection(
  data: AppData,
  reflection: AiReflection | null
): AppData {
  return { ...data, aiReflection: reflection };
}

export function applyGrowthPractice(
  data: AppData,
  growthPractice: GrowthPracticeData
): AppData {
  return {
    ...data,
    growthPractice: normalizeGrowthPractice(growthPractice),
  };
}

export function exportMapMarkdown(data: AppData): string {
  const { map, notes, insights, timeline } = data;
  const lines = [
    "# Ikigai 2.0",
    "",
    `_Exported ${new Date().toLocaleString()}_`,
    "",
  ];

  if (map) {
    lines.push("## What you love", "", map.want || "—", "");
    lines.push("## What you’re good at", "", map.goodAt || "—", "");
    lines.push("## What the world needs", "", map.need || "—", "");
    lines.push("## What you can be paid for", "", map.reward || "—", "");
    lines.push("## What I deliver", "", map.offer || "—", "");
    lines.push("## Values", "");
    if (!map.values?.length) lines.push("—", "");
    else {
      for (const v of map.values) lines.push(`- ${v}`);
      lines.push("");
    }
    lines.push("## Asset portfolio", "");
    const assets = skillsByStatus(map.skills ?? [], "asset");
    if (assets.length === 0) lines.push("—", "");
    else {
      for (const s of assets) {
        lines.push(
          `- ${s.name} [${s.type}] P${s.proficiency}/D${s.demand}` +
            (s.evidence ? ` — ${s.evidence}` : "") +
            (s.targetDirection ? ` (→ ${s.targetDirection})` : "")
        );
      }
      lines.push("");
    }
    lines.push("## Development gaps", "");
    const gaps = skillsByStatus(map.skills ?? [], "gap");
    if (gaps.length === 0) lines.push("—", "");
    else {
      for (const s of gaps) {
        lines.push(
          `- ${s.name} [${s.type}] P${s.proficiency}/D${s.demand}` +
            (s.evidence ? ` — ${s.evidence}` : "") +
            (s.targetDirection ? ` (→ ${s.targetDirection})` : "")
        );
      }
      lines.push("");
    }
    const developing = skillsByStatus(map.skills ?? [], "developing");
    if (developing.length > 0) {
      lines.push("## Developing", "");
      for (const s of developing) {
        lines.push(
          `- ${s.name} [${s.type}] P${s.proficiency}/D${s.demand}` +
            (s.evidence ? ` — ${s.evidence}` : "") +
            (s.targetDirection ? ` (→ ${s.targetDirection})` : "")
        );
      }
      lines.push("");
    }
    if (map.synthesis.trim()) {
      lines.push("## Synthesis", "", map.synthesis, "");
    }
  }

  if (insights.length > 0) {
    lines.push("## Insights", "");
    for (const idea of insights) {
      lines.push(`- [${idea.connectionId}] ${idea.text}`);
    }
    lines.push("");
  }

  if (notes.length > 0) {
    lines.push("## Notes", "");
    for (const n of notes) {
      const tagStr =
        n.tags.length > 0 ? ` · ${n.tags.map((t) => `#${t}`).join(" ")}` : "";
      lines.push(
        `### ${new Date(n.createdAt).toLocaleString()}${tagStr}`,
        "",
        n.content,
        ""
      );
    }
  }

  if ((timeline ?? []).length > 0) {
    const areas = data.timelineAreas ?? [];
    lines.push("## Timeline", "");
    for (const e of [...timeline].sort((a, b) => a.order - b.order)) {
      const label =
        areas.find((a) => a.id === e.areaId)?.label ?? e.areaId;
      const when = e.date ?? "date unknown";
      lines.push(
        `- ${when} · [${label}] ${e.title}${e.note ? ` — ${e.note}` : ""}`
      ); // date may be YYYY-MM or YYYY-MM-DD
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function downloadMarkdown(
  data: AppData,
  filename = "ikigai.md"
): void {
  if (!isBrowser()) return;
  const md = exportMapMarkdown(data);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function clearBrowserStore(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.localStorage.removeItem(SNAPSHOT_KEY);
  window.localStorage.removeItem(LEGACY_KEY);
  try {
    window.sessionStorage.removeItem(BACKUP_KEY);
  } catch {
    /* ignore */
  }
}
