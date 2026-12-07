import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { NewNoteButton } from "@/features/notes/components/new-note-button";
import { NoteList } from "@/features/notes/components/note-list";
import { listNotes } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notes" };

async function Notes() {
  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const { notes, hasMore } = await listNotes(supabase, { kinds: ["note", "idea"] });

  if (notes.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No notes yet"
        description="Write your first note, or use Capture in the header to jot down an idea."
        action={<NewNoteButton label="Write a note" />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <NoteList notes={notes} timeZone={profile.timezone} now={new Date()} label="Notes" />
      {hasMore ? (
        <p className="text-center text-sm text-muted-foreground">
          Showing your {notes.length} most recently edited notes.
        </p>
      ) : null}
    </div>
  );
}

export default function NotesPage() {
  const item = getNavItem("/notes");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} actions={<NewNoteButton />} />
      <Suspense fallback={<ListSkeleton />}>
        <Notes />
      </Suspense>
    </PageContainer>
  );
}
