"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { Minus, Plus, Save } from "lucide-react";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GROWTH_ABILITIES } from "@/lib/growth-practice";
import type { AbilityAssessment, GrowthAbilityId } from "@/lib/types";

const CHART_LABELS: Record<GrowthAbilityId, string> = {
  "initiating-conversations": "Initiating",
  "expressing-needs-boundaries": "Boundaries",
  "maintaining-friendships": "Friendships",
  "handling-rejection": "Rejection",
  "managing-conflict": "Conflict",
  "daily-self-discipline": "Discipline",
  "exploring-the-world": "Exploring",
  "regulating-anxiety-shame": "Regulation",
};

function defaultScores(): AbilityAssessment["scores"] {
  return Object.fromEntries(
    GROWTH_ABILITIES.map(({ id }) => [id, 5])
  ) as AbilityAssessment["scores"];
}

export function AbilityAssessmentPanel() {
  const { growthPractice, setGrowthPractice } = useIkigai();
  const assessments = useMemo(
    () =>
      [...growthPractice.abilityAssessments].sort(
        (a, b) =>
          new Date(b.assessedAt).getTime() -
          new Date(a.assessedAt).getTime()
      ),
    [growthPractice.abilityAssessments]
  );
  const latest = assessments[0];
  const [scores, setScores] = useState<AbilityAssessment["scores"]>(
    latest ? { ...latest.scores } : defaultScores()
  );
  const [comparisonId, setComparisonId] = useState<string | null>(
    latest?.id ?? null
  );
  const comparison = assessments.find(
    (assessment) => assessment.id === comparisonId
  );
  const chartData = GROWTH_ABILITIES.map((ability) => ({
    ability: CHART_LABELS[ability.id],
    current: scores[ability.id],
    previous: comparison?.scores[ability.id],
  }));

  function setScore(id: GrowthAbilityId, value: number) {
    setScores((current) => ({ ...current, [id]: value }));
  }

  function saveAssessment() {
    setComparisonId(latest?.id ?? null);
    setGrowthPractice({
      ...growthPractice,
      abilityAssessments: [
        ...growthPractice.abilityAssessments,
        {
          id: nanoid(10),
          assessedAt: new Date().toISOString(),
          scores: { ...scores },
        },
      ],
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Ability assessment</CardTitle>
            <CardDescription className="mt-1">
              A directional check-in, not a verdict on your worth.
            </CardDescription>
          </div>
          {latest && (
            <span className="text-xs text-[var(--muted)]">
              Last saved {format(new Date(latest.assessedAt), "MMM d, yyyy")}
            </span>
          )}
        </div>
        <p className="pt-1 text-xs font-medium text-[var(--accent)]">
          Suggested update: once per quarter.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="h-[360px] w-full sm:h-[420px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart
              data={chartData}
              margin={{ top: 20, right: 36, bottom: 20, left: 36 }}
            >
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis
                dataKey="ability"
                tick={{ fill: "var(--muted)", fontSize: 11 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 10]}
                tickCount={6}
                tick={{ fill: "var(--muted)", fontSize: 10 }}
              />
              {comparison && (
                <Radar
                  name="Previous"
                  dataKey="previous"
                  stroke="var(--muted)"
                  fill="var(--muted)"
                  fillOpacity={0.08}
                  strokeDasharray="4 4"
                />
              )}
              <Radar
                name="Current"
                dataKey="current"
                stroke="var(--accent)"
                fill="var(--accent)"
                fillOpacity={0.24}
                strokeWidth={2}
              />
              <Tooltip
                contentStyle={{
                  borderColor: "var(--border)",
                  borderRadius: 8,
                  background: "var(--surface)",
                  color: "var(--foreground)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">Adjust scores</h3>
            <span className="text-xs text-[var(--muted)]">
              {comparison
                ? `Compared with ${format(
                    new Date(comparison.assessedAt),
                    "MMM d, yyyy"
                  )}`
                : "No previous assessment"}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {GROWTH_ABILITIES.map((ability) => {
              const score = scores[ability.id];
              const previousScore = comparison?.scores[ability.id];
              const change =
                previousScore === undefined ? null : score - previousScore;
              return (
                <div
                  key={ability.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium leading-snug">
                      {ability.label}
                    </p>
                    <span
                      className={`shrink-0 text-xs tabular-nums ${
                        change === null || change === 0
                          ? "text-[var(--muted)]"
                          : change > 0
                            ? "text-[var(--accent)]"
                            : "text-red-700"
                      }`}
                    >
                      {change === null
                        ? "New"
                        : `${change > 0 ? "+" : ""}${change}`}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setScore(ability.id, Math.max(1, score - 1))
                      }
                      disabled={score <= 1}
                      aria-label={`Decrease ${ability.label}`}
                    >
                      <Minus />
                    </Button>
                    <span className="text-lg font-semibold tabular-nums text-[var(--accent)]">
                      {score}
                      <span className="text-xs font-normal text-[var(--muted)]">
                        /10
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      onClick={() =>
                        setScore(ability.id, Math.min(10, score + 1))
                      }
                      disabled={score >= 10}
                      aria-label={`Increase ${ability.label}`}
                    >
                      <Plus />
                    </Button>
                  </div>
                  {previousScore !== undefined && (
                    <p className="mt-2 text-center text-[11px] text-[var(--muted)]">
                      Previous {previousScore}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <Button type="button" variant="accent" onClick={saveAssessment}>
          <Save />
          Save assessment snapshot
        </Button>
      </CardContent>
    </Card>
  );
}
