"use client";

import { useState, type FormEvent } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crosshair,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import { Badge, Input } from "@/components/ui/input";
import { currentWeekKey } from "@/lib/growth-practice";
import { cn } from "@/lib/utils";

export function SocialLadder() {
  const { growthPractice, setGrowthPractice } = useIkigai();
  const [loggingStepId, setLoggingStepId] = useState<string | null>(null);
  const [anxiety, setAnxiety] = useState(3);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const todayDate = format(new Date(), "yyyy-MM-dd");
  const [attemptDate, setAttemptDate] = useState(todayDate);
  const steps = [...growthPractice.ladderSteps].sort(
    (a, b) => a.order - b.order
  );

  function setFocus(stepId: string) {
    setGrowthPractice({ ...growthPractice, focusStepId: stepId });
  }

  function addStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const id = nanoid(10);
    setGrowthPractice({
      ...growthPractice,
      ladderSteps: [
        ...steps,
        {
          id,
          label,
          description: newDescription.trim(),
          order: steps.length + 1,
        },
      ],
      ladderUpdatedAt: new Date().toISOString(),
      focusStepId: growthPractice.focusStepId ?? id,
    });
    setNewLabel("");
    setNewDescription("");
  }

  function beginEdit(stepId: string) {
    const step = steps.find((item) => item.id === stepId);
    if (!step) return;
    setEditingStepId(stepId);
    setEditLabel(step.label);
    setEditDescription(step.description ?? "");
  }

  function saveEdit(stepId: string) {
    const label = editLabel.trim();
    if (!label) return;
    setGrowthPractice({
      ...growthPractice,
      ladderSteps: steps.map((step) =>
        step.id === stepId
          ? { ...step, label, description: editDescription.trim() }
          : step
      ),
      ladderUpdatedAt: new Date().toISOString(),
    });
    setEditingStepId(null);
    setEditLabel("");
    setEditDescription("");
  }

  function moveStep(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= steps.length) return;
    const reordered = [...steps];
    [reordered[index], reordered[nextIndex]] = [
      reordered[nextIndex],
      reordered[index],
    ];
    setGrowthPractice({
      ...growthPractice,
      ladderSteps: reordered.map((step, itemIndex) => ({
        ...step,
        order: itemIndex + 1,
      })),
      ladderUpdatedAt: new Date().toISOString(),
    });
  }

  function deleteStep(stepId: string) {
    const step = steps.find((item) => item.id === stepId);
    if (
      !window.confirm(
        `Delete “${step?.label ?? "this step"}”? Existing attempts will be kept.`
      )
    ) {
      return;
    }
    const remaining = steps
      .filter((item) => item.id !== stepId)
      .map((item, index) => ({ ...item, order: index + 1 }));
    setGrowthPractice({
      ...growthPractice,
      ladderSteps: remaining,
      ladderUpdatedAt: new Date().toISOString(),
      focusStepId:
        growthPractice.focusStepId === stepId
          ? remaining[0]?.id ?? null
          : growthPractice.focusStepId,
    });
    if (editingStepId === stepId) setEditingStepId(null);
    if (loggingStepId === stepId) setLoggingStepId(null);
  }

  function toggleLogger(stepId: string) {
    if (loggingStepId === stepId) {
      setLoggingStepId(null);
      return;
    }
    setLoggingStepId(stepId);
    setAttemptDate(todayDate);
    setAnxiety(3);
  }

  function recordAttempt(stepId: string) {
    const completedAt = new Date(`${attemptDate}T12:00:00`);
    if (Number.isNaN(completedAt.getTime())) return;
    setGrowthPractice({
      ...growthPractice,
      ladderAttempts: [
        ...growthPractice.ladderAttempts,
        {
          id: nanoid(10),
          stepId,
          anxiety,
          completedAt: completedAt.toISOString(),
        },
      ],
    });
    setLoggingStepId(null);
    setAnxiety(3);
    setAttemptDate(todayDate);
  }

  return (
    <section className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Social ladder
          </h2>
          <span className="text-sm tabular-nums text-[var(--muted)]">
            {steps.length} steps
          </span>
        </div>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          Move from lower-risk repetitions toward greater openness. Repeating a
          step is practice, not failure to advance.
        </p>
      </div>

      <form
        onSubmit={addStep}
        className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
      >
        <div className="flex gap-2">
          <Input
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            placeholder="Add a new ladder step…"
            aria-label="New ladder step"
          />
          <Button type="submit" variant="secondary" disabled={!newLabel.trim()}>
            <Plus />
            Add
          </Button>
        </div>
        <Input
          value={newDescription}
          onChange={(event) => setNewDescription(event.target.value)}
          placeholder="Optional short description or reminder"
          aria-label="New ladder step description"
          maxLength={240}
        />
      </form>

      {steps.length === 0 && (
        <p className="rounded-xl border border-dashed border-[var(--border)] p-5 text-sm text-[var(--muted)]">
          Your ladder is empty. Add a low-risk first step above.
        </p>
      )}

      <ol className="max-h-[72svh] space-y-3 overflow-y-auto pr-1">
        {steps.map((step, index) => {
          const attempts = growthPractice.ladderAttempts
            .filter((attempt) => attempt.stepId === step.id)
            .sort(
              (a, b) =>
                new Date(b.completedAt).getTime() -
                new Date(a.completedAt).getTime()
            );
          const latest = attempts[0];
          const thisWeek = attempts.filter(
            (attempt) =>
              currentWeekKey(new Date(attempt.completedAt)) ===
              currentWeekKey()
          ).length;
          const focused = growthPractice.focusStepId === step.id;
          const logging = loggingStepId === step.id;

          return (
            <li
              key={step.id}
              className={cn(
                "rounded-xl border bg-[var(--surface)] p-4 transition",
                focused
                  ? "border-[var(--accent)]/60"
                  : "border-[var(--border)]"
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    focused
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] text-[var(--muted)]"
                  )}
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {editingStepId === step.id ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Input
                          value={editLabel}
                          onChange={(event) => setEditLabel(event.target.value)}
                          aria-label={`Edit ${step.label}`}
                          autoFocus
                        />
                        <Button
                          type="button"
                          variant="accent"
                          size="icon"
                          onClick={() => saveEdit(step.id)}
                          aria-label="Save step"
                        >
                          <Save />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditingStepId(null)}
                          aria-label="Cancel editing"
                        >
                          <X />
                        </Button>
                      </div>
                      <Input
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                        placeholder="Optional short description"
                        aria-label={`Description for ${step.label}`}
                        maxLength={240}
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-semibold">
                          {step.label}
                        </h3>
                        {focused && <Badge>Current focus</Badge>}
                      </div>
                      {step.description && (
                        <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                          {step.description}
                        </p>
                      )}
                    </div>
                  )}
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {attempts.length} completion
                    {attempts.length === 1 ? "" : "s"}
                    {` · ${thisWeek} this week`}
                    {latest
                      ? ` · Last ${format(
                          new Date(latest.completedAt),
                          "MMM d, yyyy"
                        )} · Anxiety ${latest.anxiety}/5`
                      : " · Not attempted yet"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => moveStep(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${step.label} up`}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => moveStep(index, 1)}
                      disabled={index === steps.length - 1}
                      aria-label={`Move ${step.label} down`}
                    >
                      <ArrowDown />
                    </Button>
                    {!focused && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFocus(step.id)}
                      >
                        <Crosshair />
                        Make focus
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => beginEdit(step.id)}
                    >
                      <Pencil />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant={logging ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() => toggleLogger(step.id)}
                    >
                      <Plus />
                      Log attempt
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteStep(step.id)}
                    >
                      <Trash2 />
                      Delete
                    </Button>
                  </div>
                </div>
              </div>

              {logging && (
                <div className="mt-4 ml-11 space-y-3 border-t border-[var(--border)] pt-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[var(--muted)]">
                      Attempt date
                    </span>
                    <Input
                      type="date"
                      value={attemptDate}
                      max={todayDate}
                      onChange={(event) => setAttemptDate(event.target.value)}
                      className="max-w-48"
                    />
                  </label>
                  <fieldset>
                    <legend className="text-xs font-medium text-[var(--muted)]">
                      Anxiety level
                    </legend>
                    <div className="mt-2 flex gap-2">
                      {[1, 2, 3, 4, 5].map((level) => (
                        <button
                          key={level}
                          type="button"
                          aria-pressed={anxiety === level}
                          onClick={() => setAnxiety(level)}
                          className={cn(
                            "flex size-9 items-center justify-center rounded-md border text-sm font-medium transition",
                            anxiety === level
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "border-[var(--border)] text-[var(--muted)]"
                          )}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    onClick={() => recordAttempt(step.id)}
                    disabled={!attemptDate}
                  >
                    <Check />
                    Save completion
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
