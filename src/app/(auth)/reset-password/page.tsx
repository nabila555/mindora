import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthFormSkeleton } from "@/features/auth/components/auth-form-skeleton";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { requireUser } from "@/features/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the reset email, which signs the user in first. */
async function SignedInResetForm() {
  await requireUser();
  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Choose a new password" description="You'll use it the next time you sign in.">
      <Suspense fallback={<AuthFormSkeleton fields={2} />}>
        <SignedInResetForm />
      </Suspense>
    </AuthCard>
  );
}
