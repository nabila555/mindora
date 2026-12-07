import { cookies } from "next/headers";
import { Suspense } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getCurrentProfile } from "@/features/profile/service";
import { CommandPalette } from "@/features/search/components/command-palette";
import { KeyboardShortcuts } from "@/features/shortcuts/components/keyboard-shortcuts";
import { SIDEBAR_COOKIE_NAME } from "@/lib/sidebar";

/**
 * Request-time part of the shell: confirms the session (redirecting to login if
 * there is none, as a second line of defence behind the proxy), loads the
 * profile for the user menu and reads the persisted sidebar state.
 */
async function AppShell({ children }: { children: React.ReactNode }) {
  const [profile, cookieStore] = await Promise.all([getCurrentProfile(), cookies()]);
  const defaultOpen = cookieStore.get(SIDEBAR_COOKIE_NAME)?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar user={{ displayName: profile.display_name, email: profile.email }} />
      <SidebarInset>
        <AppHeader />
        <div className="flex flex-1 flex-col">{children}</div>
      </SidebarInset>
      <CommandPalette />
      <KeyboardShortcuts />
    </SidebarProvider>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
