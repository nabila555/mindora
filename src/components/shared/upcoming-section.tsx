import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { getNavItem } from "@/config/navigation";

/**
 * Honest placeholder for a section whose functionality ships in a later phase.
 * It explains what the section will do and offers no actions that don't work yet.
 */
export function UpcomingSection({ href }: { href: string }) {
  const item = getNavItem(href);

  return (
    <PageContainer>
      <PageHeader title={item.title} description={item.description} />
      <EmptyState
        icon={item.icon}
        title="Not available yet"
        description={`${item.title} is still being built and will appear here in an upcoming release.`}
      />
    </PageContainer>
  );
}
