import { BookOpen, PenLine } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getNote } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { formatJournalDate, todayIn } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { findJournalEntry } from "../service";
import { StartJournalButton } from "./start-journal-button";

/** Dashboard card body: today's journal page, or a button to start it. */
export async function TodayJournal() {
  const profile = await getCurrentProfile();
  const today = todayIn(profile.timezone, new Date());
  const supabase = await createSupabaseServerClient();
  const entryId = await findJournalEntry(supabase, today);
  const entry = entryId ? await getNote(supabase, entryId) : null;

  if (!entry) {
    return (
      <EmptyState
        size="compact"
        icon={BookOpen}
        title="Nothing written today"
        description={`${formatJournalDate(today)}. A few lines are enough.`}
        action={<StartJournalButton date={today} />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="font-medium">{entry.title || formatJournalDate(today)}</p>
        <p className="line-clamp-3 text-sm text-muted-foreground">
          {entry.excerpt || "Your page is still empty."}
        </p>
      </div>
      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link href={`/journal/${today}`}>
          <PenLine aria-hidden />
          Continue writing
        </Link>
      </Button>
    </div>
  );
}
