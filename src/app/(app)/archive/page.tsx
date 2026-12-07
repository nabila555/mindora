import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Archive" };

export default function ArchivePage() {
  return <UpcomingSection href="/archive" />;
}
