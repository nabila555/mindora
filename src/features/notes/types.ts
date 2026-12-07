import { z } from "zod";

import { formatJournalDate } from "@/lib/dates";
import type { Enums } from "@/types/db";

import type { EditorDoc } from "./content";

export type NoteKind = Enums<"note_kind">;

export type TagRef = { id: string; name: string };

/** Page details saved with a bookmark. Every field is optional: pages often omit them. */
export const urlMetaSchema = z.object({
  title: z.string().max(300).optional(),
  description: z.string().max(500).optional(),
  siteName: z.string().max(100).optional(),
  iconUrl: z.url().max(2048).optional(),
});
export type UrlMeta = z.infer<typeof urlMetaSchema>;

/** Reads `notes.url_meta`, ignoring anything that doesn't match the expected shape. */
export function parseUrlMeta(value: unknown): UrlMeta | null {
  const parsed = urlMetaSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type NoteSummary = {
  id: string;
  kind: NoteKind;
  title: string;
  excerpt: string;
  url: string | null;
  urlMeta: UrlMeta | null;
  /** Set for journal entries only. */
  journalDate: string | null;
  isPinned: boolean;
  collectionId: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
  updatedAt: string;
  tags: TagRef[];
};

export type NoteDetail = NoteSummary & {
  content: EditorDoc;
  createdAt: string;
};

export const KIND_LABELS: Record<NoteKind, string> = {
  note: "Note",
  idea: "Idea",
  bookmark: "Bookmark",
  journal: "Journal entry",
};

/** What to show when a note has no title yet. */
export function displayTitle(
  note: Pick<NoteSummary, "title" | "kind" | "urlMeta" | "url"> & {
    journalDate?: string | null;
  },
): string {
  if (note.title.trim()) return note.title;
  if (note.kind === "bookmark") return note.urlMeta?.title || note.url || "Untitled bookmark";
  if (note.kind === "journal" && note.journalDate) return formatJournalDate(note.journalDate);
  return "Untitled";
}

/** The list a note belongs to, for back links and after it leaves the editor. */
export function listHrefFor(note: { kind: NoteKind; journalDate?: string | null }): string {
  if (note.kind === "bookmark") return "/bookmarks";
  if (note.kind === "journal")
    return note.journalDate ? `/journal/${note.journalDate}` : "/journal";
  return "/notes";
}
