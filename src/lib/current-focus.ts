import type { CurrentFocus, CurrentFocusStatus } from "./types";

export const CURRENT_FOCUS_EXAMPLE = {
  title: "Psychology focus period (university years)",
  summary:
    "Put main study energy into psychology; other exploration becomes secondary.",
  timeHorizon: "Until university graduation (~3 years)",
  meaning:
    "Courses, reading, and deeper study prioritize psychology when choices conflict.",
  nonMeaning:
    "Not a lifelong career lock-in; occasional other interests are allowed.",
  status: "active" as CurrentFocusStatus,
};

const VALID_STATUSES = new Set<CurrentFocusStatus>([
  "active",
  "paused",
  "ended",
]);

function validTimestamp(value: unknown, fallback: string): string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? value
    : fallback;
}

export function normalizeCurrentFocus(value: unknown): CurrentFocus | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<CurrentFocus>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.title !== "string" ||
    typeof raw.summary !== "string"
  ) {
    return null;
  }
  const title = raw.title.trim();
  const summary = raw.summary.trim();
  if (!raw.id.trim() || !title || !summary) return null;

  const now = new Date().toISOString();
  const createdAt = validTimestamp(raw.createdAt, now);
  return {
    id: raw.id,
    title,
    summary,
    timeHorizon:
      typeof raw.timeHorizon === "string" ? raw.timeHorizon.trim() : "",
    meaning: typeof raw.meaning === "string" ? raw.meaning.trim() : "",
    nonMeaning:
      typeof raw.nonMeaning === "string" ? raw.nonMeaning.trim() : "",
    status:
      typeof raw.status === "string" &&
      VALID_STATUSES.has(raw.status as CurrentFocusStatus)
        ? (raw.status as CurrentFocusStatus)
        : "active",
    createdAt,
    updatedAt: validTimestamp(raw.updatedAt, createdAt),
  };
}

export function newestCurrentFocus(
  first: CurrentFocus | null | undefined,
  second: CurrentFocus | null | undefined
): CurrentFocus | null {
  const left = normalizeCurrentFocus(first);
  const right = normalizeCurrentFocus(second);
  if (!left) return right;
  if (!right) return left;
  return Date.parse(right.updatedAt) >= Date.parse(left.updatedAt)
    ? right
    : left;
}
