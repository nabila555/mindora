"use client";

import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { saveNoteAction } from "../actions";
import { editorExtensions, type EditorDoc } from "../content";
import { useAutosave } from "../hooks/use-autosave";
import { NOTE_TITLE_MAX } from "../schemas";
import { EditorToolbar } from "./editor-toolbar";
import { SaveIndicator } from "./save-indicator";

type NoteEditorProps = {
  noteId: string;
  initialTitle: string;
  initialContent: EditorDoc;
  titlePlaceholder?: string;
};

type Draft = { title: string; content: EditorDoc };

/**
 * Title and rich-text body of a note, saved automatically while typing.
 * Ctrl/⌘+S saves immediately.
 */
export function NoteEditor({
  noteId,
  initialTitle,
  initialContent,
  titlePlaceholder = "Untitled",
}: NoteEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const draftRef = useRef<Draft>({ title: initialTitle, content: initialContent });

  const save = useCallback(
    (draft: Draft) => saveNoteAction({ id: noteId, title: draft.title, content: draft.content }),
    [noteId],
  );
  const { status, error, queue, flush } = useAutosave<Draft>({ save });

  const editor = useEditor({
    // Rendered on the client only, so server HTML never mismatches.
    immediatelyRender: false,
    extensions: [...editorExtensions, Placeholder.configure({ placeholder: "Start writing…" })],
    content: initialContent,
    editorProps: {
      attributes: {
        id: "note-content",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Note content",
        class: "note-content min-h-[50vh] outline-none",
      },
    },
    onUpdate: ({ editor: current }) => {
      draftRef.current = { ...draftRef.current, content: current.getJSON() as EditorDoc };
      queue(draftRef.current);
    },
  });

  useEffect(() => {
    function saveNow(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void flush();
      }
    }
    window.addEventListener("keydown", saveNow);
    return () => window.removeEventListener("keydown", saveNow);
  }, [flush]);

  function changeTitle(value: string) {
    setTitle(value);
    draftRef.current = { ...draftRef.current, title: value };
    queue(draftRef.current);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="sticky top-12 z-[5] -mx-2 flex flex-wrap items-center justify-between gap-2 border-b bg-background/95 px-2 py-1.5 backdrop-blur">
        {editor ? <EditorToolbar editor={editor} /> : <Skeleton className="h-7 w-72" />}
        <SaveIndicator status={status} error={error} onRetry={() => void flush()} />
      </div>

      <input
        value={title}
        onChange={(event) => changeTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            editor?.commands.focus("start");
          }
        }}
        maxLength={NOTE_TITLE_MAX}
        placeholder={titlePlaceholder}
        aria-label="Title"
        className="w-full bg-transparent text-2xl font-semibold outline-none placeholder:text-muted-foreground/60 sm:text-3xl"
      />

      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        <div className="flex flex-col gap-3" aria-busy aria-label="Loading editor">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      )}
    </div>
  );
}
