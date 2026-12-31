"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  PurposeMap,
  Quote,
  ReadingBook,
  TimelineAreaDef,
  TimelineEvent,
} from "@/lib/types";
import {
  applyActivityData,
  applyAiReflection,
  applyBuildingData,
  applyCurrentFocus,
  applyDayHabits,
  applyDeleteNote,
  applyGrowthPractice,
  applyInsights,
  applyMap,
  applyNote,
  applyQuotes,
  applyReadingData,
  applyTimeline,
  applyTimelineAreas,
  createDefaultAppData,
} from "@/lib/storage";
import { bumpRevision } from "@/lib/data-safety";
import {
  flushClientStore,
  hydrateClientStore,
  persistClientStore,
  probeDiskBackup,
  readDiskBackup,
  restoreClientStore,
  writeDiskBackup,
  type PersistEngine,
} from "@/lib/persist";
import { createDefaultGrowthPractice } from "@/lib/growth-practice";

const EMPTY = createDefaultAppData();

interface IkigaiStore {
  ready: boolean;
  data: AppData;
  notes: Note[];
  insights: InsightIdea[];
  timeline: TimelineEvent[];
  timelineAreas: TimelineAreaDef[];
  quotes: Quote[];
  habits: Record<string, DayHabits>;
  activities: DailyActivity[];
  activitiesUpdatedAt: string;
  activityLog: Record<string, ActivityDayRecord>;
  readingBooks: ReadingBook[];
  readingLog: Record<string, string[]>;
  readingNotes: DailyItemNotes;
  buildingProjects: BuildingProject[];
  buildingLog: Record<string, string[]>;
  buildingNotes: DailyItemNotes;
  currentFocus: CurrentFocus | null;
  aiReflection: AiReflection | null;
  growthPractice: GrowthPracticeData;
  persistEngine: PersistEngine;
  diskPath: string | null;
  diskAvailable: boolean;
  refresh: () => Promise<void>;
  upsertMap: (map: PurposeMap) => void;
  upsertNote: (note: Note) => void;
  removeNote: (id: string) => void;
  setInsights: (insights: InsightIdea[]) => void;
  setTimeline: (timeline: TimelineEvent[]) => void;
  setTimelineAreas: (areas: TimelineAreaDef[]) => void;
  setQuotes: (quotes: Quote[]) => void;
  setDayHabits: (dateKey: string, day: DayHabits) => void;
  setActivityData: (
    activities: DailyActivity[],
    activitiesUpdatedAt: string,
    activityLog: Record<string, ActivityDayRecord>
  ) => void;
  setReadingData: (
    books: ReadingBook[],
    log: Record<string, string[]>,
    notes: DailyItemNotes
  ) => void;
  setBuildingData: (
    projects: BuildingProject[],
    log: Record<string, string[]>,
    notes: DailyItemNotes
  ) => void;
  setCurrentFocus: (focus: CurrentFocus) => void;
  setAiReflection: (reflection: AiReflection | null) => void;
  setGrowthPractice: (growthPractice: GrowthPracticeData) => void;
  restoreBackup: (raw: unknown) => Promise<void>;
  exportDiskBackup: () => Promise<void>;
  importDiskBackup: () => Promise<void>;
  refreshDiskInfo: () => Promise<void>;
}

const IkigaiContext = createContext<IkigaiStore | null>(null);

