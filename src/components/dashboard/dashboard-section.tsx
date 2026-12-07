import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DashboardSectionProps = {
  title: string;
  description?: string;
  /** Optional header action, e.g. a "View all" link. */
  action?: React.ReactNode;
  children: React.ReactNode;
};

export function DashboardSection({ title, description, action, children }: DashboardSectionProps) {
  const headingId = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <Card aria-labelledby={headingId} role="region" className="gap-2 shadow-xs">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle id={headingId} className="text-sm font-semibold">
            <h2>{title}</h2>
          </CardTitle>
          {description ? (
            <CardDescription className="text-xs">{description}</CardDescription>
          ) : null}
        </div>
        {action}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">{children}</CardContent>
    </Card>
  );
}
