"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Home,
  Map,
  Wrench,
  NotebookPen,
  GitMerge,
  History,
  MoreHorizontal,
  SunMedium,
  Sparkles,
  Sprout,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useIkigai } from "@/components/providers/ikigai-provider";

const NAV = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/daily", label: "Daily", icon: SunMedium },
  { href: "/growth", label: "Growth", icon: Sprout },
  { href: "/map", label: "Map", icon: Map },
  { href: "/skills", label: "Skills", icon: Wrench },
  { href: "/insights", label: "Insights", icon: GitMerge },
  { href: "/reflect", label: "Reflect", icon: Sparkles },
  { href: "/timeline", label: "Timeline", icon: History },
  { href: "/notes", label: "Notes", icon: NotebookPen },
] as const;

const PRIMARY = NAV.slice(0, 4);
const MORE = NAV.slice(4);

function routeActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const { persistEngine, ready } = useIkigai();
  const moreActive = MORE.some((item) => routeActive(pathname, item.href));

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[var(--background)]" />
        <div className="absolute -left-1/4 top-0 h-[55vh] w-[65vw] rounded-full bg-[var(--accent)]/[0.06] blur-3xl" />
        <div className="absolute -right-1/5 bottom-0 h-[45vh] w-[55vw] rounded-full bg-slate-400/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          }}
        />
      </div>

      <header className="sticky top-0 z-40 border-b border-[var(--border)]/80 bg-[var(--background)]/85 pt-safe-t backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-4xl items-center justify-between gap-3 px-4 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] lg:h-14 lg:px-6">
          <Link
            href="/"
            className="group inline-flex min-h-11 items-center"
          >
            <span className="font-display text-xl font-bold tracking-tight text-[var(--foreground)] transition group-hover:text-[var(--accent)]">
              Ikigai
            </span>
            <span className="ml-1.5 text-xs font-medium text-[var(--muted)]">
              2.0
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex">
            {NAV.map((item) => {
              const active = routeActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex min-h-11 items-center gap-1.5 rounded-md px-2.5 text-sm transition-colors",
                    active
                      ? "text-[var(--foreground)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-md bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-4xl flex-1 overflow-x-clip px-4 py-6 [overflow-wrap:anywhere] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] lg:px-6 lg:py-10">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-4xl border-t border-[var(--border)] px-4 pt-5 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] text-center text-xs leading-relaxed text-pretty text-[var(--muted)] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] lg:px-6 lg:pb-8 print:hidden">
        {ready
          ? persistEngine === "indexeddb"
            ? "Saved in this browser · IndexedDB · works offline"
            : "Saved in this browser · localStorage fallback · works offline"
          : "Loading saved data…"}
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)]/80 bg-[var(--background)]/92 pb-safe-b backdrop-blur-md lg:hidden print:hidden"
        aria-label="Primary"
      >
        <ul className="mx-auto grid max-w-4xl grid-cols-5">
          {PRIMARY.map((item) => {
            const Icon = item.icon;
            const active = routeActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium touch-manipulation",
                    active
                      ? "text-[var(--accent)]"
                      : "text-[var(--muted)]"
                  )}
                >
                  <Icon className="size-5" />
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              aria-expanded={moreOpen}
              aria-controls="more-nav"
              className={cn(
                "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium touch-manipulation",
                moreOpen || moreActive
                  ? "text-[var(--accent)]"
                  : "text-[var(--muted)]"
              )}
            >
              {moreOpen ? (
                <X className="size-5" />
              ) : (
                <MoreHorizontal className="size-5" />
              )}
              More
            </button>
          </li>
        </ul>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close more menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/25 lg:hidden"
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              id="more-nav"
              role="dialog"
              aria-label="More pages"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-50 mx-auto max-w-4xl px-3 pb-2 lg:hidden"
            >
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg">
                <ul className="divide-y divide-[var(--border)]">
                  {MORE.map((item) => {
                    const Icon = item.icon;
                    const active = routeActive(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex min-h-12 items-center gap-3 px-4 text-sm",
                            active
                              ? "bg-[var(--accent-soft)] text-[var(--foreground)]"
                              : "text-[var(--muted)]"
                          )}
                        >
                          <Icon className="size-4" />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
