import type {
  ActivityCategory,
  ActivityDayRecord,
  ActivityKind,
  BuildingProject,
  DailyActivity,
  DailyItemNote,
  DailyItemNotes,
  DayHabits,
  HabitId,
  Quote,
  ReadingBook,
} from "./types";
import { currentWeekKey } from "./growth-practice";

export type HabitCategory = ActivityCategory;

export const HABIT_CATEGORIES = [
  { id: "body", label: "Body" },
  { id: "mind", label: "Mind" },
  { id: "soul", label: "Soul" },
] as const satisfies ReadonlyArray<{ id: HabitCategory; label: string }>;

export const DEFAULT_ACTIVITIES: DailyActivity[] = [
  { id: "gym", label: "Gym", category: "body", order: 1 },
  { id: "running", label: "Running", category: "body", order: 2 },
  { id: "cycling", label: "Cycling", category: "body", order: 3 },
  { id: "swimming", label: "Swimming", category: "body", order: 4 },
  { id: "squash", label: "Squash", category: "body", order: 5 },
  {
    id: "reading",
    label: "Reading",
    category: "mind",
    kind: "reading",
    order: 6,
  },
  { id: "learning", label: "Learning", category: "mind", order: 7 },
  {
    id: "building",
    label: "Building",
    category: "mind",
    kind: "building",
    order: 8,
  },
  { id: "investing", label: "Investing", category: "mind", order: 9 },
  { id: "meditation", label: "Meditation", category: "soul", order: 10 },
  { id: "praying", label: "Praying", category: "soul", order: 11 },
];

/** @deprecated Use AppData.activities. */
export const HABITS = DEFAULT_ACTIVITIES;

export function habitsInCategory(category: HabitCategory) {
  return HABITS.filter((habit) => habit.category === category);
}

