"use client";

import { useState } from "react";
import { nanoid } from "nanoid";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Minus,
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
  currentWeekKey,
  EMPTY_WEEKLY_PRACTICE,
} from "@/lib/growth-practice";
import type { WeeklyPracticeItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function WeeklyPractice() {
  const { growthPractice, setGrowthPractice } = useIkigai();
  const [editing, setEditing] = useState(false);
  const [draftItems, setDraftItems] = useState<WeeklyPracticeItem[]>([]);
  const weekKey = currentWeekKey();
  const weekly =
    growthPractice.weeklyRecords[weekKey] ?? EMPTY_WEEKLY_PRACTICE;
  const items = [...growthPractice.weeklyItems].sort(
    (a, b) => a.order - b.order
  );

  function saveCount(itemId: string, nextCount: number) {
    setGrowthPractice({
      ...growthPractice,
      weeklyRecords: {
        ...growthPractice.weeklyRecords,
        [weekKey]: {
          counts: {
            ...weekly.counts,
            [itemId]: Math.max(0, nextCount),
          },
        },
      },
    });
  }

  function beginEditing() {
    setDraftItems(items.map((item) => ({ ...item })));
    setEditing(true);
  }

  function updateDraft(id: string, changes: Partial<WeeklyPracticeItem>) {
    setDraftItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, ...changes } : item
      )
    );
  }

  function moveDraft(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draftItems.length) return;
    setDraftItems((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next.map((item, itemIndex) => ({
        ...item,
        order: itemIndex + 1,
      }));
    });
  }

  function addDraft() {
    setDraftItems((current) => [
      ...current,
      {
        id: nanoid(10),
        label: "New weekly practice",
        target: 1,
        order: current.length + 1,
      },
    ]);
  }

  function saveItems() {
    const normalized = draftItems
      .filter((item) => item.label.trim())
      .map((item, index) => ({
        ...item,
        label: item.label.trim(),
        target: Math.min(20, Math.max(1, Math.round(item.target))),
        order: index + 1,
      }));
    setGrowthPractice({
      ...growthPractice,
      weeklyItems: normalized,
      weeklyItemsUpdatedAt: new Date().toISOString(),
    });
    setEditing(false);
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight">
            This week’s minimum dose
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Count showing up, not how well it went. A new ISO week starts a
            fresh checklist automatically.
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
            Edit
          </Button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="space-y-3">
            {draftItems.map((item, index) => (
              <div
                key={item.id}
                className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[auto_minmax(0,1fr)_4.5rem_auto]"
              >
                <div className="flex">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveDraft(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${item.label} up`}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => moveDraft(index, 1)}
                    disabled={index === draftItems.length - 1}
                    aria-label={`Move ${item.label} down`}
                  >
                    <ArrowDown />
                  </Button>
                </div>
                <Input
                  value={item.label}
                  onChange={(event) =>
                    updateDraft(item.id, { label: event.target.value })
                  }
                  aria-label="Weekly item text"
                />
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={item.target}
                  onChange={(event) =>
                    updateDraft(item.id, {
                      target: Number(event.target.value),
                    })
                  }
                  aria-label={`Weekly target for ${item.label}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setDraftItems((current) =>
                      current.filter((candidate) => candidate.id !== item.id)
                    )
                  }
                  aria-label={`Remove ${item.label}`}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={addDraft}>
            <Plus />
            Add item
          </Button>
          <div className="flex gap-2 border-t border-[var(--border)] pt-3">
            <Button type="button" variant="accent" size="sm" onClick={saveItems}>
              <Save />
              Save checklist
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
            The number is the weekly target. Removing an item keeps its old
            completion counts in past weeks.
          </p>
        </div>
      ) : items.length === 0 ? (
        <button
          type="button"
          onClick={beginEditing}
          className="w-full rounded-xl border border-dashed border-[var(--border)] p-5 text-left text-sm text-[var(--muted)] transition hover:bg-[var(--surface)]"
        >
          Your checklist is empty. Add a weekly practice.
        </button>
      ) : (
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {items.map((item) => {
            const value = weekly.counts[item.id] ?? 0;
            const done = value >= item.target;
            return (
              <li key={item.id} className="flex min-h-14 items-center gap-3 py-3.5">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border",
                    done
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] text-[var(--muted)]"
                  )}
                >
                  {done && <Check className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium">
                  {item.label}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => saveCount(item.id, value - 1)}
                    aria-label={`Remove one ${item.label}`}
                    disabled={value === 0}
                  >
                    <Minus />
                  </Button>
                  <span className="w-10 text-center text-sm tabular-nums text-[var(--muted)]">
                    {value}/{item.target}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    onClick={() => saveCount(item.id, value + 1)}
                    aria-label={`Add one ${item.label}`}
                  >
                    <Plus />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
