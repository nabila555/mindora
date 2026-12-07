import type { Metadata } from "next";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { ThemeSelect } from "@/components/theme/theme-select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShortcutSettings } from "@/features/shortcuts/components/shortcut-settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Settings" description="Manage your preferences." />

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>
            <h2>Appearance</h2>
          </CardTitle>
          <CardDescription>
            Choose how Second Brain looks. System follows your device setting. Saved on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeSelect />
        </CardContent>
      </Card>

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>
            <h2>Keyboard</h2>
          </CardTitle>
          <CardDescription>
            Press ? anywhere to see every shortcut. Saved on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ShortcutSettings />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
