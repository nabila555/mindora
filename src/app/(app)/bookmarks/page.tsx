import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { AddBookmarkForm } from "@/features/bookmarks/components/add-bookmark-form";
import { NoteList } from "@/features/notes/components/note-list";
import { listNotes } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bookmarks" };

async function Bookmarks() {
  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const { notes, hasMore } = await listNotes(supabase, { kinds: ["bookmark"] });

  if (notes.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No bookmarks yet"
        description="Paste a link above to save it. You can add notes and tags to every bookmark."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <NoteList notes={notes} timeZone={profile.timezone} now={new Date()} label="Bookmarks" />
      {hasMore ? (
        <p className="text-center text-sm text-muted-foreground">
          Showing your {notes.length} most recently edited bookmarks.
        </p>
      ) : null}
    </div>
  );
}

export default function BookmarksPage() {
  const item = getNavItem("/bookmarks");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} />
      <section className="rounded-xl border bg-card p-4 shadow-xs sm:p-5">
        <AddBookmarkForm />
      </section>
      <Suspense fallback={<ListSkeleton />}>
        <Bookmarks />
      </Suspense>
    </PageContainer>
  );
}
