import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Trash" };

export default function TrashPage() {
  return <UpcomingSection href="/trash" />;
}
