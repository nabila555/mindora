import type { Metadata } from "next";

import { JournalPage } from "@/features/journal/components/journal-page";

export const metadata: Metadata = { title: "Journal" };

export default function JournalDayPage({ params }: PageProps<"/journal/[date]">) {
  return <JournalPage date={params.then((value) => value.date)} />;
}
