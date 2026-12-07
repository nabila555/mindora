import type { Metadata } from "next";
import { Suspense } from "react";

import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { AuthFormSkeleton } from "@/features/auth/components/auth-form-skeleton";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { getCurrentProfile } from "@/features/profile/service";
import { timeZoneOptions } from "@/features/profile/timezones";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Profile" };

async function ProfileFormLoader() {
  const profile = await getCurrentProfile();
  return (
    <ProfileForm
      displayName={profile.display_name}
      timezone={profile.timezone}
      email={profile.email}
      timeZones={timeZoneOptions(profile.timezone)}
    />
  );
}

export default function ProfilePage() {
  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Profile" description="How you appear in Second Brain." />
      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle>
            <h2>Personal details</h2>
          </CardTitle>
          <CardDescription>Only you can see this information.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<AuthFormSkeleton fields={3} />}>
            <ProfileFormLoader />
          </Suspense>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
