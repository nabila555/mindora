import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Journal" };

export default function JournalPage() {
  return <UpcomingSection href="/journal" />;
}
