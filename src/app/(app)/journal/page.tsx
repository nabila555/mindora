import type { Metadata } from "next";

import { JournalPage } from "@/features/journal/components/journal-page";

export const metadata: Metadata = { title: "Journal" };

export default function TodayJournalPage() {
  return <JournalPage date={Promise.resolve(undefined)} />;
}
