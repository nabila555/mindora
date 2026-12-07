import { Archive, ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageContainer } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { BookmarkAddress } from "@/features/bookmarks/components/bookmark-address";
import { listCollections } from "@/features/collections/service";
import { NoteLinks } from "@/features/graph/components/note-links";
import { listLinkedNotes } from "@/features/graph/service";
import { NoteDetails } from "@/features/notes/components/note-details";
import { NoteEditor } from "@/features/notes/components/note-editor";
import { RecordView } from "@/features/notes/components/record-view";
import { idSchema } from "@/features/notes/schemas";
import { getNote } from "@/features/notes/service";
import { listHrefFor, type NoteKind } from "@/features/notes/types";
import { getCurrentProfile } from "@/features/profile/service";
import { listTags } from "@/features/tags/service";
import { formatDateTime } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Note" };

const BACK_LABELS: Record<NoteKind, string> = {
  note: "Notes",
  idea: "Notes",
  bookmark: "Bookmarks",
  journal: "Journal",
};

function NoteSkeleton() {
  return (
    <div
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]"
      aria-busy
      aria-label="Loading note"
    >
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  );
}

async function Note({ params }: { params: PageProps<"/notes/[id]">["params"] }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const [note, tags, collections, links] = await Promise.all([
    getNote(supabase, id),
    listTags(supabase),
    listCollections(supabase),
    listLinkedNotes(supabase, id),
  ]);
  if (!note) notFound();

  const back = { href: listHrefFor(note), label: BACK_LABELS[note.kind] };

  return (
    <>
      <RecordView noteId={note.id} />
      <Link
        href={back.href}
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>
      {note.archivedAt ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm text-muted-foreground"
        >
          <Archive className="size-4 shrink-0" aria-hidden />
          This note is archived. It stays out of your lists but can still be found in search.
        </p>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <NoteEditor
          noteId={note.id}
          initialTitle={note.title}
          initialContent={note.content}
          titlePlaceholder={
            note.kind === "bookmark" ? (note.urlMeta?.title ?? "Untitled bookmark") : "Untitled"
          }
        />
        <NoteDetails
          note={{
            id: note.id,
            kind: note.kind,
            isPinned: note.isPinned,
            isArchived: note.archivedAt !== null,
            collectionId: note.collectionId,
            tags: note.tags,
          }}
          collections={collections}
          allTags={tags}
          footer={
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <dt>Created</dt>
              <dd>{formatDateTime(note.createdAt, profile.timezone)}</dd>
              <dt>Edited</dt>
              <dd>{formatDateTime(note.updatedAt, profile.timezone)}</dd>
            </dl>
          }
        >
          {note.kind === "bookmark" && note.url ? (
            <BookmarkAddress
              id={note.id}
              url={note.url}
              siteName={note.urlMeta?.siteName}
              description={note.urlMeta?.description}
            />
          ) : null}
          <div className="flex flex-col gap-2">
            <span className="text-sm leading-none font-medium select-none">Linked notes</span>
            <NoteLinks noteId={note.id} links={links} />
          </div>
        </NoteDetails>
      </div>
    </>
  );
}

export default function NotePage({ params }: PageProps<"/notes/[id]">) {
  return (
    <PageContainer className="max-w-6xl gap-6">
      <Suspense fallback={<NoteSkeleton />}>
        <Note params={params} />
      </Suspense>
    </PageContainer>
  );
}
