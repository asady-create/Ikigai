/**
 * Optional desktop backup only.
 * Normal app reads/writes go to IndexedDB in the browser.
 * GET  — read data/ikigai-store.json
 * PUT?restore=1 — replace the file with a backup
 * DELETE — remove the file
 */
import { NextResponse } from "next/server";
import type { AppData } from "@/lib/types";
import { normalizeAppData, isEffectivelyEmpty } from "@/lib/storage";
import {
  clearDiskStore,
  getStorePath,
  readDiskStore,
  writeDiskStore,
} from "@/lib/disk-store";
import {
  createDefaultGrowthPractice,
  DEFAULT_LADDER_STEPS,
  normalizeGrowthPractice,
} from "@/lib/growth-practice";
import {
  composeCatalogAliases,
  DEFAULT_ACTIVITIES,
  mergeBuildingData,
  mergeDailyItemNotes,
  mergeReadingData,
  normalizeActivityData,
  normalizeBuildingData,
  normalizeDailyItemNotes,
  normalizeHabitsLog,
  normalizeReadingData,
} from "@/lib/daily";
import {
  newestCurrentFocus,
  normalizeCurrentFocus,
} from "@/lib/current-focus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let dataWriteQueue: Promise<void> = Promise.resolve();

async function serializeDataWrite<T>(
  operation: () => Promise<T>
): Promise<T> {
  const previous = dataWriteQueue;
  let release = () => {};
  dataWriteQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await operation();
  } finally {
    release();
  }
}

function isEmpty(data: AppData): boolean {
  const m = data.map;
  if (m) {
    if (
      [m.want, m.goodAt, m.need, m.reward, m.offer, m.synthesis].some((s) =>
        s?.trim()
      )
    ) {
      return false;
    }
    if (
      (m.skills?.length ?? 0) ||
      (m.skillsHave?.length ?? 0) ||
      (m.skillsLack?.length ?? 0) ||
      m.values?.length
    ) {
      return false;
    }
  }
  if (data.notes?.length || data.insights?.length || data.timeline?.length)
    return false;
  if ((data.quotes?.length ?? 0) > 0 || Object.keys(data.habits ?? {}).length)
    return false;
  if (
    Object.keys(data.activityLog ?? {}).length ||
    data.activitiesUpdatedAt
  ) {
    return false;
  }
  if (
    data.readingBooks?.length ||
    Object.keys(data.readingLog ?? {}).length ||
    Object.keys(data.readingNotes ?? {}).length
  ) {
    return false;
  }
  if (
    data.buildingProjects?.length ||
    Object.keys(data.buildingLog ?? {}).length ||
    Object.keys(data.buildingNotes ?? {}).length
  ) {
    return false;
  }
  if (data.currentFocus?.title) return false;
  if (data.aiReflection?.mirror?.trim() || data.aiReflection?.pursuits?.length)
    return false;
  const growth = data.growthPractice;
  if (
    growth?.abilityAssessments?.length ||
    growth?.ladderAttempts?.length ||
    growth?.journalEntries?.length ||
    growth?.escapeLogs?.length ||
    growth?.safetyCheckIns?.length ||
    growth?.deletedSafetyCheckInIds?.length ||
    Object.keys(growth?.weeklyRecords ?? {}).length ||
    growth?.ladderUpdatedAt ||
    growth?.weeklyItemsUpdatedAt ||
    (growth?.focusStepId &&
      growth.focusStepId !== DEFAULT_LADDER_STEPS[0]?.id)
  ) {
    return false;
  }
  return true;
}

export async function GET() {
  const data = await readDiskStore();
  return NextResponse.json({
    data: data ?? {
      map: null,
      notes: [],
      insights: [],
      timeline: [],
      timelineAreas: [],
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
      noteTags: [],
      revision: 0,
    },
    path: getStorePath(),
    exists: data !== null,
  });
}

async function restore(body: Partial<AppData>) {
  return serializeDataWrite(async () => {
    const existing = await readDiskStore();
    const incoming = normalizeAppData(body);
    if (isEffectivelyEmpty(incoming)) {
      return NextResponse.json(
        { error: "Backup is empty", path: getStorePath() },
        { status: 400 }
      );
    }
    const restored: AppData = {
      ...incoming,
      revision: Math.max(
        (existing?.revision ?? 0) + 1,
        incoming.revision ?? 0
      ),
    };
    await writeDiskStore(restored);
    return NextResponse.json({
      ok: true,
      restored: true,
      revision: restored.revision,
      path: getStorePath(),
    });
  });
}

