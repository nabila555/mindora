import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Collections" };

export default function CollectionsPage() {
  return <UpcomingSection href="/collections" />;
}
