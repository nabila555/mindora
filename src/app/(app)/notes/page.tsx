import { FileText, Tag, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { NewNoteButton } from "@/features/notes/components/new-note-button";
import { NoteList } from "@/features/notes/components/note-list";
import { idSchema } from "@/features/notes/schemas";
import { listNotes } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { listTags, type TagWithCount } from "@/features/tags/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notes" };

type SearchParams = PageProps<"/notes">["searchParams"];

function TagFilter({ tags, activeId }: { tags: TagWithCount[]; activeId: string | null }) {
  const used = tags.filter((tag) => tag.noteCount > 0 || tag.id === activeId);
  if (used.length === 0) return null;
  return (
    <nav aria-label="Filter by tag" className="flex flex-wrap items-center gap-1.5">
      <Tag className="size-4 text-muted-foreground" aria-hidden />
      {used.map((tag) => {
        const active = tag.id === activeId;
        return (
          <Link
            key={tag.id}
            href={active ? "/notes" : `/notes?tag=${tag.id}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
              active && "border-brand/40 bg-brand-subtle text-brand hover:bg-brand-subtle",
            )}
          >
            #{tag.name}
            <span className="text-muted-foreground">{tag.noteCount}</span>
            {active ? (
              <>
                <X className="size-3" aria-hidden />
                <span className="sr-only">(selected, select to clear)</span>
              </>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

async function Notes({ searchParams }: { searchParams: SearchParams }) {
  const { tag } = await searchParams;
  const requested = idSchema.safeParse(Array.isArray(tag) ? tag[0] : tag);

  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const tags = await listTags(supabase);
  const active = requested.success ? tags.find((item) => item.id === requested.data) : undefined;

  const { notes, hasMore } = await listNotes(
    supabase,
    active
      ? { kinds: ["note", "idea", "bookmark", "journal"], tagId: active.id }
      : { kinds: ["note", "idea"] },
  );

  const filter = <TagFilter tags={tags} activeId={active?.id ?? null} />;

  if (tag !== undefined && !active) {
    return (
      <div className="flex flex-col gap-4">
        {filter}
        <EmptyState
          icon={Tag}
          title="That tag no longer exists"
          description="It may have been renamed or deleted."
          action={
            <Link href="/notes" className="text-sm font-medium underline">
              Show all notes
            </Link>
          }
        />
      </div>
    );
  }

  if (notes.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {filter}
        {active ? (
          <EmptyState
            icon={Tag}
            title={`Nothing tagged #${active.name}`}
            description="Notes in the archive or the trash aren't listed here."
          />
        ) : (
          <EmptyState
            icon={FileText}
            title="No notes yet"
            description="Write your first note, or use Capture in the header to jot down an idea."
            action={<NewNoteButton label="Write a note" />}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {filter}
      <NoteList
        notes={notes}
        timeZone={profile.timezone}
        now={new Date()}
        label={active ? `Notes tagged #${active.name}` : "Notes"}
      />
      {hasMore ? (
        <p className="text-center text-sm text-muted-foreground">
          Showing your {notes.length} most recently edited notes.
        </p>
      ) : null}
    </div>
  );
}

export default function NotesPage({ searchParams }: PageProps<"/notes">) {
  const item = getNavItem("/notes");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} actions={<NewNoteButton />} />
      <Suspense fallback={<ListSkeleton />}>
        <Notes searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
