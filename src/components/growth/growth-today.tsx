"use client";

import { useMemo, useState, type FormEvent } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { Check, ShieldCheck } from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { APPRENTICE_REMINDER } from "@/lib/growth-practice";
import { cn } from "@/lib/utils";
import { WeeklyPractice } from "./weekly-practice";

export function GrowthToday() {
  const { growthPractice, setGrowthPractice } = useIkigai();
  const [anxiety, setAnxiety] = useState(3);
  const [emotion, setEmotion] = useState("");
  const [avoidedTask, setAvoidedTask] = useState("");
  const focusStep =
    growthPractice.ladderSteps.find(
      (step) => step.id === growthPractice.focusStepId
    ) ?? growthPractice.ladderSteps[0];
  const focusAttempts = useMemo(
    () =>
      growthPractice.ladderAttempts
        .filter((attempt) => attempt.stepId === focusStep?.id)
        .sort(
          (a, b) =>
            new Date(b.completedAt).getTime() -
            new Date(a.completedAt).getTime()
        ),
    [focusStep?.id, growthPractice.ladderAttempts]
  );
  const recentEscapeLogs = [...growthPractice.escapeLogs]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, 5);

  function completeFocus() {
    if (!focusStep) return;
    setGrowthPractice({
      ...growthPractice,
      ladderAttempts: [
        ...growthPractice.ladderAttempts,
        {
          id: nanoid(10),
          stepId: focusStep.id,
          completedAt: new Date().toISOString(),
          anxiety,
        },
      ],
    });
  }

  function addEscapeLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emotion.trim() || !avoidedTask.trim()) return;
    setGrowthPractice({
      ...growthPractice,
      escapeLogs: [
        {
          id: nanoid(10),
          emotion: emotion.trim(),
          avoidedTask: avoidedTask.trim(),
          createdAt: new Date().toISOString(),
        },
        ...growthPractice.escapeLogs,
      ],
    });
    setEmotion("");
    setAvoidedTask("");
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--accent)] uppercase">
                Current ladder focus
              </p>
              <CardTitle className="mt-1">
                {focusStep?.label ?? "Choose a focus on the Ladder tab"}
              </CardTitle>
              {focusStep?.description && (
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  {focusStep.description}
                </p>
              )}
            </div>
            {focusStep && (
              <span className="shrink-0 text-sm tabular-nums text-[var(--muted)]">
                {focusAttempts.length} done
              </span>
            )}
          </div>
          {focusAttempts[0] && (
            <CardDescription>
              Last completed{" "}
              {format(new Date(focusAttempts[0].completedAt), "MMM d, yyyy")}
            </CardDescription>
          )}
        </CardHeader>
        {focusStep && (
          <CardContent className="space-y-4">
            <fieldset>
              <legend className="text-xs font-medium text-[var(--muted)]">
                Anxiety level for this attempt
              </legend>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setAnxiety(level)}
                    aria-pressed={anxiety === level}
                    className={cn(
                      "min-h-11 rounded-md border py-2 text-sm font-medium transition",
                      anxiety === level
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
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
              size="lg"
              className="w-full"
              onClick={completeFocus}
            >
              <Check />
              Mark one completion
            </Button>
          </CardContent>
        )}
      </Card>

      <blockquote className="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[var(--accent)]" />
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          {APPRENTICE_REMINDER}
        </p>
      </blockquote>

      <WeeklyPractice />

      <Card>
        <CardHeader>
          <CardTitle>Emotion &amp; escape log</CardTitle>
          <CardDescription>
            Name what was present before reaching for the virtual world.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={addEscapeLog} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="escape-emotion">Emotion before escaping</Label>
              <Input
                id="escape-emotion"
                value={emotion}
                onChange={(event) => setEmotion(event.target.value)}
                placeholder="e.g. shame, uncertainty, boredom"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="avoided-task">Real-world task avoided</Label>
              <Input
                id="avoided-task"
                value={avoidedTask}
                onChange={(event) => setAvoidedTask(event.target.value)}
                placeholder="e.g. replying to a classmate"
                required
              />
            </div>
            <Button type="submit" variant="secondary">
              Save quick log
            </Button>
          </form>

          {recentEscapeLogs.length > 0 && (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {recentEscapeLogs.map((log) => (
                <li key={log.id} className="py-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{log.emotion}</span>
                    <span className="shrink-0 text-xs text-[var(--muted)]">
                      {format(new Date(log.createdAt), "MMM d")}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--muted)]">
                    Avoided: {log.avoidedTask}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
