import type { LucideIcon } from "lucide-react";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  /** Optional call to action. Only pass actions that actually work. */
  action?: React.ReactNode;
  /** `compact` fits inside cards; `default` fills a page section. */
  size?: "default" | "compact";
  className?: string;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = "default",
  className,
}: EmptyStateProps) {
  const compact = size === "compact";

  return (
    <Empty
      className={cn(compact ? "gap-3 p-4 md:p-6" : "border bg-card/40 p-8 md:p-12", className)}
    >
      <EmptyHeader>
        <EmptyMedia variant="icon" className={cn(!compact && "size-10 rounded-xl [&_svg]:size-5")}>
          <Icon aria-hidden />
        </EmptyMedia>
        <EmptyTitle className={cn(compact && "text-sm")}>{title}</EmptyTitle>
        <EmptyDescription className={cn(compact && "text-xs")}>{description}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}