export const SEED_QUOTES: Quote[] = [
  {
    id: "seed-1",
    text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    author: "Aristotle",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "seed-2",
    text: "The secret of getting ahead is getting started.",
    author: "Mark Twain",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "seed-3",
    text: "Small disciplines repeated with consistency every day lead to great achievements.",
    author: "John C. Maxwell",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export function emptyChecks(): Record<HabitId, boolean> {
  return {
    gym: false,
    running: false,
    cycling: false,
    swimming: false,
    squash: false,
    meditation: false,
    reading: false,
    learning: false,
    building: false,
    investing: false,
    praying: false,
  };
}

export function emptyDayHabits(): DayHabits {
  return {
    checks: emptyChecks(),
    readingBooks: "",
    featuredQuoteId: null,
  };
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isActivityCategory(value: unknown): value is ActivityCategory {
  return value === "body" || value === "mind" || value === "soul";
}

function activityKind(value: unknown, id: string): ActivityKind | undefined {
  if (value === "reading" || value === "building") return value;
  if (id === "reading" || id === "building") return id;
  return undefined;
}

function normalizeActivity(
  value: unknown,
  index: number
): DailyActivity | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<DailyActivity>;
  if (typeof raw.id !== "string" || typeof raw.label !== "string") return null;
  const order = Number(raw.order);
  return {
    id: raw.id,
    label: raw.label.trim() || `Activity ${index + 1}`,
    category: isActivityCategory(raw.category) ? raw.category : "mind",
    kind: activityKind(raw.kind, raw.id),
    order: Number.isFinite(order) ? Math.max(1, Math.round(order)) : index + 1,
  };
}

function dateRecordTimestamp(dateKey: string): string {
  const timestamp = new Date(`${dateKey}T12:00:00`);
  return Number.isNaN(timestamp.getTime())
    ? new Date().toISOString()
    : timestamp.toISOString();
}

export function normalizeActivityData(
  rawActivities: unknown,
  rawUpdatedAt: unknown,
  rawLog: unknown,
  habits: Record<string, DayHabits>
): {
  activities: DailyActivity[];
  activitiesUpdatedAt: string;
  activityLog: Record<string, ActivityDayRecord>;
} {
  const normalizedActivities = Array.isArray(rawActivities)
    ? rawActivities
        .map(normalizeActivity)
        .filter((item): item is DailyActivity => item !== null)
        .sort((a, b) => a.order - b.order)
    : DEFAULT_ACTIVITIES.map((item) => ({ ...item }));
  const activityLog: Record<string, ActivityDayRecord> = {};

  if (rawLog && typeof rawLog === "object") {
    for (const [dateKey, value] of Object.entries(
      rawLog as Record<string, unknown>
    )) {
      const rawIds = Array.isArray(value)
        ? value
        : value && typeof value === "object"
          ? (value as Partial<ActivityDayRecord>).activityIds
          : [];
      if (!Array.isArray(rawIds)) continue;
      const updatedAt =
        value && typeof value === "object" && !Array.isArray(value)
          ? validIsoTimestamp(
              (value as Partial<ActivityDayRecord>).updatedAt,
              dateRecordTimestamp(dateKey)
            )
          : dateRecordTimestamp(dateKey);
      activityLog[dateKey] = {
        activityIds: [
          ...new Set(
            rawIds.filter((id): id is string => typeof id === "string")
          ),
        ],
        updatedAt,
      };
    }
  }

  // Migrate every checked legacy habit into its date record.
  for (const [dateKey, day] of Object.entries(habits)) {
    const completedIds = Object.entries(day.checks)
      .filter(([, checked]) => checked)
      .map(([id]) => id);
    if (completedIds.length === 0) continue;
    const existing = activityLog[dateKey];
    activityLog[dateKey] = {
      activityIds: [
        ...new Set([...(existing?.activityIds ?? []), ...completedIds]),
      ],
      updatedAt: existing?.updatedAt ?? dateRecordTimestamp(dateKey),
    };
  }

  return {
    activities: normalizedActivities,
    activitiesUpdatedAt: validIsoTimestamp(rawUpdatedAt, ""),
    activityLog,
  };
}

export function weeklyActivityCounts(
  activityLog: Record<string, ActivityDayRecord>,
  date = new Date()
): Record<string, number> {
  const weekKey = currentWeekKey(date);
  const counts: Record<string, number> = {};
  for (const [dateKey, record] of Object.entries(activityLog)) {
    const recordDate = new Date(`${dateKey}T12:00:00`);
    if (
      Number.isNaN(recordDate.getTime()) ||
      currentWeekKey(recordDate) !== weekKey
    ) {
      continue;
    }
    for (const id of new Set(record.activityIds)) {
      counts[id] = (counts[id] ?? 0) + 1;
    }
  }
  return counts;
}

export function normalizeBookTitle(title: string): string {
  return title.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function readingBookId(title: string): string {
  return `book:${normalizeBookTitle(title)}`;
}

function validIsoTimestamp(value: unknown, fallback: string): string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? value
    : fallback;
}

function cleanBookTitle(title: string): string {
  return title.normalize("NFKC").trim().replace(/\s+/g, " ");
}

function legacyBookTitles(value: string): string[] {
  return value
    .split(/[\n,;]+/)
    .map(cleanBookTitle)
    .filter(Boolean);
}

export function normalizeReadingData(
  rawBooks: unknown,
  rawLog: unknown,
  habits: Record<string, DayHabits>
): {
  books: ReadingBook[];
  log: Record<string, string[]>;
  aliases: Map<string, string>;
} {
  const now = new Date().toISOString();
  const booksById = new Map<string, ReadingBook>();
  const idByNormalizedTitle = new Map<string, string>();
  const aliases = new Map<string, string>();

  if (Array.isArray(rawBooks)) {
    for (const item of rawBooks) {
      if (!item || typeof item !== "object") continue;
      const value = item as Partial<ReadingBook>;
      if (typeof value.title !== "string") continue;
      const title = cleanBookTitle(value.title);
      const normalizedTitle = normalizeBookTitle(title);
      if (!normalizedTitle) continue;
      const candidateId =
        typeof value.id === "string" && value.id.trim()
          ? value.id
          : readingBookId(title);
      const id = idByNormalizedTitle.get(normalizedTitle) ?? candidateId;
      idByNormalizedTitle.set(normalizedTitle, id);
      aliases.set(candidateId, id);
      const createdAt = validIsoTimestamp(value.createdAt, now);
      const candidate = {
        id,
        title,
        normalizedTitle,
        createdAt,
        updatedAt: validIsoTimestamp(value.updatedAt, createdAt),
      };
      const existing = booksById.get(id);
      if (
        !existing ||
        Date.parse(candidate.updatedAt) >= Date.parse(existing.updatedAt)
      ) {
        booksById.set(id, candidate);
      }
    }
  }

  const log: Record<string, string[]> = {};
  if (rawLog && typeof rawLog === "object") {
    for (const [dateKey, rawIds] of Object.entries(
      rawLog as Record<string, unknown>
    )) {
      if (!isValidDateKey(dateKey) || !Array.isArray(rawIds)) continue;
      const ids = rawIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => aliases.get(id) ?? id)
        .filter((id) => booksById.has(id));
      log[dateKey] = [...new Set(ids)];
    }
  }

  // Migrate the original free-text field into stable catalog/log records.
  for (const [dateKey, day] of Object.entries(habits)) {
    for (const title of legacyBookTitles(day.readingBooks)) {
      const id = readingBookId(title);
      if (!booksById.has(id)) {
        const timestamp = Number.isNaN(Date.parse(dateKey))
          ? now
          : new Date(`${dateKey}T12:00:00`).toISOString();
        booksById.set(id, {
          id,
          title,
          normalizedTitle: normalizeBookTitle(title),
          createdAt: timestamp,
          updatedAt: timestamp,
        });
      }
      log[dateKey] = [...new Set([...(log[dateKey] ?? []), id])];
    }
  }

  return { books: [...booksById.values()], log, aliases };
}

function mergeDateIdLogs(
  currentLog: Record<string, string[]>,
  incomingLog: Record<string, string[]>
): Record<string, string[]> {
  const dates = new Set([
    ...Object.keys(currentLog),
    ...Object.keys(incomingLog),
  ]);
  return Object.fromEntries(
    [...dates].map((dateKey) => [
      dateKey,
      [
        ...new Set([
          ...(currentLog[dateKey] ?? []),
          ...(incomingLog[dateKey] ?? []),
        ]),
      ],
    ])
  );
}

export function mergeReadingData(
  currentBooks: ReadingBook[],
  currentLog: Record<string, string[]>,
  incomingBooks: ReadingBook[],
  incomingLog: Record<string, string[]>
): {
  books: ReadingBook[];
  log: Record<string, string[]>;
  aliases: Map<string, string>;
} {
  const byId = new Map<string, ReadingBook>();
  for (const book of [...currentBooks, ...incomingBooks]) {
    const existing = byId.get(book.id);
    if (
      !existing ||
      Date.parse(book.updatedAt) >= Date.parse(existing.updatedAt)
    ) {
      byId.set(book.id, book);
    }
  }
  return normalizeReadingData(
    [...byId.values()],
    mergeDateIdLogs(currentLog, incomingLog),
    {}
  );
}

export function readingSummary(
  books: ReadingBook[],
  log: Record<string, string[]>
): Array<ReadingBook & { dayCount: number; lastReadDate: string }> {
  const datesByBook = new Map<string, Set<string>>();
  for (const [dateKey, ids] of Object.entries(log)) {
    for (const id of new Set(ids)) {
      const dates = datesByBook.get(id) ?? new Set<string>();
      dates.add(dateKey);
      datesByBook.set(id, dates);
    }
  }

  return books
    .map((book) => {
      const dates = [...(datesByBook.get(book.id) ?? [])].sort();
      return {
        ...book,
        dayCount: dates.length,
        lastReadDate: dates.at(-1) ?? "",
      };
    })
    .filter((book) => book.dayCount > 0)
    .sort(
      (a, b) =>
        b.lastReadDate.localeCompare(a.lastReadDate) ||
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
    );
}

export function renameReadingBookData(
  books: ReadingBook[],
  log: Record<string, string[]>,
  bookId: string,
  nextTitle: string
): { books: ReadingBook[]; log: Record<string, string[]> } | null {
  const source = books.find((book) => book.id === bookId);
  const title = cleanBookTitle(nextTitle);
  if (!source || !title) return null;

  const normalizedTitle = normalizeBookTitle(title);
  if (
    books.some(
      (book) =>
        book.id !== bookId && book.normalizedTitle === normalizedTitle
    )
  ) {
    return null;
  }
  const now = new Date().toISOString();

  return {
    books: books.map((book) =>
      book.id === bookId
        ? { ...book, title, normalizedTitle, updatedAt: now }
        : book
    ),
    log,
  };
}

export function normalizeProjectName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function buildingProjectId(name: string): string {
  return `project:${normalizeProjectName(name)}`;
}

function cleanProjectName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ");
}

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && todayKey(date) === value;
}

