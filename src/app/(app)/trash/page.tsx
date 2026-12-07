import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { EmptyTrashButton, TrashList } from "@/features/notes/components/trash-list";
import { listNotes } from "@/features/notes/service";
import { displayTitle } from "@/features/notes/types";
import { getCurrentProfile } from "@/features/profile/service";
import { formatDateTime, formatEdited } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Trash" };

const ALL_KINDS = ["note", "idea", "bookmark", "journal"] as const;

async function Trash() {
  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const { notes, hasMore } = await listNotes(supabase, {
    kinds: [...ALL_KINDS],
    status: "trashed",
    limit: 100,
  });

  if (notes.length === 0) {
    return (
      <EmptyState
        icon={Trash2}
        title="The trash is empty"
        description="Notes you move to the trash wait here until you restore them or delete them for good."
      />
    );
  }

  const now = new Date();
  const items = notes.map((note) => {
    const deletedAt = note.deletedAt ?? note.updatedAt;
    return {
      id: note.id,
      kind: note.kind,
      title: displayTitle(note),
      deletedLabel: `Trashed · ${formatEdited(deletedAt, now, profile.timezone)}`,
      deletedTitle: formatDateTime(deletedAt, profile.timezone),
    };
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <EmptyTrashButton />
      </div>
      <TrashList items={items} />
      {hasMore ? (
        <p className="text-center text-sm text-muted-foreground">
          Showing the {notes.length} most recently trashed items.
        </p>
      ) : null}
    </div>
  );
}

export default function TrashPage() {
  const item = getNavItem("/trash");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} />
      <Suspense fallback={<ListSkeleton />}>
        <Trash />
      </Suspense>
    </PageContainer>
  );
}
