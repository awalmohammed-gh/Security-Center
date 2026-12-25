"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/details";
import { Field, Textarea } from "@/components/ui/field";
import { Timestamp } from "@/components/ui/text";
import type { Note } from "@/domain/types";
import { describeError } from "@/services/errors";
import { noteSchema } from "@/validation";

interface NotesProps {
  notes: Note[];
  /** Missing when the member may only read. */
  onAdd?: (content: string) => Promise<unknown>;
  /** Lets a button elsewhere on the page find the text field. */
  fieldRef?: React.Ref<HTMLTextAreaElement>;
}

/** What investigators wrote, oldest first, and a field for the next note. Notes are never edited or removed. */
export function Notes({ notes, onAdd, fieldRef }: NotesProps) {
  return (
    <div className="grid gap-4">
      {notes.length === 0 ? (
        <p className="text-data text-muted">No notes yet.</p>
      ) : (
        <ol className="grid gap-4">
          {notes.map(({ id, authorName, createdAt, content }) => (
            <li key={id} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 text-data">
              <Avatar name={authorName} />
              <div className="grid gap-0.5">
                <p className="flex min-h-7 flex-wrap items-center justify-between gap-x-4">
                  <span className="font-medium">{authorName}</span>
                  <Timestamp iso={createdAt} className="text-muted" />
                </p>
                {/* Plain text: whatever was written is never interpreted as markup. */}
                <p className="break-words whitespace-pre-wrap text-secondary">{content}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {onAdd && <NoteForm onAdd={onAdd} fieldRef={fieldRef} />}
    </div>
  );
}

function NoteForm({ onAdd, fieldRef }: Required<Pick<NotesProps, "onAdd">> & Pick<NotesProps, "fieldRef">) {
  const formId = useId();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const checked = noteSchema.safeParse(text);
    if (!checked.success) return setError(checked.error.issues[0].message);
    setPending(true);
    setError(undefined);
    try {
      await onAdd(checked.data);
      setText("");
    } catch (failure) {
      // The text stays, so nothing has to be written twice.
      setError(describeError(failure).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <form id={formId} onSubmit={submit} noValidate className="grid gap-2">
      <Field label="Add a note" required error={error} hint="Saved with your name and the time. It cannot be changed later.">
        <Textarea ref={fieldRef} value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <Button type="submit" loading={pending} className="justify-self-start">
        Save note
      </Button>
    </form>
  );
}
