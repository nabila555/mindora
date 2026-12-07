import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Notes" };

export default function NotesPage() {
  return <UpcomingSection href="/notes" />;
}
