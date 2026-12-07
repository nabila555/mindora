import type { Metadata } from "next";
import Link from "next/link";

import { LOGIN_PATH } from "@/config/routes";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignupForm } from "@/features/auth/components/signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      description="Start building your knowledge base with Mindora. Everything you save is private to you."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={LOGIN_PATH}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthCard>
  );
}
