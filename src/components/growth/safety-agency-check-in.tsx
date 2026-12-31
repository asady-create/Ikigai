"use client";

import { useMemo, useState, type FormEvent } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { ChevronDown, ShieldCheck, Trash2 } from "lucide-react";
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
import type { PresentDanger, SafetyCheckIn } from "@/lib/types";
import { cn } from "@/lib/utils";

const BODY_RESPONSES = [
  "Vigilant",
  "Anxious",
  "Tense",
  "Frozen or blank",
  "Want to move closer",
  "Want more distance",
] as const;

const NEEDS = [
  "Attention",
  "Care",
  "Reassurance",
  "Approval",
  "Security",
  "Space",
] as const;

const DANGER_OPTIONS: Array<{
  value: PresentDanger;
  label: string;
  detail: string;
}> = [
  { value: "yes", label: "Yes", detail: "Act for safety first" },
  { value: "unsure", label: "Unsure", detail: "Pause and gather information" },
  { value: "no", label: "No", detail: "This may be an old alarm" },
];

const EMPTY_FORM = {
  situation: "",
  bodyResponses: [] as string[],
  bodyResponseNote: "",
  dangerNow: "" as PresentDanger | "",
  needs: [] as string[],
  chosenAction: "",
  anxietyBefore: 3,
  anxietyAfter: 3,
};

function toggleItem(items: string[], item: string): string[] {
  return items.includes(item)
    ? items.filter((value) => value !== item)
    : [...items, item];
}

function topLabel(entries: SafetyCheckIn[], key: "needs" | "bodyResponses") {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const item of entry[key]) {
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
}