async function save(req: Request) {
  let body: Partial<AppData>;
  try {
    body = (await req.json()) as Partial<AppData>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const restoreRequested =
    new URL(req.url).searchParams.get("restore") === "1";
  if (restoreRequested) {
    return restore(body);
  }

  return serializeDataWrite(async () => {
    const existing = await readDiskStore();
    const habits = normalizeHabitsLog(body.habits ?? existing?.habits);
    const existingReading = normalizeReadingData(
      existing?.readingBooks,
      existing?.readingLog,
      habits
    );
    const submittedReading = normalizeReadingData(
      body.readingBooks,
      body.readingLog,
      habits
    );
    const reading = mergeReadingData(
      existingReading.books,
      existingReading.log,
      submittedReading.books,
      submittedReading.log
    );
    const existingBuilding = normalizeBuildingData(
      existing?.buildingProjects,
      existing?.buildingLog
    );
    const submittedBuilding = normalizeBuildingData(
      body.buildingProjects,
      body.buildingLog
    );
    const building = mergeBuildingData(
      existingBuilding.projects,
      existingBuilding.log,
      submittedBuilding.projects,
      submittedBuilding.log
    );
    const readingNotes = mergeDailyItemNotes(
      normalizeDailyItemNotes(
        existing?.readingNotes,
        reading.log,
        composeCatalogAliases(existingReading.aliases, reading.aliases)
      ),
      normalizeDailyItemNotes(
        body.readingNotes,
        reading.log,
        composeCatalogAliases(submittedReading.aliases, reading.aliases)
      ),
      reading.log
    );
    const buildingNotes = mergeDailyItemNotes(
      normalizeDailyItemNotes(
        existing?.buildingNotes,
        building.log,
        composeCatalogAliases(existingBuilding.aliases, building.aliases)
      ),
      normalizeDailyItemNotes(
        body.buildingNotes,
        building.log,
        composeCatalogAliases(submittedBuilding.aliases, building.aliases)
      ),
      building.log
    );
    const currentFocus = newestCurrentFocus(
      normalizeCurrentFocus(existing?.currentFocus),
      normalizeCurrentFocus(body.currentFocus)
    );
    const activityData = normalizeActivityData(
      body.activities ?? existing?.activities,
      body.activitiesUpdatedAt ?? existing?.activitiesUpdatedAt,
      body.activityLog ?? existing?.activityLog,
      habits
    );
    const incoming: AppData = {
      map: body.map ?? null,
      notes: body.notes ?? [],
      insights: body.insights ?? [],
      timeline: body.timeline ?? [],
      timelineAreas: body.timelineAreas ?? [],
      quotes: body.quotes ?? [],
      habits,
      activities: activityData.activities,
      activitiesUpdatedAt: activityData.activitiesUpdatedAt,
      activityLog: activityData.activityLog,
      readingBooks: reading.books,
      readingLog: reading.log,
      readingNotes,
      buildingProjects: building.projects,
      buildingLog: building.log,
      buildingNotes,
      currentFocus,
      aiReflection: body.aiReflection ?? null,
      growthPractice: normalizeGrowthPractice(body.growthPractice),
      noteTags: body.noteTags ?? [],
      revision: body.revision ?? 0,
    };

    // Never let an empty payload wipe a rich disk file
    if (isEmpty(incoming)) {
      if (existing && !isEmpty(existing)) {
        return NextResponse.json({
          ok: true,
          skipped: true,
          reason: "empty_overwrite_blocked",
          path: getStorePath(),
        });
      }
    }

    await writeDiskStore(incoming);
    return NextResponse.json({ ok: true, path: getStorePath() });
  });
}

export async function PUT(req: Request) {
  return save(req);
}

/** sendBeacon uses POST */
export async function POST(req: Request) {
  return save(req);
}

export async function DELETE() {
  await clearDiskStore();
  return NextResponse.json({ ok: true });
}