export function normalizeDailyItemNotes(
  rawNotes: unknown,
  log: Record<string, string[]>,
  aliases: Map<string, string> = new Map()
): DailyItemNotes {
  if (!rawNotes || typeof rawNotes !== "object") return {};
  const notes: DailyItemNotes = {};

  for (const [dateKey, rawDateNotes] of Object.entries(
    rawNotes as Record<string, unknown>
  )) {
    if (
      !isValidDateKey(dateKey) ||
      !rawDateNotes ||
      typeof rawDateNotes !== "object" ||
      Array.isArray(rawDateNotes)
    ) {
      continue;
    }
    const validIds = new Set(log[dateKey] ?? []);
    const dateNotes: DailyItemNotes[string] = {};
    for (const [rawItemId, rawNote] of Object.entries(
      rawDateNotes as Record<string, unknown>
    )) {
      const itemId = aliases.get(rawItemId) ?? rawItemId;
      if (!validIds.has(itemId)) continue;
      let candidate: DailyItemNote;
      if (typeof rawNote === "string") {
        candidate = {
          text: rawNote,
          updatedAt: dateRecordTimestamp(dateKey),
        };
      } else {
        if (!rawNote || typeof rawNote !== "object") continue;
        const value = rawNote as { text?: unknown; updatedAt?: unknown };
        if (typeof value.text !== "string") continue;
        candidate = {
          text: value.text,
          updatedAt: validIsoTimestamp(
            value.updatedAt,
            dateRecordTimestamp(dateKey)
          ),
        };
      }
      const existing = dateNotes[itemId];
      if (
        !existing ||
        Date.parse(candidate.updatedAt) >= Date.parse(existing.updatedAt)
      ) {
        dateNotes[itemId] = candidate;
      }
    }
    if (Object.keys(dateNotes).length > 0) notes[dateKey] = dateNotes;
  }

  return notes;
}

