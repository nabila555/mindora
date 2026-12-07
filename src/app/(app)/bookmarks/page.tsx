import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Bookmarks" };

export default function BookmarksPage() {
  return <UpcomingSection href="/bookmarks" />;
}
