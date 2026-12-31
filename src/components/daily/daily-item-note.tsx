"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";

interface DailyItemNoteProps {
  id: string;
  initialText: string;
  onSave: (text: string) => void;
  editOnRequest?: boolean;
}

export function DailyItemNoteEditor({
  id,
  initialText,
  onSave,
  editOnRequest = false,
}: DailyItemNoteProps) {
  const [draft, setDraft] = useState(initialText);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(!editOnRequest);

  useEffect(() => {
    setDraft(initialText);
  }, [initialText]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    onSave(text);
    setDraft(text);
    setSaved(true);
    if (editOnRequest) setEditing(false);
  }

  const changed = draft.trim() !== initialText;

  if (editOnRequest && !editing) {
    return (
      <div className="mt-2 space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 flex-1 break-words whitespace-pre-wrap text-sm leading-relaxed">
            {initialText}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(true);
              setSaved(false);
            }}
          >
            <Pencil />
            Edit
          </Button>
        </div>
        {saved && (
          <p role="status" className="text-xs text-[var(--muted)]">
            Note saved.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-1.5">
      <Label htmlFor={id} className="text-xs text-[var(--muted)]">
        Daily note <span className="font-normal">(optional)</span>
      </Label>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
        <Textarea
          id={id}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setSaved(false);
          }}
          placeholder="What did you read, learn, or build today?"
          className="min-h-[64px]"
        />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={!changed}
        >
          <Save />
          Save note
        </Button>
        {editOnRequest && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setDraft(initialText);
              setEditing(false);
            }}
          >
            <X />
            Cancel
          </Button>
        )}
      </div>
      {saved && (
        <p role="status" className="text-xs text-[var(--muted)]">
          Note saved.
        </p>
      )}
    </form>
  );
}
