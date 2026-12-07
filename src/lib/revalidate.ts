import "server-only";

import { revalidatePath } from "next/cache";

/**
 * Refreshes every app page after a change that can appear in several places
 * (lists, counts, the dashboard). Also drops prefetched pages from the client
 * cache, so the next navigation shows current data.
 */
export function revalidateApp(): void {
  revalidatePath("/", "layout");
}
