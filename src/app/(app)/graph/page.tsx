import { Network } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getNavItem } from "@/config/navigation";
import { requireUser } from "@/features/auth/session";
import { GraphView } from "@/features/graph/components/graph-view";
import { GRAPH_NODE_LIMIT, loadGraph } from "@/features/graph/service";
import { NewNoteButton } from "@/features/notes/components/new-note-button";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Graph" };

async function Graph() {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const graph = await loadGraph(supabase);

  if (graph.nodes.length === 0) {
    return (
      <EmptyState
        icon={Network}
        title="Nothing to connect yet"
        description="Your notes, ideas and bookmarks appear here. Write a few, then link them to see how your ideas connect."
        action={<NewNoteButton label="Write a note" />}
      />
    );
  }

  return (
    <>
      {graph.truncated ? (
        <p className="sr-only">Showing your {GRAPH_NODE_LIMIT} most recently edited notes.</p>
      ) : null}
      <GraphView {...graph} />
    </>
  );
}

export default function GraphPage() {
  const item = getNavItem("/graph");
  return (
    <PageContainer className="max-w-none">
      <PageHeader title={item.title} description={item.description} />
      <Suspense
        fallback={
          <Skeleton
            className="h-[calc(100svh-13rem)] min-h-[28rem] w-full rounded-xl"
            aria-label="Loading graph"
          />
        }
      >
        <Graph />
      </Suspense>
    </PageContainer>
  );
}
