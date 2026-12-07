import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FormFieldProps = Omit<React.ComponentProps<typeof Input>, "id"> & {
  label: string;
  name: string;
  /** Validation messages for this field; the first one is shown. */
  errors?: string[] | undefined;
  hint?: React.ReactNode;
  /** Rendered on the right of the label row, e.g. a "Forgot password?" link. */
  labelAction?: React.ReactNode;
};

/** A labelled input with its hint and error wired up for assistive technology. */
export function FormField({
  label,
  name,
  errors,
  hint,
  labelAction,
  className,
  ...inputProps
}: FormFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const error = errors?.[0];
  // The error replaces the hint, so describe the input by whichever is shown.
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {labelAction}
      </div>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-9"
        {...inputProps}
      />
      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
