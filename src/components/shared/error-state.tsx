import { TriangleAlert } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

type ErrorStateProps = {
  title?: string;
  description?: string;
  /** Shown as a reference users can quote when reporting the problem. */
  digest?: string;
  onRetry?: () => void;
};

export function ErrorState({
  title = "Something went wrong",
  description = "This part of the page couldn't load. Your data is safe.",
  digest,
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert">
      <EmptyState
        icon={TriangleAlert}
        title={title}
        description={
          <>
            {description}
            {digest ? (
              <span className="mt-2 block font-mono text-xs text-muted-foreground">
                Reference: {digest}
              </span>
            ) : null}
          </>
        }
        action={
          onRetry ? (
            <Button variant="outline" onClick={onRetry}>
              Try again
            </Button>
          ) : null
        }
      />
    </div>
  );
}
