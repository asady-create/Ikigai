/**
 * IndexedDB primary store for Ikigai 2.0.
 * One object store, one key — the full AppData document.
 */

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { AppData } from "./types";

export const IDB_NAME = "ikigai";
export const IDB_VERSION = 1;
export const IDB_STORE = "kv";
export const IDB_APP_KEY = "app-data";

interface IkigaiDB extends DBSchema {
  kv: {
    key: string;
    value: AppData;
  };
}

let dbPromise: Promise<IDBPDatabase<IkigaiDB>> | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

export function openIkigaiDB(): Promise<IDBPDatabase<IkigaiDB>> {
  if (!isBrowser()) {
    return Promise.reject(new Error("IndexedDB is not available."));
  }
  if (!dbPromise) {
    dbPromise = openDB<IkigaiDB>(IDB_NAME, IDB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function isIndexedDbAvailable(): Promise<boolean> {
  if (!isBrowser()) return false;
  try {
    const db = await openIkigaiDB();
    return Boolean(db);
  } catch (err) {
    console.warn("[ikigai] IndexedDB unavailable", err);
    dbPromise = null;
    return false;
  }
}

export async function readIdbStore(): Promise<AppData | null> {
  if (!isBrowser()) return null;
  try {
    const db = await openIkigaiDB();
    const value = await db.get(IDB_STORE, IDB_APP_KEY);
    return value ?? null;
  } catch (err) {
    console.warn("[ikigai] IndexedDB read failed", err);
    dbPromise = null;
    return null;
  }
}

export async function writeIdbStore(data: AppData): Promise<void> {
  const db = await openIkigaiDB();
  await db.put(IDB_STORE, data, IDB_APP_KEY);
}

export async function clearIdbStore(): Promise<void> {
  if (!isBrowser()) return;
  try {
    const db = await openIkigaiDB();
    await db.delete(IDB_STORE, IDB_APP_KEY);
  } catch (err) {
    console.warn("[ikigai] IndexedDB clear failed", err);
    dbPromise = null;
  }
}
