import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-lg py-4 sm:py-8">
      <p className="font-display text-sm font-semibold tracking-[0.18em] text-[var(--accent)] uppercase">
        Offline
      </p>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
        This page isn’t cached yet
      </h1>
      <p className="mt-3 text-[var(--muted)]">
        Your notes and map still live on this device. Open a page you’ve already
        visited, or reconnect and try again.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center font-medium text-[var(--accent)]"
      >
        Back to Overview
      </Link>
    </div>
  );
}
