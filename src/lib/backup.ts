import type { AppData } from "./types";

export const IKIGAI_BACKUP_KIND = "ikigai-backup";
export const IKIGAI_BACKUP_VERSION = 1;

export interface IkigaiBackupFile {
  kind: typeof IKIGAI_BACKUP_KIND;
  version: typeof IKIGAI_BACKUP_VERSION;
  exportedAt: string;
  data: AppData;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isQuoteOnlyBackup(value: Record<string, unknown>): boolean {
  return (
    Array.isArray(value.quotes) &&
    value.kind !== IKIGAI_BACKUP_KIND &&
    !("map" in value) &&
    !("notes" in value) &&
    !("growthPractice" in value) &&
    !("currentFocus" in value) &&
    !("readingBooks" in value) &&
    !("buildingProjects" in value) &&
    !("activities" in value)
  );
}

function looksLikeAppData(value: Record<string, unknown>): boolean {
  return (
    "map" in value ||
    "notes" in value ||
    "growthPractice" in value ||
    "currentFocus" in value ||
    "readingBooks" in value ||
    "buildingProjects" in value ||
    "activities" in value ||
    "quotes" in value ||
    "timeline" in value ||
    "insights" in value
  );
}

export function createBackupFile(data: AppData): IkigaiBackupFile {
  return {
    kind: IKIGAI_BACKUP_KIND,
    version: IKIGAI_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

/**
 * Accepts the app’s backup wrapper or a raw `ikigai-store.json` dump.
 * Rejects the Daily quotes-only export so it cannot wipe the rest of the app.
 */
export function extractBackupData(raw: unknown): unknown {
  if (!isRecord(raw)) {
    throw new Error("That file is not a valid Ikigai backup.");
  }

  if (raw.kind === IKIGAI_BACKUP_KIND) {
    if (!isRecord(raw.data)) {
      throw new Error("That backup file is missing its data.");
    }
    return raw.data;
  }

  if (isQuoteOnlyBackup(raw)) {
    throw new Error(
      "That file is a quotes export. Use Daily → Import for quotes, or a full Ikigai backup for everything."
    );
  }

  if (looksLikeAppData(raw)) {
    return raw;
  }

  throw new Error("That file is not a valid Ikigai backup.");
}
