import { Folder, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { CardGridSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { getNavItem } from "@/config/navigation";
import { CollectionDialog } from "@/features/collections/components/collection-dialog";
import { listCollections } from "@/features/collections/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireUser } from "@/features/auth/session";

export const metadata: Metadata = { title: "Collections" };

function NewCollectionButton({ label = "New collection" }: { label?: string }) {
  return (
    <CollectionDialog
      trigger={
        <Button>
          <Plus aria-hidden />
          {label}
        </Button>
      }
    />
  );
}

async function Collections() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const collections = await listCollections(supabase);

  if (collections.length === 0) {
    return (
      <EmptyState
        icon={Folder}
        title="No collections yet"
        description="Create a collection to group notes about a project, topic or area of your life."
        action={<NewCollectionButton label="Create a collection" />}
      />
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Collections">
      {collections.map((collection) => (
        <li key={collection.id}>
          <Link
            href={`/collections/${collection.id}`}
            className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs outline-none hover:border-brand/40 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md bg-brand-subtle text-brand">
                <Folder className="size-4" aria-hidden />
              </span>
              <span className="truncate font-medium">{collection.name}</span>
            </span>
            {collection.description ? (
              <span className="line-clamp-2 text-sm text-muted-foreground">
                {collection.description}
              </span>
            ) : null}
            <span className="mt-auto text-xs text-muted-foreground">
              {collection.noteCount === 1 ? "1 item" : `${collection.noteCount} items`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function CollectionsPage() {
  const item = getNavItem("/collections");
  return (
    <PageContainer>
      <PageHeader
        title={item.title}
        description={item.description}
        actions={<NewCollectionButton />}
      />
      <Suspense fallback={<CardGridSkeleton cards={3} />}>
        <Collections />
      </Suspense>
    </PageContainer>
  );
}
