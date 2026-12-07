import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getNavItem } from "@/config/navigation";
import { getCurrentProfile } from "@/features/profile/service";
import { todayIn } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { journalDateSchema } from "../schemas";
import { JournalDay } from "./journal-day";

function JournalSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Loading journal">
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}

/** Resolves the day (today when `date` is omitted) in the user's time zone. */
async function Day({ date }: { date: Promise<string | undefined> }) {
  const requested = await date;
  if (requested !== undefined && !journalDateSchema.safeParse(requested).success) notFound();

  const profile = await getCurrentProfile();
  const today = todayIn(profile.timezone, new Date());
  const supabase = await createSupabaseServerClient();
  return <JournalDay supabase={supabase} date={requested ?? today} today={today} />;
}

/** Shared by /journal (today) and /journal/[date]. */
export function JournalPage({ date }: { date: Promise<string | undefined> }) {
  const item = getNavItem("/journal");
  return (
    <PageContainer className="max-w-6xl">
      <PageHeader title={item.title} description={item.description} />
      <Suspense fallback={<JournalSkeleton />}>
        <Day date={date} />
      </Suspense>
    </PageContainer>
  );
}