export function mergeDailyItemNotes(
  current: DailyItemNotes,
  incoming: DailyItemNotes,
  log: Record<string, string[]>
): DailyItemNotes {
  const left = normalizeDailyItemNotes(current, log);
  const right = normalizeDailyItemNotes(incoming, log);
  const dates = new Set([...Object.keys(left), ...Object.keys(right)]);

  return Object.fromEntries(
    [...dates].map((dateKey) => {
      const ids = new Set([
        ...Object.keys(left[dateKey] ?? {}),
        ...Object.keys(right[dateKey] ?? {}),
      ]);
      return [
        dateKey,
        Object.fromEntries(
          [...ids].map((id) => {
            const a = left[dateKey]?.[id];
            const b = right[dateKey]?.[id];
            if (!a) return [id, b];
            if (!b) return [id, a];
            return [
              id,
              Date.parse(b.updatedAt) >= Date.parse(a.updatedAt) ? b : a,
            ];
          })
        ),
      ];
    })
  );
}

export function composeCatalogAliases(
  first: Map<string, string>,
  second: Map<string, string>
): Map<string, string> {
  const composed = new Map(second);
  for (const [source, intermediate] of first) {
    composed.set(source, second.get(intermediate) ?? intermediate);
  }
  return composed;
}

export function normalizeBuildingData(
  rawProjects: unknown,
  rawLog: unknown
): {
  projects: BuildingProject[];
  log: Record<string, string[]>;
  aliases: Map<string, string>;
} {
  const now = new Date().toISOString();
  const projectsById = new Map<string, BuildingProject>();
  const idByNormalizedName = new Map<string, string>();
  const aliases = new Map<string, string>();

  if (Array.isArray(rawProjects)) {
    for (const item of rawProjects) {
      if (!item || typeof item !== "object") continue;
      const value = item as Partial<BuildingProject>;
      if (typeof value.name !== "string") continue;
      const name = cleanProjectName(value.name);
      const normalizedName = normalizeProjectName(name);
      if (!normalizedName) continue;
      const candidateId =
        typeof value.id === "string" && value.id.trim()
          ? value.id
          : buildingProjectId(name);
      const id = idByNormalizedName.get(normalizedName) ?? candidateId;
      idByNormalizedName.set(normalizedName, id);
      aliases.set(candidateId, id);
      const createdAt = validIsoTimestamp(value.createdAt, now);
      const candidate = {
        id,
        name,
        normalizedName,
        createdAt,
        updatedAt: validIsoTimestamp(value.updatedAt, createdAt),
      };
      const existing = projectsById.get(id);
      if (
        !existing ||
        Date.parse(candidate.updatedAt) >= Date.parse(existing.updatedAt)
      ) {
        projectsById.set(id, candidate);
      }
    }
  }

  const log: Record<string, string[]> = {};
  if (rawLog && typeof rawLog === "object") {
    for (const [dateKey, rawIds] of Object.entries(
      rawLog as Record<string, unknown>
    )) {
      if (!isValidDateKey(dateKey) || !Array.isArray(rawIds)) continue;
      const ids = rawIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => aliases.get(id) ?? id)
        .filter((id) => projectsById.has(id));
      log[dateKey] = [...new Set(ids)];
    }
  }

  return { projects: [...projectsById.values()], log, aliases };
}

