import { Archive } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { KIND_ICONS } from "@/features/notes/kind-icons";
import { displayTitle, KIND_LABELS } from "@/features/notes/types";
import { formatEdited } from "@/lib/dates";
import { cn } from "@/lib/utils";

import type { SearchResult } from "../types";
import { HighlightedText } from "./highlighted-text";

type SearchResultsProps = {
  results: SearchResult[];
  timeZone: string;
  now: Date;
};

/** Search hits with highlighted snippets. Server-rendered. */
export function SearchResults({ results, timeZone, now }: SearchResultsProps) {
  return (
    <ul aria-label="Search results" className="flex flex-col divide-y rounded-xl border bg-card">
      {results.map((result) => {
        const Icon = KIND_ICONS[result.kind];
        return (
          <li key={result.id}>
            <Link
              href={`/notes/${result.id}`}
              className="flex gap-3 px-4 py-3 outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent/50 focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground",
                  result.kind === "idea" && "bg-brand-subtle text-brand",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                <span className="sr-only">{KIND_LABELS[result.kind]}: </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{displayTitle(result)}</span>
                  {result.isArchived ? (
                    <Badge variant="secondary" className="gap-1 font-normal">
                      <Archive className="size-3" aria-hidden />
                      Archived
                    </Badge>
                  ) : null}
                </span>
                {result.snippet ? (
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    <HighlightedText snippet={result.snippet} />
                  </span>
                ) : null}
              </span>
              <time
                dateTime={result.updatedAt}
                className="shrink-0 pt-0.5 text-xs text-muted-foreground"
              >
                {formatEdited(result.updatedAt, now, timeZone)}
              </time>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
