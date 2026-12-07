import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { SEARCH_QUERY_MAX } from "../schemas";

/** A plain GET form, so search works before any JavaScript loads. */
export function SearchForm({ defaultValue }: { defaultValue: string }) {
  return (
    <form action="/search" role="search" className="flex gap-2">
      <label htmlFor="search-query" className="sr-only">
        Search your notes
      </label>
      <Input
        id="search-query"
        type="search"
        name="q"
        defaultValue={defaultValue}
        maxLength={SEARCH_QUERY_MAX}
        placeholder="Search notes, ideas, bookmarks and journal entries"
        autoComplete="off"
        autoFocus={!defaultValue}
        className="flex-1"
      />
      <Button type="submit">
        <Search aria-hidden />
        Search
      </Button>
    </form>
  );
}
