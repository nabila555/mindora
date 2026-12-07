import { PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Static placeholder for the app shell, shown while the shell streams in. */
export function AppShellSkeleton() {
  return (
    <div className="flex min-h-svh w-full bg-sidebar" aria-busy aria-label="Loading">
      <div className="hidden w-64 shrink-0 flex-col gap-6 p-4 md:flex">
        <Skeleton className="h-7 w-36" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-7 w-full" />
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col bg-background md:m-2 md:ml-0 md:rounded-xl md:shadow-sm">
        <div className="h-12 border-b" />
        <PageSkeleton />
      </div>
    </div>
  );
}
