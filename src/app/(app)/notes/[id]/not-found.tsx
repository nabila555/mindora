import { FileQuestion } from "lucide-react";
import Link from "next/link";

import { PageContainer } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function NoteNotFound() {
  return (
    <PageContainer>
      <EmptyState
        icon={FileQuestion}
        title="Note not found"
        description="This note doesn't exist or has been deleted."
        action={
          <Button asChild variant="outline">
            <Link href="/notes">Back to notes</Link>
          </Button>
        }
      />
    </PageContainer>
  );
}
