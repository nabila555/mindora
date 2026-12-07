import { BookOpen, Bookmark, FileText, Lightbulb, type LucideIcon } from "lucide-react";

import type { NoteKind } from "./types";

export const KIND_ICONS: Record<NoteKind, LucideIcon> = {
  note: FileText,
  idea: Lightbulb,
  bookmark: Bookmark,
  journal: BookOpen,
};
