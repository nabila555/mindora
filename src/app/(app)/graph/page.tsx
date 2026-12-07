import type { Metadata } from "next";

import { UpcomingSection } from "@/components/shared/upcoming-section";

export const metadata: Metadata = { title: "Graph" };

export default function GraphPage() {
  return <UpcomingSection href="/graph" />;
}
