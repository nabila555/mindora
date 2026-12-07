import { Eye, FileText, Lightbulb, Pin, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { WorkflowOverview } from "@/components/dashboard/workflow-overview";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TodayJournal } from "@/features/journal/components/today-journal";
import { NewNoteButton } from "@/features/notes/components/new-note-button";
import { NoteList } from "@/features/notes/components/note-list";
import { listNotes, listRecentlyViewed, type ListNotesOptions } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

const SECTION_SIZE = 5;

function SectionSkeleton() {
  return (
    <div className="flex flex-col gap-3 py-1" aria-busy aria-label="Loading">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

type SectionListProps = {
  options: Omit<ListNotesOptions, "limit">;
  label: string;
  empty: { icon: LucideIcon; title: string; description: string };
};

async function SectionList({ options, label, empty }: SectionListProps) {
  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const { notes } = await listNotes(supabase, { ...options, limit: SECTION_SIZE });

  if (notes.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={empty.icon}
        title={empty.title}
        description={empty.description}
      />
    );
  }
  return (
    <NoteList notes={notes} timeZone={profile.timezone} now={new Date()} label={label} compact />
  );
}

async function RecentlyViewed() {
  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const notes = await listRecentlyViewed(supabase, SECTION_SIZE);

  if (notes.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={Eye}
        title="Nothing opened yet"
        description="Notes you open will be listed here, so you can pick up where you left off."
      />
    );
  }
  return (
    <NoteList
      notes={notes}
      timeZone={profile.timezone}
      now={new Date()}
      label="Recently viewed notes"
      compact
    />
  );
}

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      View all<span className="sr-only"> {label}</span>
    </Link>
  );
}

export default function DashboardPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Dashboard"
        description="An overview of what you have been thinking about."
        actions={<NewNoteButton />}
      />

      <WorkflowOverview />

      <div className="grid gap-4 md:grid-cols-2">
        <DashboardSection
          title="Recent notes"
          description="What you edited most recently."
          action={<ViewAll href="/notes" label="notes" />}
        >
          <Suspense fallback={<SectionSkeleton />}>
            <SectionList
              label="Recent notes"
              options={{ kinds: ["note", "idea", "bookmark"], pinnedFirst: false }}
              empty={{
                icon: FileText,
                title: "No notes yet",
                description: "Notes you write will be listed here, newest first.",
              }}
            />
          </Suspense>
        </DashboardSection>

        <DashboardSection title="Ideas inbox" description="Quick thoughts waiting to be sorted.">
          <Suspense fallback={<SectionSkeleton />}>
            <SectionList
              label="Ideas"
              options={{ kinds: ["idea"], pinnedFirst: false }}
              empty={{
                icon: Lightbulb,
                title: "Inbox is empty",
                description:
                  "Use Capture in the header to save an idea. Turn it into a note when you're ready.",
              }}
            />
          </Suspense>
        </DashboardSection>

        <DashboardSection
          title="Today's journal"
          description="Your page for today."
          action={<ViewAll href="/journal" label="journal" />}
        >
          <Suspense fallback={<SectionSkeleton />}>
            <TodayJournal />
          </Suspense>
        </DashboardSection>

        <DashboardSection title="Recently viewed" description="Pick up where you left off.">
          <Suspense fallback={<SectionSkeleton />}>
            <RecentlyViewed />
          </Suspense>
        </DashboardSection>

        <DashboardSection title="Pinned" description="Notes you keep close at hand.">
          <Suspense fallback={<SectionSkeleton />}>
            <SectionList
              label="Pinned notes"
              options={{ kinds: ["note", "idea", "bookmark"], pinnedOnly: true }}
              empty={{
                icon: Pin,
                title: "Nothing pinned",
                description: "Open a note and choose “Pin to dashboard” to keep it here.",
              }}
            />
          </Suspense>
        </DashboardSection>
      </div>
    </PageContainer>
  );
}
