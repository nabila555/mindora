import { CircleAlert, CircleCheck } from "lucide-react";

import { cn } from "@/lib/utils";

type FormMessageProps = {
  variant: "error" | "success";
  children: React.ReactNode;
  className?: string;
};

/** Form-level feedback. Errors are announced immediately; success politely. */
export function FormMessage({ variant, children, className }: FormMessageProps) {
  const Icon = variant === "error" ? CircleAlert : CircleCheck;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        variant === "error"
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-success/30 bg-success/5 text-foreground",
        className,
      )}
    >
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", variant === "success" && "text-success")}
        aria-hidden
      />
      <div>{children}</div>
    </div>
  );
}
