"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Download, HardDrive, Upload } from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createBackupFile } from "@/lib/backup";

export function DataBackupCard() {
  const {
    data,
    restoreBackup,
    diskAvailable,
    diskPath,
    exportDiskBackup,
    importDiskBackup,
    refreshDiskInfo,
  } = useIkigai();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void refreshDiskInfo();
  }, [refreshDiskInfo]);

  function exportBackup() {
    setError(null);
    const backup = createBackupFile(data);
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ikigai-backup-${format(new Date(), "yyyy-MM-dd")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("Backup downloaded. Keep this file to restore on another computer.");
  }

  async function importBackup(file: File | null) {
    if (!file) return;
    setError(null);
    setMessage(null);
    const confirmed = window.confirm(
      "Replace all Ikigai data on this computer with the backup? This cannot be undone from the app."
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      await restoreBackup(parsed);
      setMessage("Backup restored. Reloading…");
      window.setTimeout(() => {
        window.location.reload();
      }, 400);
    } catch (err) {
      setBusy(false);
      setError(
        err instanceof Error ? err.message : "Could not import that backup."
      );
    }
  }

  async function saveToProjectFile() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      await exportDiskBackup();
      setMessage("Saved a copy to data/ikigai-store.json in this project.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not write the project backup file."
      );
    } finally {
      setBusy(false);
    }
  }

  async function loadFromProjectFile() {
    setError(null);
    setMessage(null);
    const confirmed = window.confirm(
      "Replace the data in this browser with data/ikigai-store.json?"
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      await importDiskBackup();
      setMessage("Loaded the project file. Reloading…");
      window.setTimeout(() => {
        window.location.reload();
      }, 400);
    } catch (err) {
      setBusy(false);
      setError(
        err instanceof Error
          ? err.message
          : "Could not read the project backup file."
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Backup</CardTitle>
        <CardDescription>
          The app saves in this browser (IndexedDB) and works offline. Use a
          JSON backup to move to another computer. On a desktop run of this
          project you can also copy to data/ikigai-store.json.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="accent"
            onClick={exportBackup}
            disabled={busy}
          >
            <Download />
            Export backup
          </Button>
          <label className="inline-flex h-11 min-h-11 cursor-pointer items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-2)]">
            <Upload className="size-4" />
            Import backup
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                void importBackup(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
          </label>
        </div>
        {diskAvailable && (
          <div className="space-y-2 rounded-md border border-[var(--border)] p-3">
            <p className="text-sm font-medium text-[var(--foreground)]">
              Desktop project file
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => void saveToProjectFile()}
                disabled={busy}
              >
                <HardDrive />
                Save to project folder
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void loadFromProjectFile()}
                disabled={busy}
              >
                <Upload />
                Load from project folder
              </Button>
            </div>
            {diskPath && (
              <p className="break-all font-mono text-xs text-[var(--muted)]">
                {diskPath}
              </p>
            )}
          </div>
        )}
        {message && (
          <p role="status" className="text-sm text-[var(--accent)]">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <p className="text-xs text-[var(--muted)]">
          This replaces map, daily, growth, notes, and current focus. The
          Overview “Export markdown” button is only a readable snapshot, not a
          restore file.
        </p>
      </CardContent>
    </Card>
  );
}
