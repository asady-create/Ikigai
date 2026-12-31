"use client";

import { useState } from "react";
import { nanoid } from "nanoid";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  HABIT_CATEGORIES,
  weeklyActivityCounts,
} from "@/lib/daily";
import type { ActivityCategory, DailyActivity } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DailyBuildingInput } from "./daily-building";
import { DailyReadingInput } from "./daily-reading";

export function DailyActivities({ dateKey }: { dateKey: string }) {
  const {
    activities,
    activitiesUpdatedAt,
    activityLog,
    setActivityData,
  } = useIkigai();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DailyActivity[]>([]);
  const ordered = [...activities].sort((a, b) => a.order - b.order);
  const readingActivityId = ordered.find(
    (activity) => activity.kind === "reading"
  )?.id;
  const buildingActivityId = ordered.find(
    (activity) => activity.kind === "building"
  )?.id;
  const todayRecord = activityLog[dateKey] ?? {
    activityIds: [],
    updatedAt: "",
  };
  const todayIds = new Set(todayRecord.activityIds);
  const todayCompletedCount = activities.filter((activity) =>
    todayIds.has(activity.id)
  ).length;
  const weeklyCounts = weeklyActivityCounts(activityLog);

  function toggleActivity(id: string) {
    const nextIds = new Set(todayRecord.activityIds);
    if (nextIds.has(id)) nextIds.delete(id);
    else nextIds.add(id);
    setActivityData(activities, activitiesUpdatedAt, {
      ...activityLog,
      [dateKey]: {
        activityIds: [...nextIds],
        updatedAt: new Date().toISOString(),
      },
    });
  }

  function beginEditing() {
    setDraft(ordered.map((item) => ({ ...item })));
    setEditing(true);
  }

  function updateDraft(id: string, changes: Partial<DailyActivity>) {
    setDraft((current) =>
      current.map((item) =>
        item.id === id ? { ...item, ...changes } : item
      )
    );
  }

  function moveDraft(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draft.length) return;
    setDraft((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next.map((item, itemIndex) => ({
        ...item,
        order: itemIndex + 1,
      }));
    });
  }

  function addDraft() {
    setDraft((current) => [
      ...current,
      {
        id: nanoid(10),
        label: "New activity",
        category: "mind",
        order: current.length + 1,
      },
    ]);
  }

  function saveDefinitions() {
    const next = draft
      .filter((item) => item.label.trim())
      .map((item, index) => ({
        ...item,
        label: item.label.trim(),
        order: index + 1,
      }));
    setActivityData(next, new Date().toISOString(), activityLog);
    setEditing(false);
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            Today’s activities
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {todayCompletedCount}/{activities.length} today · counts reset by
            ISO week
          </p>
        </div>
        {!editing && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={beginEditing}
          >
            <Pencil />
            Edit list
          </Button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          {draft.map((activity, index) => (
            <div
              key={activity.id}
              className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 sm:flex-row sm:items-center"
            >
              <div className="flex shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => moveDraft(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${activity.label} up`}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => moveDraft(index, 1)}
                  disabled={index === draft.length - 1}
                  aria-label={`Move ${activity.label} down`}
                >
                  <ArrowDown />
                </Button>
              </div>
              <Input
                value={activity.label}
                onChange={(event) =>
                  updateDraft(activity.id, { label: event.target.value })
                }
                aria-label="Activity name"
                className="min-w-0 flex-1"
              />
              <select
                value={activity.category}
                onChange={(event) =>
                  updateDraft(activity.id, {
                    category: event.target.value as ActivityCategory,
                  })
                }
                className="h-11 min-h-11 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-base text-[var(--foreground)] sm:text-sm"
                aria-label={`Category for ${activity.label}`}
              >
                {HABIT_CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  setDraft((current) =>
                    current.filter((item) => item.id !== activity.id)
                  )
                }
                aria-label={`Remove ${activity.label}`}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button type="button" variant="secondary" size="sm" onClick={addDraft}>
            <Plus />
            Add activity
          </Button>
          <div className="flex gap-2 border-t border-[var(--border)] pt-3">
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={saveDefinitions}
            >
              <Save />
              Save list
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
            >
              <X />
              Cancel
            </Button>
          </div>
          <p className="text-xs text-[var(--muted)]">
            Renaming and reordering keep the same ID. Removing an activity hides
            it but preserves its historical completion records.
          </p>
        </div>
      ) : ordered.length === 0 ? (
        <button
          type="button"
          onClick={beginEditing}
          className="w-full rounded-xl border border-dashed border-[var(--border)] p-5 text-left text-sm text-[var(--muted)] transition hover:bg-[var(--surface)]"
        >
          Your activity list is empty. Add an activity.
        </button>
      ) : (
        <div className="space-y-6">
          {HABIT_CATEGORIES.map((category) => {
            const categoryActivities = ordered.filter(
              (activity) => activity.category === category.id
            );
            if (categoryActivities.length === 0) return null;
            const completed = categoryActivities.filter((activity) =>
              todayIds.has(activity.id)
            ).length;
            return (
              <section key={category.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-base font-semibold tracking-tight">
                    {category.label}
                  </h3>
                  <span className="text-xs tabular-nums text-[var(--muted)]">
                    {completed}/{categoryActivities.length} today
                  </span>
                </div>
                <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                  {categoryActivities.map((activity) => {
                    const checked = todayIds.has(activity.id);
                    const weekCount = weeklyCounts[activity.id] ?? 0;
                    return (
                      <li key={activity.id} className="py-2">
                        <label
                          className={cn(
                            "flex min-h-11 cursor-pointer items-center gap-3 py-2.5 transition",
                            checked && "text-[var(--muted)]"
                          )}
                        >
                          <input
                            type="checkbox"
                            className="peer sr-only"
                            checked={checked}
                            onChange={() => toggleActivity(activity.id)}
                          />
                          <span
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded border transition",
                              checked
                                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                : "border-[var(--border)] bg-[var(--surface)]"
                            )}
                          >
                            {checked && (
                              <Check className="size-3.5" strokeWidth={2.5} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 text-sm font-medium text-[var(--foreground)]">
                            {activity.label}
                          </span>
                          <span className="max-w-[4.75rem] shrink-0 text-right text-xs leading-snug tabular-nums text-[var(--muted)] sm:max-w-none">
                            {weekCount} day{weekCount === 1 ? "" : "s"} this week
                          </span>
                        </label>
                        {activity.id === readingActivityId && checked && (
                          <DailyReadingInput dateKey={dateKey} />
                        )}
                        {activity.id === buildingActivityId && checked && (
                          <DailyBuildingInput dateKey={dateKey} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
