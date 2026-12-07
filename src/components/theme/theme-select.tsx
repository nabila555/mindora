"use client";

import { THEME_OPTIONS } from "@/components/theme/theme-options";
import { useTheme } from "@/components/theme/theme-provider";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { isThemePreference } from "@/lib/theme";

/** Card-style theme picker for the settings page. */
export function ThemeSelect() {
  const { theme, setTheme } = useTheme();

  return (
    <RadioGroup
      aria-label="Theme"
      value={theme}
      onValueChange={(value) => {
        if (isThemePreference(value)) setTheme(value);
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <Label
          key={value}
          htmlFor={`theme-${value}`}
          className="flex cursor-pointer items-center gap-3 rounded-lg border bg-card p-3 font-normal transition-colors hover:bg-muted/50 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-muted/40"
        >
          <RadioGroupItem id={`theme-${value}`} value={value} />
          <Icon className="size-4 text-muted-foreground" aria-hidden />
          <span className="text-sm font-medium">{label}</span>
        </Label>
      ))}
    </RadioGroup>
  );
}
