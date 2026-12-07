import { Tag } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { requireUser } from "@/features/auth/session";
import { CreateTagForm } from "@/features/tags/components/create-tag-form";
import { TagRow } from "@/features/tags/components/tag-row";
import { listTags } from "@/features/tags/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tags" };

async function Tags() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const tags = await listTags(supabase);

  if (tags.length === 0) {
    return (
      <EmptyState
        icon={Tag}
        title="No tags yet"
        description="Create a tag above, or add one from any note's details panel."
      />
    );
  }

  return (
    <ul className="flex flex-col divide-y rounded-xl border bg-card" aria-label="Tags">
      {tags.map((tag) => (
        <TagRow key={tag.id} id={tag.id} name={tag.name} noteCount={tag.noteCount} />
      ))}
    </ul>
  );
}

export default function TagsPage() {
  const item = getNavItem("/tags");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} />
      <CreateTagForm />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Tags />
      </Suspense>
    </PageContainer>
  );
}
