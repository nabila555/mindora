import Link from "next/link";

import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/** The logo mark: three connected nodes, a nod to linked thinking. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground shadow-xs",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-4">
        <path
          d="M7 16.5 12 7l5 9.5H7Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          opacity="0.55"
        />
        <circle cx="12" cy="7" r="2.6" fill="currentColor" />
        <circle cx="7" cy="16.5" r="2.6" fill="currentColor" />
        <circle cx="17" cy="16.5" r="2.6" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-md text-[0.95rem] font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <BrandMark />
      <span className="truncate">{siteConfig.name}</span>
    </Link>
  );
}
