/**
 * Offline-first persistence.
 *
 * 1. IndexedDB is the primary store
 * 2. localStorage is a fallback / migration source
 * 3. /api/data is an optional desktop backup — never used on the hot path
 */

import type { AppData } from "./types";
import { extractBackupData } from "./backup";
import { bumpRevision, mergeAppData } from "./data-safety";
import {
  clearIdbStore,
  isIndexedDbAvailable,
  readIdbStore,
  writeIdbStore,
} from "./idb-store";
import {
  clearBrowserStore,
  createDefaultAppData,
  isEffectivelyEmpty,
  normalizeAppData,
  readExistingBrowserStore,
  recoverBrowserQuotes,
  saveAppDataLocal,
} from "./storage";

export type PersistEngine = "indexeddb" | "localStorage";

export interface DiskBackupInfo {
  available: boolean;
  path: string | null;
  exists: boolean;
}

export interface HydrateResult {
  data: AppData;
  engine: PersistEngine;
}

const PERSIST_DEBOUNCE_MS = 200;

let persistEngine: PersistEngine = "localStorage";
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let pending: AppData | null = null;
let writeChain: Promise<void> = Promise.resolve();

export function getPersistEngine(): PersistEngine {
  return persistEngine;
}

function rememberEngine(engine: PersistEngine): PersistEngine {
  persistEngine = engine;
  return engine;
}

async function writePrimary(data: AppData): Promise<PersistEngine> {
  try {
    await writeIdbStore(data);
    return rememberEngine("indexeddb");
  } catch (err) {
    console.warn("[ikigai] IndexedDB write failed; using localStorage", err);
    return rememberEngine("localStorage");
  }
}

function writeFallback(data: AppData, force = false): void {
  saveAppDataLocal(data, { force });
}

async function flushPending(): Promise<void> {
  const snapshot = pending;
  if (!snapshot) return;
  pending = null;
  await writePrimary(snapshot);
}

function enqueueWrite(data: AppData, immediate: boolean): void {
  pending = data;
  writeFallback(data);

  const run = () => {
    writeChain = writeChain.then(flushPending).catch((err) => {
      console.warn("[ikigai] persist flush failed", err);
    });
  };

  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }

  if (immediate) {
    run();
    return;
  }

  persistTimer = setTimeout(run, PERSIST_DEBOUNCE_MS);
}

/** Debounced persist. localStorage is written immediately as fallback. */
export function persistClientStore(
  data: AppData,
  opts: { immediate?: boolean } = {}
): void {
  if (typeof window === "undefined") return;
  enqueueWrite(data, Boolean(opts.immediate));
}

/** Flush the latest in-memory document to IndexedDB + localStorage. */
export async function flushClientStore(data: AppData): Promise<void> {
  if (typeof window === "undefined") return;
  pending = data;
  writeFallback(data);
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  writeChain = writeChain.then(flushPending).catch((err) => {
    console.warn("[ikigai] persist flush failed", err);
  });
  await writeChain;
}

async function importDiskIfEmpty(): Promise<AppData | null> {
  try {
    const res = await fetch("/api/data", {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Partial<AppData>;
      exists?: boolean;
    };
    if (!json.exists || !json.data) return null;
    const disk = normalizeAppData(json.data);
    if (isEffectivelyEmpty(disk)) return null;
    return disk;
  } catch {
    return null;
  }
}

/**
 * Hydrate from IndexedDB, then localStorage, then a one-time disk import
 * so existing desktop users keep `data/ikigai-store.json` on first load.
 */
export async function hydrateClientStore(): Promise<HydrateResult> {
  const idbOk = await isIndexedDbAvailable();
  const idbRaw = idbOk ? await readIdbStore() : null;
  const idb = idbRaw ? recoverBrowserQuotes(normalizeAppData(idbRaw)) : null;
  const local = readExistingBrowserStore();
  const disk = idb ? null : await importDiskIfEmpty();

  if (idb && local) {
    const next = mergeAppData(idb, local);
    writeFallback(next, true);
    if (idbOk) {
      await writePrimary(next);
      return { data: next, engine: "indexeddb" };
    }
    return { data: next, engine: rememberEngine("localStorage") };
  }

  if (idb) {
    writeFallback(idb, true);
    rememberEngine("indexeddb");
    return { data: idb, engine: "indexeddb" };
  }

  if (local && disk) {
    const next = recoverBrowserQuotes(mergeAppData(disk, local));
    writeFallback(next, true);
    if (idbOk) {
      await writePrimary(next);
      return { data: next, engine: "indexeddb" };
    }
    return { data: next, engine: rememberEngine("localStorage") };
  }

  if (local) {
    writeFallback(local, true);
    if (idbOk) {
      await writePrimary(local);
      return { data: local, engine: "indexeddb" };
    }
    return { data: local, engine: rememberEngine("localStorage") };
  }

  if (disk) {
    const next = recoverBrowserQuotes(disk);
    writeFallback(next, true);
    if (idbOk) {
      await writePrimary(next);
      return { data: next, engine: "indexeddb" };
    }
    return { data: next, engine: rememberEngine("localStorage") };
  }

  const empty = createDefaultAppData();
  return {
    data: empty,
    engine: rememberEngine(idbOk ? "indexeddb" : "localStorage"),
  };
}

export function buildRestoredAppData(raw: unknown, existing: AppData): AppData {
  const incoming = normalizeAppData(extractBackupData(raw) as Partial<AppData>);
  if (isEffectivelyEmpty(incoming)) {
    throw new Error("That backup has no Ikigai data to restore.");
  }
  return bumpRevision({
    ...incoming,
    revision: Math.max(existing.revision ?? 0, incoming.revision ?? 0),
  });
}

export async function restoreClientStore(
  raw: unknown,
  existing: AppData
): Promise<AppData> {
  const restored = buildRestoredAppData(raw, existing);
  await flushClientStore(restored);
  return restored;
}

export async function probeDiskBackup(): Promise<DiskBackupInfo> {
  if (typeof window === "undefined") {
    return { available: false, path: null, exists: false };
  }
  try {
    const res = await fetch("/api/data", {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { available: false, path: null, exists: false };
    const json = (await res.json()) as {
      path?: string;
      exists?: boolean;
    };
    return {
      available: true,
      path: typeof json.path === "string" ? json.path : null,
      exists: Boolean(json.exists),
    };
  } catch {
    return { available: false, path: null, exists: false };
  }
}

export async function writeDiskBackup(
  data: AppData
): Promise<{ path: string | null; revision: number }> {
  const res = await fetch("/api/data?restore=1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    throw new Error("Could not write the desktop backup file.");
  }
  const json = (await res.json().catch(() => null)) as {
    path?: string;
    revision?: number;
  } | null;
  return {
    path: typeof json?.path === "string" ? json.path : null,
    revision:
      typeof json?.revision === "number" ? json.revision : (data.revision ?? 0),
  };
}

export async function readDiskBackup(): Promise<AppData> {
  const res = await fetch("/api/data", {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    throw new Error("Could not read the desktop backup file.");
  }
  const json = (await res.json()) as {
    data?: Partial<AppData>;
    exists?: boolean;
  };
  if (!json.exists || !json.data) {
    throw new Error("No desktop backup file was found.");
  }
  const data = normalizeAppData(json.data);
  if (isEffectivelyEmpty(data)) {
    throw new Error("The desktop backup file is empty.");
  }
  return data;
}

export async function clearClientStore(): Promise<void> {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  pending = null;
  await clearIdbStore();
  clearBrowserStore();
}
