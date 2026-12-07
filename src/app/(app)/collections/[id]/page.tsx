import { ArrowLeft, FolderOpen, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton, PageHeaderSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { CollectionDialog } from "@/features/collections/components/collection-dialog";
import { DeleteCollectionButton } from "@/features/collections/components/delete-collection-button";
import { getCollection } from "@/features/collections/service";
import { NewNoteButton } from "@/features/notes/components/new-note-button";
import { NoteList } from "@/features/notes/components/note-list";
import { idSchema } from "@/features/notes/schemas";
import { listNotes } from "@/features/notes/service";
import { getCurrentProfile } from "@/features/profile/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Collection" };

async function Collection({ params }: { params: PageProps<"/collections/[id]">["params"] }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const [collection, list] = await Promise.all([
    getCollection(supabase, id),
    listNotes(supabase, { kinds: ["note", "idea", "bookmark"], collectionId: id }),
  ]);
  if (!collection) notFound();

  return (
    <>
      <PageHeader
        title={collection.name}
        {...(collection.description ? { description: collection.description } : {})}
        actions={
          <>
            <CollectionDialog
              collection={collection}
              trigger={
                <Button variant="outline">
                  <Pencil aria-hidden />
                  Edit
                </Button>
              }
            />
            <DeleteCollectionButton id={collection.id} name={collection.name} />
            <NewNoteButton collectionId={collection.id} />
          </>
        }
      />
      {list.notes.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="This collection is empty"
          description="Write a new note here, or open any note or bookmark and choose this collection."
        />
      ) : (
        <NoteList
          notes={list.notes}
          timeZone={profile.timezone}
          now={new Date()}
          label={`Notes in ${collection.name}`}
        />
      )}
    </>
  );
}

export default function CollectionPage({ params }: PageProps<"/collections/[id]">) {
  return (
    <PageContainer>
      <Link
        href="/collections"
        className="-mb-4 flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Collections
      </Link>
      <Suspense
        fallback={
          <>
            <PageHeaderSkeleton />
            <ListSkeleton />
          </>
        }
      >
        <Collection params={params} />
      </Suspense>
    </PageContainer>
  );
}