export function IkigaiProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<AppData>(EMPTY);
  const [persistEngine, setPersistEngine] =
    useState<PersistEngine>("localStorage");
  const [diskPath, setDiskPath] = useState<string | null>(null);
  const [diskAvailable, setDiskAvailable] = useState(false);
  const dataRef = useRef(data);
  const readyRef = useRef(false);
  dataRef.current = data;

  const commit = useCallback((updater: (prev: AppData) => AppData) => {
    if (!readyRef.current) return;
    const next = bumpRevision(updater(dataRef.current));
    dataRef.current = next;
    setData(next);
    persistClientStore(next);
  }, []);

  const refresh = useCallback(async () => {
    const loaded = await hydrateClientStore();
    dataRef.current = loaded.data;
    setData(loaded.data);
    setPersistEngine(loaded.engine);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await hydrateClientStore();
        if (cancelled) return;
        dataRef.current = loaded.data;
        setData(loaded.data);
        setPersistEngine(loaded.engine);
      } catch (err) {
        console.warn("[ikigai] hydrate failed; showing local cache", err);
      } finally {
        if (!cancelled) {
          readyRef.current = true;
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const flush = () => {
      if (!readyRef.current) return;
      void flushClientStore(dataRef.current);
    };
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVis);
      flush();
    };
  }, []);

  const upsertMap = useCallback(
    (map: PurposeMap) => commit((prev) => applyMap(prev, map)),
    [commit]
  );

  const upsertNote = useCallback(
    (note: Note) => commit((prev) => applyNote(prev, note)),
    [commit]
  );

  const removeNote = useCallback(
    (id: string) => commit((prev) => applyDeleteNote(prev, id)),
    [commit]
  );

  const setInsights = useCallback(
    (insights: InsightIdea[]) =>
      commit((prev) => applyInsights(prev, insights)),
    [commit]
  );

  const setTimeline = useCallback(
    (timeline: TimelineEvent[]) =>
      commit((prev) => applyTimeline(prev, timeline)),
    [commit]
  );

  const setTimelineAreas = useCallback(
    (areas: TimelineAreaDef[]) =>
      commit((prev) => applyTimelineAreas(prev, areas)),
    [commit]
  );

  const setQuotes = useCallback(
    (quotes: Quote[]) => commit((prev) => applyQuotes(prev, quotes)),
    [commit]
  );

  const setDayHabits = useCallback(
    (dateKey: string, day: DayHabits) =>
      commit((prev) => applyDayHabits(prev, dateKey, day)),
    [commit]
  );

  const setActivityData = useCallback(
    (
      activities: DailyActivity[],
      activitiesUpdatedAt: string,
      activityLog: Record<string, ActivityDayRecord>
    ) =>
      commit((prev) =>
        applyActivityData(prev, activities, activitiesUpdatedAt, activityLog)
      ),
    [commit]
  );

  const setReadingData = useCallback(
    (
      books: ReadingBook[],
      log: Record<string, string[]>,
      notes: DailyItemNotes
    ) => commit((prev) => applyReadingData(prev, books, log, notes)),
    [commit]
  );

  const setBuildingData = useCallback(
    (
      projects: BuildingProject[],
      log: Record<string, string[]>,
      notes: DailyItemNotes
    ) => commit((prev) => applyBuildingData(prev, projects, log, notes)),
    [commit]
  );

  const setCurrentFocus = useCallback(
    (focus: CurrentFocus) =>
      commit((prev) => applyCurrentFocus(prev, focus)),
    [commit]
  );

  const setAiReflection = useCallback(
    (reflection: AiReflection | null) =>
      commit((prev) => applyAiReflection(prev, reflection)),
    [commit]
  );

  const setGrowthPractice = useCallback(
    (growthPractice: GrowthPracticeData) =>
      commit((prev) => applyGrowthPractice(prev, growthPractice)),
    [commit]
  );

  const restoreBackup = useCallback(async (raw: unknown) => {
    if (!readyRef.current) {
      throw new Error("Wait until saved data has finished loading.");
    }
    const restored = await restoreClientStore(raw, dataRef.current);
    dataRef.current = restored;
    setData(restored);
  }, []);

  const exportDiskBackup = useCallback(async () => {
    if (!readyRef.current) {
      throw new Error("Wait until saved data has finished loading.");
    }
    const result = await writeDiskBackup(dataRef.current);
    if (result.path) setDiskPath(result.path);
    setDiskAvailable(true);
  }, []);

  const refreshDiskInfo = useCallback(async () => {
    const disk = await probeDiskBackup();
    setDiskAvailable(disk.available);
    setDiskPath(disk.path);
  }, []);

  const importDiskBackup = useCallback(async () => {
    if (!readyRef.current) {
      throw new Error("Wait until saved data has finished loading.");
    }
    const disk = await readDiskBackup();
    const restored = await restoreClientStore(disk, dataRef.current);
    dataRef.current = restored;
    setData(restored);
  }, []);

  const notes = [...data.notes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const insights = [...(data.insights ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const timeline = [...(data.timeline ?? [])];
  const timelineAreas = [...(data.timelineAreas ?? [])];
  const quotes = [...(data.quotes ?? [])];
  const habits = { ...(data.habits ?? {}) };
  const activities = [...(data.activities ?? [])];
  const activitiesUpdatedAt = data.activitiesUpdatedAt ?? "";
  const activityLog = { ...(data.activityLog ?? {}) };
  const readingBooks = [...(data.readingBooks ?? [])];
  const readingLog = { ...(data.readingLog ?? {}) };
  const readingNotes = { ...(data.readingNotes ?? {}) };
  const buildingProjects = [...(data.buildingProjects ?? [])];
  const buildingLog = { ...(data.buildingLog ?? {}) };
  const buildingNotes = { ...(data.buildingNotes ?? {}) };
  const currentFocus = data.currentFocus ?? null;
  const aiReflection = data.aiReflection ?? null;
  const growthPractice =
    data.growthPractice ?? createDefaultGrowthPractice();

  return (
    <IkigaiContext.Provider
      value={{
        ready,
        data,
        notes,
        insights,
        timeline,
        timelineAreas,
        quotes,
        habits,
        activities,
        activitiesUpdatedAt,
        activityLog,
        readingBooks,
        readingLog,
        readingNotes,
        buildingProjects,
        buildingLog,
        buildingNotes,
        currentFocus,
        aiReflection,
        growthPractice,
        persistEngine,
        diskPath,
        diskAvailable,
        refresh,
        upsertMap,
        upsertNote,
        removeNote,
        setInsights,
        setTimeline,
        setTimelineAreas,
        setQuotes,
        setDayHabits,
        setActivityData,
        setReadingData,
        setBuildingData,
        setCurrentFocus,
        setAiReflection,
        setGrowthPractice,
        restoreBackup,
        exportDiskBackup,
        importDiskBackup,
        refreshDiskInfo,
      }}
    >
      {children}
    </IkigaiContext.Provider>
  );
}

export function useIkigai() {
  const ctx = useContext(IkigaiContext);
  if (!ctx) throw new Error("useIkigai must be used within IkigaiProvider");
  return ctx;
}