export function mergeBuildingData(
  currentProjects: BuildingProject[],
  currentLog: Record<string, string[]>,
  incomingProjects: BuildingProject[],
  incomingLog: Record<string, string[]>
): {
  projects: BuildingProject[];
  log: Record<string, string[]>;
  aliases: Map<string, string>;
} {
  const byId = new Map<string, BuildingProject>();
  for (const project of [...currentProjects, ...incomingProjects]) {
    const existing = byId.get(project.id);
    if (
      !existing ||
      Date.parse(project.updatedAt) >= Date.parse(existing.updatedAt)
    ) {
      byId.set(project.id, project);
    }
  }
  return normalizeBuildingData(
    [...byId.values()],
    mergeDateIdLogs(currentLog, incomingLog)
  );
}

export function buildingSummary(
  projects: BuildingProject[],
  log: Record<string, string[]>
): Array<BuildingProject & { dayCount: number; lastWorkedDate: string }> {
  const datesByProject = new Map<string, Set<string>>();
  for (const [dateKey, ids] of Object.entries(log)) {
    for (const id of new Set(ids)) {
      const dates = datesByProject.get(id) ?? new Set<string>();
      dates.add(dateKey);
      datesByProject.set(id, dates);
    }
  }

  return projects
    .map((project) => {
      const dates = [...(datesByProject.get(project.id) ?? [])].sort();
      return {
        ...project,
        dayCount: dates.length,
        lastWorkedDate: dates.at(-1) ?? "",
      };
    })
    .filter((project) => project.dayCount > 0)
    .sort(
      (a, b) =>
        b.lastWorkedDate.localeCompare(a.lastWorkedDate) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );
}

export function renameBuildingProjectData(
  projects: BuildingProject[],
  log: Record<string, string[]>,
  projectId: string,
  nextName: string
): { projects: BuildingProject[]; log: Record<string, string[]> } | null {
  const source = projects.find((project) => project.id === projectId);
  const name = cleanProjectName(nextName);
  if (!source || !name) return null;

  const normalizedName = normalizeProjectName(name);
  if (
    projects.some(
      (project) =>
        project.id !== projectId &&
        project.normalizedName === normalizedName
    )
  ) {
    return null;
  }
  const now = new Date().toISOString();

  return {
    projects: projects.map((project) =>
      project.id === projectId
        ? { ...project, name, normalizedName, updatedAt: now }
        : project
    ),
    log,
  };
}

export function isQuote(value: unknown): value is Quote {
  if (!value || typeof value !== "object") return false;
  const quote = value as Record<string, unknown>;
  return (
    typeof quote.id === "string" &&
    typeof quote.text === "string" &&
    typeof quote.author === "string" &&
    typeof quote.createdAt === "string"
  );
}

export function normalizeQuotes(raw: unknown): Quote[] {
  if (!Array.isArray(raw)) return SEED_QUOTES.map((q) => ({ ...q }));
  const quotes = raw.filter(isQuote).map((q) => ({
    id: q.id,
    text: q.text,
    author: q.author.trim() || "Anonymous",
    createdAt: q.createdAt,
  }));
  return quotes.length > 0 ? quotes : SEED_QUOTES.map((q) => ({ ...q }));
}

