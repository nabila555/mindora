"use client";

import { useEffect } from "react";

import { PageContainer } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageContainer>
      <ErrorState digest={error.digest} onRetry={reset} />
    </PageContainer>
  );
}
