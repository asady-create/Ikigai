"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Footprints, ShieldCheck, Sprout } from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { cn } from "@/lib/utils";
import { GrowthToday } from "./growth-today";
import { SocialLadder } from "./social-ladder";
import { GrowthReview } from "./growth-review";
import { SafetyAgencyCheckIn } from "./safety-agency-check-in";

type GrowthTab = "today" | "safety" | "ladder" | "review";

const TABS: Array<{
  id: GrowthTab;
  label: string;
  icon: typeof Sprout;
}> = [
  { id: "today", label: "Today", icon: Sprout },
  { id: "safety", label: "Safety", icon: ShieldCheck },
  { id: "ladder", label: "Ladder", icon: Footprints },
  { id: "review", label: "Review", icon: BookOpen },
];

export function GrowthPage() {
  const { ready } = useIkigai();
  const [tab, setTab] = useState<GrowthTab>("today");

  if (!ready) {
    return (
      <div className="animate-pulse space-y-4 py-8">
        <div className="h-10 w-48 rounded bg-[var(--surface-2)]" />
        <div className="h-28 rounded-xl bg-[var(--surface-2)]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="pt-2 sm:pt-4">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="font-display text-sm font-semibold tracking-[0.18em] text-[var(--accent)] uppercase"
        >
          Growth Practice
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 font-display text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl"
        >
          Practice in the real world
        </motion.h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          Small repetitions for social confidence, emotional steadiness, and
          lived experience. Track whether you showed up—not whether it was
          perfect.
        </p>
      </section>

      <div
        className="grid grid-cols-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 sm:grid-cols-4"
        role="tablist"
        aria-label="Growth Practice sections"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
                active
                  ? "bg-[var(--background)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === "today" && <GrowthToday />}
        {tab === "safety" && <SafetyAgencyCheckIn />}
        {tab === "ladder" && <SocialLadder />}
        {tab === "review" && <GrowthReview />}
      </motion.div>
    </div>
  );
}
