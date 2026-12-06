import { siteConfig } from "@/config/site";

/** Temporary landing placeholder until the Phase 1 UI foundation lands. */
export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24">
      <div className="flex max-w-xl flex-col items-center gap-4 text-center">
        <span className="rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
          In development
        </span>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          {siteConfig.name}
        </h1>
        <p className="text-lg text-pretty text-muted-foreground">{siteConfig.tagline}</p>
      </div>
    </main>
  );
}
