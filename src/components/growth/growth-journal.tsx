"use client";

import { useState, type FormEvent } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { ChevronDown, NotebookPen } from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";

const EMPTY_FORM = {
  fact: "",
  feeling: "",
  automaticInterpretation: "",
  alternativeExplanations: "",
  nextAction: "",
  ladderAttemptId: "",
};

export function GrowthJournal() {
  const { growthPractice, setGrowthPractice } = useIkigai();
  const [form, setForm] = useState(EMPTY_FORM);
  const attempts = [...growthPractice.ladderAttempts].sort(
    (a, b) =>
      new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
  const entries = [...growthPractice.journalEntries].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  function field(name: keyof typeof EMPTY_FORM, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const now = new Date().toISOString();
    setGrowthPractice({
      ...growthPractice,
      journalEntries: [
        {
          id: nanoid(10),
          fact: form.fact.trim(),
          feeling: form.feeling.trim(),
          automaticInterpretation: form.automaticInterpretation.trim(),
          alternativeExplanations: form.alternativeExplanations.trim(),
          nextAction: form.nextAction.trim(),
          ladderAttemptId: form.ladderAttemptId || null,
          createdAt: now,
          updatedAt: now,
        },
        ...growthPractice.journalEntries,
      ],
    });
    setForm(EMPTY_FORM);
  }

  function attemptLabel(attemptId: string | null): string | null {
    if (!attemptId) return null;
    const attempt = growthPractice.ladderAttempts.find(
      (item) => item.id === attemptId
    );
    if (!attempt) return "Linked attempt unavailable";
    const step = growthPractice.ladderSteps.find(
      (item) => item.id === attempt.stepId
    );
    return `${step?.label ?? "Unknown ladder step"} · ${format(
      new Date(attempt.completedAt),
      "MMM d, yyyy"
    )}`;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Fact–Feeling–Interpretation–Action</CardTitle>
          <CardDescription>
            Separate what happened from the story your mind produced, then
            choose one grounded next step.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveEntry} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="journal-fact">Fact</Label>
              <Textarea
                id="journal-fact"
                value={form.fact}
                onChange={(event) => field("fact", event.target.value)}
                placeholder="What could a camera or recorder verify?"
                className="min-h-[80px]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="journal-feeling">Feeling</Label>
              <Textarea
                id="journal-feeling"
                value={form.feeling}
                onChange={(event) => field("feeling", event.target.value)}
                placeholder="What emotions and body sensations showed up?"
                className="min-h-[80px]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="journal-interpretation">
                Automatic interpretation
              </Label>
              <Textarea
                id="journal-interpretation"
                value={form.automaticInterpretation}
                onChange={(event) =>
                  field("automaticInterpretation", event.target.value)
                }
                placeholder="What did your mind immediately conclude?"
                className="min-h-[80px]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="journal-alternatives">
                Alternative explanations
              </Label>
              <Textarea
                id="journal-alternatives"
                value={form.alternativeExplanations}
                onChange={(event) =>
                  field("alternativeExplanations", event.target.value)
                }
                placeholder="What are two or three other plausible explanations?"
                className="min-h-[80px]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="journal-action">Next action</Label>
              <Textarea
                id="journal-action"
                value={form.nextAction}
                onChange={(event) => field("nextAction", event.target.value)}
                placeholder="What small, observable action will you take?"
                className="min-h-[80px]"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="journal-attempt">
                Related ladder attempt{" "}
                <span className="font-normal text-[var(--muted)]">
                  (optional)
                </span>
              </Label>
              <select
                id="journal-attempt"
                value={form.ladderAttemptId}
                onChange={(event) =>
                  field("ladderAttemptId", event.target.value)
                }
                className="flex h-11 min-h-11 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-base text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30 sm:text-sm"
              >
                <option value="">No linked attempt</option>
                {attempts.slice(0, 30).map((attempt) => {
                  const step = growthPractice.ladderSteps.find(
                    (item) => item.id === attempt.stepId
                  );
                  return (
                    <option key={attempt.id} value={attempt.id}>
                      {step?.label ?? "Unknown step"} ·{" "}
                      {format(new Date(attempt.completedAt), "MMM d, yyyy")}
                    </option>
                  );
                })}
              </select>
            </div>
            <Button type="submit" variant="accent">
              <NotebookPen />
              Save journal entry
            </Button>
          </form>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-semibold tracking-tight">
            Journal history
          </h3>
          <span className="text-sm text-[var(--muted)]">
            {entries.length} entr{entries.length === 1 ? "y" : "ies"}
          </span>
        </div>
        {entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] p-5 text-sm text-[var(--muted)]">
            No entries yet. Use the form when an event keeps replaying in your
            mind.
          </p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => {
              const linkedAttempt = attemptLabel(entry.ladderAttemptId);
              return (
                <details
                  key={entry.id}
                  className="group rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                >
                  <summary className="flex cursor-pointer list-none items-start gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium">
                        {entry.fact}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {format(
                          new Date(entry.createdAt),
                          "MMM d, yyyy · HH:mm"
                        )}
                        {linkedAttempt ? ` · ${linkedAttempt}` : ""}
                      </p>
                    </div>
                    <ChevronDown className="mt-0.5 size-4 shrink-0 text-[var(--muted)] transition group-open:rotate-180" />
                  </summary>
                  <dl className="space-y-4 border-t border-[var(--border)] px-4 py-4 text-sm">
                    {[
                      ["Feeling", entry.feeling],
                      [
                        "Automatic interpretation",
                        entry.automaticInterpretation,
                      ],
                      [
                        "Alternative explanations",
                        entry.alternativeExplanations,
                      ],
                      ["Next action", entry.nextAction],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                          {label}
                        </dt>
                        <dd className="mt-1 whitespace-pre-wrap leading-relaxed">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
