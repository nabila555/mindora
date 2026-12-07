import { Archive } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { NoteList } from "@/features/notes/components/note-list";
import { listNotes } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Archive" };

async function Archived() {
  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const { notes, hasMore } = await listNotes(supabase, {
    kinds: ["note", "idea", "bookmark", "journal"],
    status: "archived",
  });

  if (notes.length === 0) {
    return (
      <EmptyState
        icon={Archive}
        title="Nothing archived"
        description="Archive a note from its details panel to keep it without cluttering your lists. Archived notes still show up in search."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <NoteList notes={notes} timeZone={profile.timezone} now={new Date()} label="Archived notes" />
      {hasMore ? (
        <p className="text-center text-sm text-muted-foreground">
          Showing the {notes.length} most recently archived notes.
        </p>
      ) : null}
    </div>
  );
}

export default function ArchivePage() {
  const item = getNavItem("/archive");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} />
      <Suspense fallback={<ListSkeleton />}>
        <Archived />
      </Suspense>
    </PageContainer>
  );
}
