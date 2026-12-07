"use client";

import { Keyboard } from "lucide-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { emitAppEvent } from "@/lib/app-events";

import { useSingleKeyShortcuts } from "../preference";

export function ShortcutSettings() {
  const [enabled, setEnabled] = useSingleKeyShortcuts();
  const id = useId();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Checkbox
          id={id}
          checked={enabled}
          onCheckedChange={(checked) => setEnabled(checked === true)}
          aria-describedby={`${id}-hint`}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor={id}>Single-key shortcuts</Label>
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            Keys like N for a new note or G then D for the dashboard. Turn them off if they get in
            the way of a screen reader or other assistive software.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => emitAppEvent("open-shortcuts")}
      >
        <Keyboard aria-hidden />
        Show all shortcuts
      </Button>
    </div>
  );
}
