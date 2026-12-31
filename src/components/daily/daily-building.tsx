"use client";

import { useState, type FormEvent } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { ChevronDown, Hammer, Pencil, Plus, Save, X } from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { DailyItemNoteEditor } from "./daily-item-note";
import {
  buildingSummary,
  normalizeProjectName,
  renameBuildingProjectData,
} from "@/lib/daily";

export function DailyBuildingInput({ dateKey }: { dateKey: string }) {
  const {
    buildingProjects,
    buildingLog,
    buildingNotes,
    setBuildingData,
  } = useIkigai();
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const todayIds = buildingLog[dateKey] ?? [];
  const todayProjects = todayIds
    .map((id) => buildingProjects.find((project) => project.id === id))
    .filter(
      (project): project is NonNullable<typeof project> => Boolean(project)
    );

  function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.normalize("NFKC").trim().replace(/\s+/g, " ");
    const normalizedName = normalizeProjectName(cleanName);
    if (!normalizedName) return;
    const existing = buildingProjects.find(
      (project) => project.normalizedName === normalizedName
    );
    const id = existing?.id ?? `project:${nanoid(10)}`;
    if (todayIds.includes(id)) {
      setMessage("Already recorded for today.");
      setName("");
      return;
    }

    const now = new Date().toISOString();
    const projects = existing
      ? buildingProjects
      : [
          ...buildingProjects,
          {
            id,
            name: cleanName,
            normalizedName,
            createdAt: now,
            updatedAt: now,
          },
        ];

    setBuildingData(projects, {
      ...buildingLog,
      [dateKey]: [...new Set([...todayIds, id])],
    }, buildingNotes);
    setName("");
    setMessage("Saved for today.");
  }

  function saveDailyNote(projectId: string, text: string) {
    setBuildingData(buildingProjects, buildingLog, {
      ...buildingNotes,
      [dateKey]: {
        ...(buildingNotes[dateKey] ?? {}),
        [projectId]: { text, updatedAt: new Date().toISOString() },
      },
    });
  }

  return (
    <div className="mb-2 ml-8 space-y-3">
      <form onSubmit={addProject} className="space-y-1.5">
        <Label
          htmlFor="project-built-today"
          className="text-xs text-[var(--muted)]"
        >
          Project worked on today
        </Label>
        <div className="flex gap-2">
          <Input
            id="project-built-today"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setMessage(null);
            }}
            placeholder="e.g. Ikigai"
          />
          <Button type="submit" variant="secondary" disabled={!name.trim()}>
            <Plus />
            Save
          </Button>
        </div>
      </form>
      {message && (
        <p role="status" className="text-xs text-[var(--muted)]">
          {message}
        </p>
      )}
      {todayProjects.length > 0 && (
        <ul className="space-y-2">
          {todayProjects.map((project) => (
            <li
              key={project.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3"
            >
              <p className="text-sm font-medium text-[var(--foreground)]">
                {project.name}
              </p>
              <DailyItemNoteEditor
                id={`project-note-${encodeURIComponent(project.id)}`}
                initialText={buildingNotes[dateKey]?.[project.id]?.text ?? ""}
                onSave={(text) => saveDailyNote(project.id, text)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function BuildingHistory() {
  const {
    buildingProjects,
    buildingLog,
    buildingNotes,
    setBuildingData,
  } = useIkigai();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [editMessage, setEditMessage] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);
  const summary = buildingSummary(buildingProjects, buildingLog);

  function beginEdit(id: string, name: string) {
    setEditingId(id);
    setDraftName(name);
    setEditMessage(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftName("");
    setEditMessage(null);
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId) return;
    const renamed = renameBuildingProjectData(
      buildingProjects,
      buildingLog,
      editingId,
      draftName
    );
    if (!renamed) {
      setEditMessage("Use a non-empty name that is not already in history.");
      return;
    }
    setBuildingData(renamed.projects, renamed.log, buildingNotes);
    cancelEdit();
  }

  function saveHistoricalNote(
    dateKey: string,
    projectId: string,
    text: string
  ) {
    setBuildingData(buildingProjects, buildingLog, {
      ...buildingNotes,
      [dateKey]: {
        ...(buildingNotes[dateKey] ?? {}),
        [projectId]: { text, updatedAt: new Date().toISOString() },
      },
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            Project history
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Distinct building days per project. Repeated saves on one day count
            once.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setHistoryOpen((open) => !open)}
          aria-expanded={historyOpen}
          aria-controls="project-history-panel"
          aria-label={`${historyOpen ? "Collapse" : "Expand"} project history`}
        >
          {historyOpen ? "Collapse" : "Expand"}
          <ChevronDown
            className={historyOpen ? "rotate-180 transition" : "transition"}
          />
        </Button>
      </div>

      <div id="project-history-panel" hidden={!historyOpen}>
      {summary.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed border-[var(--border)] px-4 py-5 text-sm text-[var(--muted)]">
          <Hammer className="mt-0.5 size-4 shrink-0" />
          <p>
            Record a project under today&apos;s Building activity to begin your
            history.
          </p>
        </div>
      ) : (
        <div>
          {editMessage && (
            <p role="alert" className="mb-2 text-sm text-red-700">
              {editMessage}
            </p>
          )}
          <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {summary.map((project) => {
              const dailyNotes = Object.entries(buildingNotes)
                .flatMap(([dateKey, notes]) => {
                  const text = notes[project.id]?.text.trim();
                  return text ? [{ dateKey, text }] : [];
                })
                .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

              return (
                <li key={project.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-4">
                    {editingId === project.id ? (
                      <form
                        onSubmit={saveEdit}
                        className="flex min-w-0 flex-1 items-center gap-2"
                      >
                        <Input
                          value={draftName}
                          onChange={(event) => {
                            setDraftName(event.target.value);
                            setEditMessage(null);
                          }}
                          aria-label="Edit project name"
                          autoFocus
                        />
                        <Button
                          type="submit"
                          variant="accent"
                          size="icon"
                          disabled={!draftName.trim()}
                          aria-label="Save project name"
                        >
                          <Save />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={cancelEdit}
                          aria-label="Cancel editing project"
                        >
                          <X />
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[var(--foreground)]">
                            {project.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            Last worked on{" "}
                            {format(
                              new Date(`${project.lastWorkedDate}T12:00:00`),
                              "MMM d, yyyy"
                            )}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm tabular-nums text-[var(--muted)]">
                          <strong className="font-semibold text-[var(--foreground)]">
                            {project.dayCount}
                          </strong>{" "}
                          day{project.dayCount === 1 ? "" : "s"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            beginEdit(project.id, project.name)
                          }
                          aria-label={`Edit ${project.name}`}
                        >
                          <Pencil />
                        </Button>
                      </>
                    )}
                  </div>

                  {dailyNotes.length > 0 && (
                    <details className="group mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                      <summary
                        aria-label={`Review ${dailyNotes.length} daily note${dailyNotes.length === 1 ? "" : "s"} for ${project.name}`}
                        className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-medium"
                      >
                        Daily notes ({dailyNotes.length})
                        <ChevronDown className="size-4 text-[var(--muted)] transition group-open:rotate-180" />
                      </summary>
                      <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                        {dailyNotes.map((note) => (
                          <li key={note.dateKey} className="px-3 py-3">
                            <p className="text-xs font-semibold text-[var(--muted)]">
                              {format(
                                new Date(`${note.dateKey}T12:00:00`),
                                "MMM d, yyyy"
                              )}
                            </p>
                            <DailyItemNoteEditor
                              id={`history-project-note-${encodeURIComponent(project.id)}-${note.dateKey}`}
                              initialText={note.text}
                              editOnRequest
                              onSave={(text) =>
                                saveHistoricalNote(
                                  note.dateKey,
                                  project.id,
                                  text
                                )
                              }
                            />
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      </div>
    </section>
  );
}
