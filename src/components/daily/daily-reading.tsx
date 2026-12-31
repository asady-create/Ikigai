"use client";

import { useState, type FormEvent } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import { BookOpen, ChevronDown, Pencil, Plus, Save, X } from "lucide-react";
import { useIkigai } from "@/components/providers/ikigai-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { DailyItemNoteEditor } from "./daily-item-note";
import {
  normalizeBookTitle,
  readingSummary,
  renameReadingBookData,
} from "@/lib/daily";

export function DailyReadingInput({ dateKey }: { dateKey: string }) {
  const { readingBooks, readingLog, readingNotes, setReadingData } =
    useIkigai();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const todayIds = readingLog[dateKey] ?? [];
  const todayBooks = todayIds
    .map((id) => readingBooks.find((book) => book.id === id))
    .filter((book): book is NonNullable<typeof book> => Boolean(book));

  function addBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.normalize("NFKC").trim().replace(/\s+/g, " ");
    const normalizedTitle = normalizeBookTitle(cleanTitle);
    if (!normalizedTitle) return;
    const existing = readingBooks.find(
      (book) => book.normalizedTitle === normalizedTitle
    );
    const id = existing?.id ?? `book:${nanoid(10)}`;
    if (todayIds.includes(id)) {
      setMessage("Already recorded for today.");
      setTitle("");
      return;
    }

    const now = new Date().toISOString();
    const books = existing
      ? readingBooks
      : [
          ...readingBooks,
          {
            id,
            title: cleanTitle,
            normalizedTitle,
            createdAt: now,
            updatedAt: now,
          },
        ];
    setReadingData(books, {
      ...readingLog,
      [dateKey]: [...new Set([...todayIds, id])],
    }, readingNotes);
    setTitle("");
    setMessage("Saved for today.");
  }

  function saveDailyNote(bookId: string, text: string) {
    setReadingData(readingBooks, readingLog, {
      ...readingNotes,
      [dateKey]: {
        ...(readingNotes[dateKey] ?? {}),
        [bookId]: { text, updatedAt: new Date().toISOString() },
      },
    });
  }

  return (
    <div className="mb-2 ml-8 space-y-3">
      <form onSubmit={addBook} className="space-y-1.5">
        <Label htmlFor="book-read-today" className="text-xs text-[var(--muted)]">
          Book read today
        </Label>
        <div className="flex gap-2">
          <Input
            id="book-read-today"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setMessage(null);
            }}
            placeholder="e.g. Atomic Habits"
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={!title.trim()}
          >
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
      {todayBooks.length > 0 && (
        <ul className="space-y-2">
          {todayBooks.map((book) => (
            <li
              key={book.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3"
            >
              <p className="text-sm font-medium text-[var(--foreground)]">
                {book.title}
              </p>
              <DailyItemNoteEditor
                id={`book-note-${encodeURIComponent(book.id)}`}
                initialText={readingNotes[dateKey]?.[book.id]?.text ?? ""}
                onSave={(text) => saveDailyNote(book.id, text)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ReadingHistory() {
  const { readingBooks, readingLog, readingNotes, setReadingData } =
    useIkigai();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [editMessage, setEditMessage] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);
  const summary = readingSummary(readingBooks, readingLog);

  function beginEdit(id: string, title: string) {
    setEditingId(id);
    setDraftTitle(title);
    setEditMessage(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftTitle("");
    setEditMessage(null);
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId) return;
    const renamed = renameReadingBookData(
      readingBooks,
      readingLog,
      editingId,
      draftTitle
    );
    if (!renamed) {
      setEditMessage("Use a non-empty title that is not already in history.");
      return;
    }
    setReadingData(renamed.books, renamed.log, readingNotes);
    cancelEdit();
  }

  function saveHistoricalNote(
    dateKey: string,
    bookId: string,
    text: string
  ) {
    setReadingData(readingBooks, readingLog, {
      ...readingNotes,
      [dateKey]: {
        ...(readingNotes[dateKey] ?? {}),
        [bookId]: { text, updatedAt: new Date().toISOString() },
      },
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            Reading history
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Distinct reading days per book. Repeated saves on one day count
            once.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setHistoryOpen((open) => !open)}
          aria-expanded={historyOpen}
          aria-controls="reading-history-panel"
          aria-label={`${historyOpen ? "Collapse" : "Expand"} reading history`}
        >
          {historyOpen ? "Collapse" : "Expand"}
          <ChevronDown
            className={historyOpen ? "rotate-180 transition" : "transition"}
          />
        </Button>
      </div>

      <div id="reading-history-panel" hidden={!historyOpen}>
      {summary.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed border-[var(--border)] px-4 py-5 text-sm text-[var(--muted)]">
          <BookOpen className="mt-0.5 size-4 shrink-0" />
          <p>Record a book under today’s Reading habit to begin your history.</p>
        </div>
      ) : (
        <div>
          {editMessage && (
            <p role="alert" className="mb-2 text-sm text-red-700">
              {editMessage}
            </p>
          )}
          <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {summary.map((book) => {
              const dailyNotes = Object.entries(readingNotes)
                .flatMap(([dateKey, notes]) => {
                  const text = notes[book.id]?.text.trim();
                  return text ? [{ dateKey, text }] : [];
                })
                .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

              return (
                <li key={book.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-4">
                    {editingId === book.id ? (
                      <form
                        onSubmit={saveEdit}
                        className="flex min-w-0 flex-1 items-center gap-2"
                      >
                        <Input
                          value={draftTitle}
                          onChange={(event) => {
                            setDraftTitle(event.target.value);
                            setEditMessage(null);
                          }}
                          aria-label="Edit book title"
                          autoFocus
                        />
                        <Button
                          type="submit"
                          variant="accent"
                          size="icon"
                          disabled={!draftTitle.trim()}
                          aria-label="Save book title"
                        >
                          <Save />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={cancelEdit}
                          aria-label="Cancel editing book"
                        >
                          <X />
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[var(--foreground)]">
                            {book.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            Last read{" "}
                            {format(
                              new Date(`${book.lastReadDate}T12:00:00`),
                              "MMM d, yyyy"
                            )}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm tabular-nums text-[var(--muted)]">
                          <strong className="font-semibold text-[var(--foreground)]">
                            {book.dayCount}
                          </strong>{" "}
                          day{book.dayCount === 1 ? "" : "s"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => beginEdit(book.id, book.title)}
                          aria-label={`Edit ${book.title}`}
                        >
                          <Pencil />
                        </Button>
                      </>
                    )}
                  </div>

                  {dailyNotes.length > 0 && (
                    <details className="group mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                      <summary
                        aria-label={`Review ${dailyNotes.length} daily note${dailyNotes.length === 1 ? "" : "s"} for ${book.title}`}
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
                              id={`history-book-note-${encodeURIComponent(book.id)}-${note.dateKey}`}
                              initialText={note.text}
                              editOnRequest
                              onSave={(text) =>
                                saveHistoricalNote(
                                  note.dateKey,
                                  book.id,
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
