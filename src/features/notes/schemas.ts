import { z } from "zod";

import { parseEditorDoc, type EditorDoc } from "./content";

export const NOTE_TITLE_MAX = 300;
export const QUICK_CAPTURE_MAX = 10_000;

export const idSchema = z.uuid({ error: "That item doesn't exist." });

/** Kinds a user can create or switch between by hand. Bookmarks and journal entries have their own flows. */
export const writableKindSchema = z.enum(["note", "idea"]);

export const noteTitleSchema = z
  .string()
  .max(NOTE_TITLE_MAX, `Titles can be up to ${NOTE_TITLE_MAX} characters.`)
  .transform((value) => value.trim());

export const editorDocSchema = z.custom<EditorDoc>().transform((value, context) => {
  const doc = parseEditorDoc(value);
  if (!doc) {
    context.addIssue({ code: "custom", message: "The note's content couldn't be read." });
    return z.NEVER;
  }
  return doc;
});

export const createNoteSchema = z.object({
  kind: writableKindSchema.default("note"),
  collectionId: idSchema.optional(),
});

export const saveNoteSchema = z.object({
  id: idSchema,
  title: noteTitleSchema,
  content: editorDocSchema,
});

export const updateNoteSchema = z.object({
  id: idSchema,
  kind: writableKindSchema.optional(),
  isPinned: z.boolean().optional(),
  collectionId: idSchema.nullable().optional(),
});

export const archiveSchema = z.object({
  id: idSchema,
  archived: z.boolean(),
});

export const noteTagSchema = z.object({
  noteId: idSchema,
  tagId: idSchema,
});

export const quickCaptureSchema = z.object({
  text: z
    .string({ error: "Write something to capture." })
    .trim()
    .min(1, "Write something to capture.")
    .max(
      QUICK_CAPTURE_MAX,
      `Keep captures under ${QUICK_CAPTURE_MAX.toLocaleString("en")} characters.`,
    ),
});

export type SaveNoteInput = z.infer<typeof saveNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
