import type { NoteKind, UrlMeta } from "@/features/notes/types";

export type SearchResult = {
  id: string;
  kind: NoteKind;
  title: string;
  url: string | null;
  urlMeta: UrlMeta | null;
  journalDate: string | null;
  isArchived: boolean;
  updatedAt: string;
  /** Matched words are wrapped in U+0001 / U+0002. Never HTML. */
  snippet: string;
};