export function normalizeDayHabits(raw: unknown): DayHabits {
  const base = emptyDayHabits();
  if (!raw || typeof raw !== "object") return base;
  const value = raw as Record<string, unknown>;

  const featuredQuoteId =
    typeof value.featuredQuoteId === "string" ? value.featuredQuoteId : null;

  if ("checks" in value && value.checks && typeof value.checks === "object") {
    return {
      checks: {
        ...base.checks,
        ...(value.checks as Partial<Record<HabitId, boolean>>),
      },
      readingBooks:
        typeof value.readingBooks === "string" ? value.readingBooks : "",
      featuredQuoteId,
    };
  }

  const checks = { ...base.checks };
  for (const habit of HABITS) {
    const legacyId = habit.id as HabitId;
    if (typeof value[legacyId] === "boolean") {
      checks[legacyId] = value[legacyId] as boolean;
    }
  }
  return {
    checks,
    readingBooks:
      typeof value.readingBooks === "string" ? value.readingBooks : "",
    featuredQuoteId,
  };
}

export function normalizeHabitsLog(
  raw: unknown
): Record<string, DayHabits> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, DayHabits> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    out[key] = normalizeDayHabits(value);
  }
  return out;
}

export function quoteOfTheDay(quotes: Quote[], dateKey: string): Quote | null {
  if (quotes.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return quotes[hash % quotes.length] ?? null;
}

/** Resolve today's featured quote, falling back to the auto daily pick. */
export function resolveFeaturedQuote(
  quotes: Quote[],
  dateKey: string,
  featuredQuoteId: string | null
): Quote | null {
  if (featuredQuoteId) {
    const selected = quotes.find((quote) => quote.id === featuredQuoteId);
    if (selected) return selected;
  }
  return quoteOfTheDay(quotes, dateKey);
}

/** Pick another quote from the library (not the current one when possible). */
export function nextLibraryQuote(
  quotes: Quote[],
  currentId: string | null
): Quote | null {
  if (quotes.length === 0) return null;
  if (quotes.length === 1) return quotes[0] ?? null;

  const currentIndex = quotes.findIndex((quote) => quote.id === currentId);
  if (currentIndex === -1) return quotes[0] ?? null;
  return quotes[(currentIndex + 1) % quotes.length] ?? null;
}

export function filterQuotes(quotes: Quote[], query: string): Quote[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return quotes;
  return quotes.filter((quote) =>
    `${quote.text} ${quote.author}`.toLowerCase().includes(needle)
  );
}

export type QuoteGroup = { author: string; quotes: Quote[] };

export function groupQuotesByAuthor(quotes: Quote[]): QuoteGroup[] {
  const groups = new Map<string, Quote[]>();
  for (const quote of quotes) {
    const key = quote.author.trim() || "Anonymous";
    const bucket = groups.get(key);
    if (bucket) bucket.push(quote);
    else groups.set(key, [quote]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    .map(([author, grouped]) => ({ author, quotes: grouped }));
}

export function mergeQuotes(current: Quote[], incoming: Quote[]): Quote[] {
  const byId = new Map<string, Quote>();
  for (const quote of [...incoming, ...current]) {
    byId.set(quote.id, quote);
  }
  return [...byId.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function isSeedQuoteId(id: string): boolean {
  return id.startsWith("seed-");
}

/** Quotes the user added (not the three built-in starters). */
export function userQuotes(quotes: Quote[] | undefined | null): Quote[] {
  return (quotes ?? []).filter((q) => q?.id && !isSeedQuoteId(q.id));
}

export function isSeedOnlyQuotes(quotes: Quote[] | undefined | null): boolean {
  return userQuotes(quotes).length === 0;
}

/** One-time pull from standalone VibeTrack localStorage. */
export function readLegacyVibeTrackQuotes(): Quote[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("vibetrack:quotes");
    if (!raw) return [];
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

export function readLegacyVibeTrackHabits(): Record<string, DayHabits> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem("vibetrack:habits");
    if (!raw) return {};
    return normalizeHabitsLog(JSON.parse(raw));
  } catch {
    return {};
  }
}
