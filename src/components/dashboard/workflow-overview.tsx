import { Inbox, Network, Search, Shapes, type LucideIcon } from "lucide-react";

const steps: ReadonlyArray<{ icon: LucideIcon; title: string; description: string }> = [
  {
    icon: Inbox,
    title: "Capture",
    description: "Get thoughts, notes and links out of your head the moment they appear.",
  },
  {
    icon: Shapes,
    title: "Organize",
    description: "Add tags and collections when it helps. Structure is never required.",
  },
  {
    icon: Network,
    title: "Connect",
    description: "Link related notes and watch your knowledge graph grow.",
  },
  {
    icon: Search,
    title: "Find",
    description: "Search everything you've saved, whenever you need it.",
  },
];

/** Explains the Second Brain workflow to new users. Informational only. */
export function WorkflowOverview() {
  return (
    <section
      aria-labelledby="workflow-heading"
      className="rounded-xl border bg-card p-5 shadow-xs sm:p-6"
    >
      <h2 id="workflow-heading" className="text-sm font-semibold">
        How Second Brain works
      </h2>
      <ol className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(({ icon: Icon, title, description }, index) => (
          <li key={title} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-brand-subtle text-brand">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm font-medium">
                <span className="sr-only">Step {index + 1}: </span>
                {title}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
