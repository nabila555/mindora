import { BookOpen, FileText, Lightbulb, Pin } from "lucide-react";
import type { Metadata } from "next";

import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { WorkflowOverview } from "@/components/dashboard/workflow-overview";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Dashboard"
        description="An overview of what you have been thinking about."
      />

      <WorkflowOverview />

      <div className="grid gap-4 md:grid-cols-2">
        <DashboardSection title="Recent notes" description="Notes you edited most recently.">
          <EmptyState
            size="compact"
            icon={FileText}
            title="No notes yet"
            description="Notes you write will be listed here, newest first."
          />
        </DashboardSection>

        <DashboardSection title="Ideas inbox" description="Quick thoughts waiting to be sorted.">
          <EmptyState
            size="compact"
            icon={Lightbulb}
            title="Inbox is empty"
            description="Ideas you capture land here until you turn them into notes."
          />
        </DashboardSection>

        <DashboardSection title="Today's journal" description="Your page for today.">
          <EmptyState
            size="compact"
            icon={BookOpen}
            title="Nothing written today"
            description="Your daily journal entry will appear here."
          />
        </DashboardSection>

        <DashboardSection title="Pinned" description="Notes you keep close at hand.">
          <EmptyState
            size="compact"
            icon={Pin}
            title="Nothing pinned"
            description="Pin important notes to keep them on your dashboard."
          />
        </DashboardSection>
      </div>
    </PageContainer>
  );
}
