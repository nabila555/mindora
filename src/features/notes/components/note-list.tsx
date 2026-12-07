import { Bookmark, FileText, Lightbulb, Pin, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Favicon } from "@/features/bookmarks/components/favicon";
import { formatDateTime, formatEdited } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { displayTitle, KIND_LABELS, type NoteKind, type NoteSummary } from "../types";

const KIND_ICONS: Record<NoteKind, LucideIcon> = {
  note: FileText,
  idea: Lightbulb,
  bookmark: Bookmark,
  journal: FileText,
};

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

type NoteListProps = {
  notes: NoteSummary[];
  /** Used to show "edited" times in the user's time zone. */
  timeZone: string;
  now: Date;
  /** Smaller rows without excerpts, for dashboard cards. */
  compact?: boolean;
  label: string;
};

/** A list of notes linking to the editor. Server-rendered. */
export function NoteList({ notes, timeZone, now, compact = false, label }: NoteListProps) {
  return (
    <ul
      aria-label={label}
      className={cn("flex flex-col divide-y", !compact && "rounded-xl border bg-card")}
    >
      {notes.map((note) => {
        const Icon = KIND_ICONS[note.kind];
        const host = note.kind === "bookmark" ? hostOf(note.url) : null;
        const preview = note.kind === "bookmark" ? note.urlMeta?.description : note.excerpt;
        return (
          <li key={note.id}>
            <Link
              href={`/notes/${note.id}`}
              className={cn(
                "group flex gap-3 outline-none hover:bg-accent/50 focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                compact ? "rounded-lg px-2 py-2" : "px-4 py-3 first:rounded-t-xl last:rounded-b-xl",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground",
                  note.kind === "idea" && "bg-brand-subtle text-brand",
                )}
              >
                {note.kind === "bookmark" ? (
                  <Favicon src={note.urlMeta?.iconUrl} />
                ) : (
                  <Icon className="size-3.5" aria-hidden />
                )}
                <span className="sr-only">{KIND_LABELS[note.kind]}: </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "truncate font-medium",
                      !note.title.trim() && note.kind !== "bookmark" && "text-muted-foreground",
                    )}
                  >
                    {displayTitle(note)}
                  </span>
                  {note.isPinned ? (
                    <Pin className="size-3.5 shrink-0 text-brand" aria-label="Pinned" />
                  ) : null}
                </span>
                {!compact && (preview || host) ? (
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {host ? <span className="font-medium">{host}</span> : null}
                    {host && preview ? " · " : null}
                    {preview}
                  </span>
                ) : null}
                {!compact && note.tags.length > 0 ? (
                  <span className="flex flex-wrap gap-1">
                    {note.tags.map((tag) => (
                      <Badge key={tag.id} variant="secondary" className="font-normal">
                        #{tag.name}
                      </Badge>
                    ))}
                  </span>
                ) : null}
              </span>
              <time
                dateTime={note.updatedAt}
                title={`Edited ${formatDateTime(note.updatedAt, timeZone)}`}
                className="shrink-0 pt-0.5 text-xs text-muted-foreground"
              >
                {formatEdited(note.updatedAt, now, timeZone)}
              </time>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
