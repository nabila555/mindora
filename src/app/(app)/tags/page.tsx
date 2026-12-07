import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Tags" };

export default function TagsPage() {
  return <UpcomingSection href="/tags" />;
}
