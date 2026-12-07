import { BookOpen, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { NoteEditor } from "@/features/notes/components/note-editor";
import { RecordView } from "@/features/notes/components/record-view";
import { getNote } from "@/features/notes/service";
import { addDays, formatJournalDate } from "@/lib/dates";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { findJournalEntry, listJournalDays } from "../service";
import { StartJournalButton } from "./start-journal-button";

const RECENT_DAYS = 14;

type JournalDayProps = {
  supabase: SupabaseServerClient;
  date: string;
  /** Today in the user's time zone. */
  today: string;
};

function relativeLabel(date: string, today: string): string | null {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date === addDays(today, 1)) return "Tomorrow";
  return null;
}

/** One day's journal page with day-to-day navigation and recent days. */
export async function JournalDay({ supabase, date, today }: JournalDayProps) {
  const [entryId, recent] = await Promise.all([
    findJournalEntry(supabase, date),
    listJournalDays(supabase, RECENT_DAYS),
  ]);
  const entry = entryId ? await getNote(supabase, entryId) : null;
  const longDate = formatJournalDate(date);
  const relative = relativeLabel(date, today);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
      <section aria-labelledby="journal-day" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto flex flex-col">
            {relative ? (
              <span className="text-xs font-medium tracking-wide text-brand uppercase">
                {relative}
              </span>
            ) : null}
            <h2 id="journal-day" className="text-lg font-semibold">
              {longDate}
            </h2>
          </div>
          <nav aria-label="Journal days" className="flex items-center gap-1">
            <Button asChild variant="outline" size="icon-sm">
              <Link href={`/journal/${addDays(date, -1)}`} aria-label="Previous day">
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            {date === today ? null : (
              <Button asChild variant="outline" size="sm">
                <Link href={`/journal/${today}`}>Today</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="icon-sm">
              <Link href={`/journal/${addDays(date, 1)}`} aria-label="Next day">
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </nav>
        </div>

        {entry ? (
          <div className="flex flex-col gap-2">
            <RecordView noteId={entry.id} />
            <NoteEditor
              key={entry.id}
              noteId={entry.id}
              initialTitle={entry.title}
              initialContent={entry.content}
              titlePlaceholder={longDate}
            />
            <Link
              href={`/notes/${entry.id}`}
              className="flex w-fit items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="size-3.5" aria-hidden />
              Tags, links and more for this page
            </Link>
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title={date === today ? "Nothing written today yet" : "No page for this day"}
            description="A journal page is one note per day: reflections, plans, whatever's on your mind."
            action={<StartJournalButton date={date} />}
          />
        )}
      </section>

      <aside aria-labelledby="journal-recent" className="flex flex-col gap-2 text-sm">
        <h2 id="journal-recent" className="font-medium">
          Recent days
        </h2>
        {recent.length === 0 ? (
          <p className="text-muted-foreground">Days you write about will be listed here.</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {recent.map((day) => (
              <li key={day.id}>
                <Link
                  href={`/journal/${day.date}`}
                  aria-current={day.date === date ? "page" : undefined}
                  className={cn(
                    "flex flex-col rounded-md px-2 py-1.5 hover:bg-accent/50",
                    day.date === date && "bg-accent",
                  )}
                >
                  <span className="font-medium">{formatJournalDate(day.date, "short")}</span>
                  {day.title || day.excerpt ? (
                    <span className="truncate text-xs text-muted-foreground">
                      {day.title || day.excerpt}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
