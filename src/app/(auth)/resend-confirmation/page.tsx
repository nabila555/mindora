import type { Metadata } from "next";
import Link from "next/link";

import { LOGIN_PATH } from "@/config/routes";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ResendConfirmationForm } from "@/features/auth/components/resend-confirmation";

export const metadata: Metadata = { title: "Resend confirmation email" };

export default function ResendConfirmationPage() {
  return (
    <AuthCard
      title="Confirm your email"
      description="Enter the email you signed up with and we'll send you a new confirmation link."
      footer={
        <Link
          href={LOGIN_PATH}
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      <ResendConfirmationForm />
    </AuthCard>
  );
}
