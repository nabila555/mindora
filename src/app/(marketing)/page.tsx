import { ArrowRight, Inbox, Network, Search } from "lucide-react";
import Link from "next/link";

import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";

const pillars = [
  {
    icon: Inbox,
    title: "Capture in seconds",
    description: "Ideas, notes and links go in the moment they appear, before they slip away.",
  },
  {
    icon: Network,
    title: "Connect your thinking",
    description: "Link notes together and explore them as a living, visual graph.",
  },
  {
    icon: Search,
    title: "Find anything",
    description: "Search, tags and collections bring the right note back when you need it.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Brand />
        <nav aria-label="Site" className="flex items-center gap-1">
          <ThemeToggle />
          <Button asChild size="sm">
            <Link href="/dashboard">Open app</Link>
          </Button>
        </nav>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-6 pt-20 pb-16 text-center sm:pt-28">
          <span className="mb-6 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            Your personal knowledge system
          </span>
          <h1 className="text-4xl font-semibold sm:text-6xl">{siteConfig.name}</h1>
          <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground sm:text-xl">
            {siteConfig.tagline}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/dashboard">
                Open your second brain
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </section>

        <section aria-label="Features" className="mx-auto w-full max-w-5xl px-6 pb-24">
          <ul className="grid gap-4 sm:grid-cols-3">
            {pillars.map(({ icon: Icon, title, description }) => (
              <li
                key={title}
                className="flex flex-col gap-3 rounded-xl border bg-card p-6 shadow-xs"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-subtle text-brand">
                  <Icon className="size-[1.1rem]" aria-hidden />
                </span>
                <h2 className="text-base font-semibold">{title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 text-sm text-muted-foreground">
          <span>{siteConfig.name}</span>
          <span>Private by design.</span>
        </div>
      </footer>
    </div>
  );
}
