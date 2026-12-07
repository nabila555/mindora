import { FolderX } from "lucide-react";
import Link from "next/link";

import { PageContainer } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function CollectionNotFound() {
  return (
    <PageContainer>
      <EmptyState
        icon={FolderX}
        title="Collection not found"
        description="This collection doesn't exist or has been deleted."
        action={
          <Button asChild variant="outline">
            <Link href="/collections">Back to collections</Link>
          </Button>
        }
      />
    </PageContainer>
  );
}