export function SafetyAgencyCheckIn() {
  const { growthPractice, setGrowthPractice } = useIkigai();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const entries = useMemo(
    () =>
      [...growthPractice.safetyCheckIns].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [growthPractice.safetyCheckIns]
  );

  const averageChange =
    entries.length === 0
      ? 0
      : entries.reduce(
          (sum, entry) => sum + entry.anxietyAfter - entry.anxietyBefore,
          0
        ) / entries.length;

  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.situation.trim() || !form.chosenAction.trim()) {
      setError("Describe the situation and one choice you can make.");
      return;
    }
    if (form.bodyResponses.length === 0 || form.needs.length === 0) {
      setError("Choose at least one body response and one need.");
      return;
    }
    if (!form.dangerNow) {
      setError("Choose whether there is danger right now.");
      return;
    }

    const now = new Date().toISOString();
    const entry: SafetyCheckIn = {
      id: nanoid(10),
      situation: form.situation.trim(),
      bodyResponses: form.bodyResponses,
      bodyResponseNote: form.bodyResponseNote.trim(),
      dangerNow: form.dangerNow as PresentDanger,
      needs: form.needs,
      chosenAction: form.chosenAction.trim(),
      anxietyBefore: form.anxietyBefore,
      anxietyAfter: form.anxietyAfter,
      createdAt: now,
    };

    setGrowthPractice({
      ...growthPractice,
      safetyCheckIns: [entry, ...growthPractice.safetyCheckIns],
    });
    setForm(EMPTY_FORM);
    setError(null);
  }

  function deleteEntry(id: string) {
    if (!window.confirm("Delete this private check-in permanently?")) return;
    setGrowthPractice({
      ...growthPractice,
      safetyCheckIns: growthPractice.safetyCheckIns.filter(
        (entry) => entry.id !== id
      ),
      deletedSafetyCheckInIds: [
        ...new Set([...growthPractice.deletedSafetyCheckInIds, id]),
      ],
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-[var(--accent)]" />
            Ground before you reflect
          </CardTitle>
          <CardDescription>
            Feel your feet, look around the room, and make your exhale slightly
            longer. You may stop at any time. If danger is present, prioritize
            reaching safety or support instead of completing this form.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Safety &amp; Agency Check-in</CardTitle>
          <CardDescription>
            Notice the alarm, check the present, name the need, and make one
            choice. This is a reflection tool, not a diagnosis or therapy.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveEntry} className="space-y-6">
            <div className="space-y-1.5">
              <Label htmlFor="safety-situation">1. What happened?</Label>
              <Textarea
                id="safety-situation"
                value={form.situation}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    situation: event.target.value,
                  }))
                }
                placeholder="Describe the observable situation briefly."
                className="min-h-[88px]"
                required
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                2. What did your body notice?
              </legend>
              <div className="flex flex-wrap gap-2">
                {BODY_RESPONSES.map((item) => {
                  const selected = form.bodyResponses.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          bodyResponses: toggleItem(
                            current.bodyResponses,
                            item
                          ),
                        }))
                      }
                      className={cn(
                        "min-h-11 rounded-full border px-3 py-2 text-sm transition",
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]"
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <Textarea
                aria-label="Other body sensations"
                value={form.bodyResponseNote}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    bodyResponseNote: event.target.value,
                  }))
                }
                placeholder="Other sensations or urges (optional)"
                className="min-h-[68px]"
              />
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                3. Is there danger right now?
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {DANGER_OPTIONS.map((option) => {
                  const selected = form.dangerNow === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          dangerNow: option.value,
                        }))
                      }
                      className={cn(
                        "min-h-11 rounded-lg border p-3 text-left transition",
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent)]/10"
                          : "border-[var(--border)] bg-[var(--surface)]"
                      )}
                    >
                      <span className="block text-sm font-semibold">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[var(--muted)]">
                        {option.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                4. What do you need?
              </legend>
              <div className="flex flex-wrap gap-2">
                {NEEDS.map((item) => {
                  const selected = form.needs.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          needs: toggleItem(current.needs, item),
                        }))
                      }
                      className={cn(
                        "min-h-11 rounded-full border px-3 py-2 text-sm transition",
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]"
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-1.5">
              <Label htmlFor="safety-action">
                5. What is one choice you can make?
              </Label>
              <Textarea
                id="safety-action"
                value={form.chosenAction}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    chosenAction: event.target.value,
                  }))
                }
                placeholder="For example: move seats, state a preference, ask a question, or rest."
                className="min-h-[80px]"
                required
              />
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">
                6. How strong was the anxiety?
              </legend>
              {(
                [
                  ["Before the choice", "anxietyBefore"],
                  ["After the choice", "anxietyAfter"],
                ] as const
              ).map(([label, key]) => (
                <div
                  key={key}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1"
                >
                  <Label htmlFor={key}>{label}</Label>
                  <span className="text-sm font-semibold">
                    {form[key]} / 5
                  </span>
                  <input
                    id={key}
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={form[key]}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        [key]: Number(event.target.value),
                      }))
                    }
                    className="col-span-2 h-11 w-full accent-[var(--accent)]"
                  />
                </div>
              ))}
            </fieldset>

            {error && <p className="text-sm text-red-700">{error}</p>}
            <Button type="submit" variant="accent">
              <ShieldCheck />
              Save private check-in
            </Button>
            <p className="text-xs text-[var(--muted)]">
              Saved with the rest of this app&apos;s data. This feature does not
              send your entry to an AI service.
            </p>
          </form>
        </CardContent>
      </Card>

      {entries.length >= 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Patterns so far</CardTitle>
            <CardDescription>
              Descriptive patterns only—not clinical conclusions.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                Common response
              </p>
              <p className="mt-1 text-sm font-medium">
                {topLabel(entries, "bodyResponses")}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                Common need
              </p>
              <p className="mt-1 text-sm font-medium">
                {topLabel(entries, "needs")}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                Average anxiety change
              </p>
              <p className="mt-1 text-sm font-medium">
                {averageChange === 0
                  ? "No change"
                  : `${averageChange > 0 ? "+" : ""}${averageChange.toFixed(
                      1
                    )} points`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-semibold tracking-tight">
            Check-in history
          </h3>
          <span className="text-sm text-[var(--muted)]">
            {entries.length} entr{entries.length === 1 ? "y" : "ies"}
          </span>
        </div>
        {entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] p-5 text-sm text-[var(--muted)]">
            No check-ins yet. Use this when an old alarm seems to limit your
            choices.
          </p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => (
              <details
                key={entry.id}
                className="group rounded-xl border border-[var(--border)] bg-[var(--surface)]"
              >
                <summary className="flex cursor-pointer list-none items-start gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium">
                      {entry.situation}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {format(
                        new Date(entry.createdAt),
                        "MMM d, yyyy · HH:mm"
                      )}{" "}
                      · Anxiety {entry.anxietyBefore} → {entry.anxietyAfter}
                    </p>
                  </div>
                  <ChevronDown className="mt-0.5 size-4 shrink-0 text-[var(--muted)] transition group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t border-[var(--border)] px-4 py-4">
                  <dl className="space-y-4 text-sm">
                    {[
                      [
                        "Body response",
                        [
                          ...entry.bodyResponses,
                          entry.bodyResponseNote,
                        ]
                          .filter(Boolean)
                          .join(", "),
                      ],
                      [
                        "Present danger",
                        entry.dangerNow === "no"
                          ? "No — possible old alarm"
                          : entry.dangerNow === "yes"
                            ? "Yes"
                            : "Unsure",
                      ],
                      ["Needs", entry.needs.join(", ")],
                      ["Chosen action", entry.chosenAction],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">
                          {label}
                        </dt>
                        <dd className="mt-1 whitespace-pre-wrap leading-relaxed">
                          {value || "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteEntry(entry.id)}
                  >
                    <Trash2 />
                    Delete entry
                  </Button>
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
