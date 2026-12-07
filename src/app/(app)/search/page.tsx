import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/skeletons";
import { getNavItem } from "@/config/navigation";
import { getCurrentProfile } from "@/features/profile/service";
import { SearchForm } from "@/features/search/components/search-form";
import { SearchResults } from "@/features/search/components/search-results";
import { SEARCH_PAGE_LIMIT, searchQuerySchema } from "@/features/search/schemas";
import { searchNotes } from "@/features/search/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Search" };

type SearchParams = PageProps<"/search">["searchParams"];

async function readQuery(searchParams: SearchParams): Promise<string> {
  const { q } = await searchParams;
  const parsed = searchQuerySchema.safeParse(Array.isArray(q) ? q[0] : q);
  return parsed.success ? parsed.data : "";
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const query = await readQuery(searchParams);
  if (!query) {
    return (
      <p className="text-sm text-muted-foreground">
        Every word you type must appear, and the start of a word is enough: <q>gard</q> finds{" "}
        <q>garden</q> and <q>gardening</q>.
      </p>
    );
  }

  const profile = await getCurrentProfile();
  const supabase = await createSupabaseServerClient();
  const results = await searchNotes(supabase, query, SEARCH_PAGE_LIMIT);

  if (results.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No matches"
        description={`Nothing matches “${query}”. Try fewer or shorter words. Notes in the trash aren’t searched.`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground" role="status">
        {results.length === SEARCH_PAGE_LIMIT
          ? `Showing the ${SEARCH_PAGE_LIMIT} best matches for “${query}”.`
          : `${results.length} ${results.length === 1 ? "match" : "matches"} for “${query}”.`}
      </p>
      <SearchResults results={results} timeZone={profile.timezone} now={new Date()} />
    </div>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const query = await readQuery(searchParams);
  // Keyed by the query so the field follows the URL.
  return <SearchForm key={query} defaultValue={query} />;
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  const item = getNavItem("/search");
  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} />
      <Suspense fallback={<div className="h-9" />}>
        <Form searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<ListSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
