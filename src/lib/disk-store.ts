/**
 * Server-side file store — data lives on disk in the project folder.
 * Path: <project>/data/ikigai-store.json
 */

import { promises as fs } from "fs";
import path from "path";
import type { AppData, Quote } from "./types";
import { DEFAULT_TIMELINE_AREAS } from "./timeline";
import {
  isSeedOnlyQuotes,
  mergeQuotes,
  normalizeActivityData,
  normalizeBuildingData,
  normalizeDailyItemNotes,
  normalizeHabitsLog,
  normalizeQuotes,
  normalizeReadingData,
  SEED_QUOTES,
} from "./daily";
import { normalizeGrowthPractice } from "./growth-practice";
import { normalizeCurrentFocus } from "./current-focus";

export const DISK_FILENAME = "ikigai-store.json";
export const QUOTES_LIBRARY_FILENAME = "quotes-library.json";

export function getDataDir(): string {
  return path.join(process.cwd(), "data");
}

export function getStorePath(): string {
  return path.join(getDataDir(), DISK_FILENAME);
}

export function getQuotesLibraryPath(): string {
  return path.join(getDataDir(), QUOTES_LIBRARY_FILENAME);
}

async function readQuotesLibrary(): Promise<Quote[]> {
  try {
    const raw = await fs.readFile(getQuotesLibraryPath(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object"
        ? (parsed as { quotes?: unknown }).quotes
        : null;
    return Array.isArray(list) ? normalizeQuotes(list) : [];
  } catch {
    return [];
  }
}

async function writeQuotesLibrary(quotes: Quote[]): Promise<void> {
  if (isSeedOnlyQuotes(quotes)) return;
  try {
    await fs.mkdir(getDataDir(), { recursive: true });
    await fs.writeFile(
      getQuotesLibraryPath(),
      JSON.stringify(quotes, null, 2),
      "utf8"
    );
  } catch (err) {
    console.warn("[ikigai] Failed to write quotes library", err);
  }
}

function normalizeDiskData(parsed: Partial<AppData>): AppData {
  const habits = normalizeHabitsLog(parsed.habits);
  const reading = normalizeReadingData(
    parsed.readingBooks,
    parsed.readingLog,
    habits
  );
  const building = normalizeBuildingData(
    parsed.buildingProjects,
    parsed.buildingLog
  );
  const activityData = normalizeActivityData(
    parsed.activities,
    parsed.activitiesUpdatedAt,
    parsed.activityLog,
    habits
  );
  return {
    map: parsed.map ?? null,
    notes: parsed.notes ?? [],
    insights: parsed.insights ?? [],
    timeline: parsed.timeline ?? [],
    timelineAreas:
      parsed.timelineAreas ?? DEFAULT_TIMELINE_AREAS.map((a) => ({ ...a })),
    quotes:
      Array.isArray(parsed.quotes) && parsed.quotes.length > 0
        ? normalizeQuotes(parsed.quotes)
        : SEED_QUOTES.map((q) => ({ ...q })),
    habits,
    activities: activityData.activities,
    activitiesUpdatedAt: activityData.activitiesUpdatedAt,
    activityLog: activityData.activityLog,
    readingBooks: reading.books,
    readingLog: reading.log,
    readingNotes: normalizeDailyItemNotes(
      parsed.readingNotes,
      reading.log,
      reading.aliases
    ),
    buildingProjects: building.projects,
    buildingLog: building.log,
    buildingNotes: normalizeDailyItemNotes(
      parsed.buildingNotes,
      building.log,
      building.aliases
    ),
    currentFocus: normalizeCurrentFocus(parsed.currentFocus),
    aiReflection: parsed.aiReflection ?? null,
    growthPractice: normalizeGrowthPractice(parsed.growthPractice),
    noteTags: parsed.noteTags,
    revision: parsed.revision ?? 0,
  };
}

export async function readDiskStore(): Promise<AppData | null> {
  try {
    const raw = await fs.readFile(getStorePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const data = normalizeDiskData(parsed);
    if (isSeedOnlyQuotes(data.quotes)) {
      const library = await readQuotesLibrary();
      if (!isSeedOnlyQuotes(library)) {
        data.quotes = mergeQuotes(library, data.quotes);
      }
    }
    return data;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return null;
    console.warn("[ikigai] Failed to read disk store", err);
    return null;
  }
}

export async function writeDiskStore(data: AppData): Promise<void> {
  const dir = getDataDir();
  await fs.mkdir(dir, { recursive: true });

  const existing = await readDiskStore();
  let next = data;
  if (existing && isSeedOnlyQuotes(data.quotes) && !isSeedOnlyQuotes(existing.quotes)) {
    next = {
      ...data,
      quotes: mergeQuotes(existing.quotes, data.quotes),
    };
    console.warn(
      "[ikigai] Kept existing quote library — incoming save only had seed quotes."
    );
  }

  if (!isSeedOnlyQuotes(next.quotes)) {
    await writeQuotesLibrary(next.quotes);
  } else if (existing && !isSeedOnlyQuotes(existing.quotes)) {
    await writeQuotesLibrary(existing.quotes);
  }

  const tmp = `${getStorePath()}.tmp`;
  const json = JSON.stringify(next, null, 2);
  await fs.writeFile(tmp, json, "utf8");
  await fs.rename(tmp, getStorePath());
}

export async function clearDiskStore(): Promise<void> {
  try {
    await fs.unlink(getStorePath());
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw err;
  }
}
