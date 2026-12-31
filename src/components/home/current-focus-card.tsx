"use client";

import { useState, type FormEvent } from "react";
import { nanoid } from "nanoid";
import {
  Pause,
  Pencil,
  Play,
  Plus,
  Save,
  Square,
  Target,
  X,
} from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { CURRENT_FOCUS_EXAMPLE } from "@/lib/current-focus";
import type { CurrentFocusStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type FocusDraft = {
  title: string;
  summary: string;
  timeHorizon: string;
  meaning: string;
  nonMeaning: string;
  status: CurrentFocusStatus;
};

function exampleDraft(): FocusDraft {
  return { ...CURRENT_FOCUS_EXAMPLE };
}

const STATUS_LABELS: Record<CurrentFocusStatus, string> = {
  active: "Active",
  paused: "Paused",
  ended: "Ended",
};

export function CurrentFocusCard() {
  const { currentFocus, setCurrentFocus } = useIkigai();
  const [editing, setEditing] = useState(!currentFocus);
  const [creatingNew, setCreatingNew] = useState(!currentFocus);
  const [draft, setDraft] = useState<FocusDraft>(() =>
    currentFocus
      ? {
          title: currentFocus.title,
          summary: currentFocus.summary,
          timeHorizon: currentFocus.timeHorizon,
          meaning: currentFocus.meaning,
          nonMeaning: currentFocus.nonMeaning,
          status: currentFocus.status,
        }
      : exampleDraft()
  );

  function update<K extends keyof FocusDraft>(key: K, value: FocusDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function beginEdit() {
    if (!currentFocus) return;
    setDraft({
      title: currentFocus.title,
      summary: currentFocus.summary,
      timeHorizon: currentFocus.timeHorizon,
      meaning: currentFocus.meaning,
      nonMeaning: currentFocus.nonMeaning,
      status: currentFocus.status,
    });
    setCreatingNew(false);
    setEditing(true);
  }

  function beginNew() {
    setDraft(exampleDraft());
    setCreatingNew(true);
    setEditing(true);
  }

  function cancelEdit() {
    if (!currentFocus) return;
    setEditing(false);
    setCreatingNew(false);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft.title.trim();
    const summary = draft.summary.trim();
    if (!title || !summary) return;
    const now = new Date().toISOString();
    setCurrentFocus({
      id: creatingNew || !currentFocus ? nanoid(10) : currentFocus.id,
      title,
      summary,
      timeHorizon: draft.timeHorizon.trim(),
      meaning: draft.meaning.trim(),
      nonMeaning: draft.nonMeaning.trim(),
      status: draft.status,
      createdAt:
        creatingNew || !currentFocus ? now : currentFocus.createdAt,
      updatedAt: now,
    });
    setCreatingNew(false);
    setEditing(false);
  }

  function changeStatus(status: CurrentFocusStatus) {
    if (!currentFocus) return;
    setCurrentFocus({
      ...currentFocus,
      status,
      updatedAt: new Date().toISOString(),
    });
  }

  if (editing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="size-5 text-[var(--accent)]" />
            {creatingNew ? "Declare a current focus" : "Edit current focus"}
          </CardTitle>
          <CardDescription>
            One clear primary direction. This is a declaration, not a task
            tracker.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="focus-title">Title</Label>
              <Input
                id="focus-title"
                value={draft.title}
                onChange={(event) => update("title", event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="focus-summary">One-line summary</Label>
              <Input
                id="focus-summary"
                value={draft.summary}
                onChange={(event) => update("summary", event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="focus-horizon">
                Time horizon / end marker{" "}
                <span className="font-normal text-[var(--muted)]">
                  (optional)
                </span>
              </Label>
              <Input
                id="focus-horizon"
                value={draft.timeHorizon}
                onChange={(event) =>
                  update("timeHorizon", event.target.value)
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="focus-meaning">
                What this means{" "}
                <span className="font-normal text-[var(--muted)]">
                  (optional)
                </span>
              </Label>
              <Textarea
                id="focus-meaning"
                value={draft.meaning}
                onChange={(event) => update("meaning", event.target.value)}
                className="min-h-[76px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="focus-non-meaning">
                What this does not mean{" "}
                <span className="font-normal text-[var(--muted)]">
                  (optional)
                </span>
              </Label>
              <Textarea
                id="focus-non-meaning"
                value={draft.nonMeaning}
                onChange={(event) => update("nonMeaning", event.target.value)}
                className="min-h-[76px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="focus-status">Status</Label>
              <select
                id="focus-status"
                value={draft.status}
                onChange={(event) =>
                  update(
                    "status",
                    event.target.value as CurrentFocusStatus
                  )
                }
                className="flex h-11 min-h-11 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-base text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30 sm:text-sm"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="ended">Ended</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="accent"
                disabled={!draft.title.trim() || !draft.summary.trim()}
              >
                <Save />
                Save focus
              </Button>
              {currentFocus && (
                <Button type="button" variant="ghost" onClick={cancelEdit}>
                  <X />
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  if (!currentFocus) return null;

  return (
    <Card className="border-[var(--accent)]/35">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[var(--accent)] uppercase">
              <Target className="size-4" />
              Current Focus
            </p>
            <CardTitle>{currentFocus.title}</CardTitle>
          </div>
          <span
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-semibold",
              currentFocus.status === "active" &&
                "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]",
              currentFocus.status === "paused" &&
                "border-amber-300 bg-amber-50 text-amber-800",
              currentFocus.status === "ended" &&
                "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
            )}
          >
            {STATUS_LABELS[currentFocus.status]}
          </span>
        </div>
        <CardDescription className="text-sm leading-relaxed">
          {currentFocus.summary}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {currentFocus.timeHorizon && (
          <div>
            <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
              Time horizon
            </p>
            <p className="mt-1 text-sm">{currentFocus.timeHorizon}</p>
          </div>
        )}
        {(currentFocus.meaning || currentFocus.nonMeaning) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {currentFocus.meaning && (
              <div>
                <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                  What this means
                </p>
                <p className="mt-1 text-sm leading-relaxed">
                  {currentFocus.meaning}
                </p>
              </div>
            )}
            {currentFocus.nonMeaning && (
              <div>
                <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                  What this does not mean
                </p>
                <p className="mt-1 text-sm leading-relaxed">
                  {currentFocus.nonMeaning}
                </p>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
          <Button type="button" variant="secondary" size="sm" onClick={beginEdit}>
            <Pencil />
            Edit
          </Button>
          {currentFocus.status === "active" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => changeStatus("paused")}
            >
              <Pause />
              Pause
            </Button>
          )}
          {currentFocus.status === "paused" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => changeStatus("active")}
            >
              <Play />
              Resume
            </Button>
          )}
          {currentFocus.status !== "ended" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => changeStatus("ended")}
            >
              <Square />
              End focus
            </Button>
          ) : (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={beginNew}
            >
              <Plus />
              Start a new focus
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
