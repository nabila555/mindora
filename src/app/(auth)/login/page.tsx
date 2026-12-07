import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SIGNUP_PATH } from "@/config/routes";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthFormSkeleton } from "@/features/auth/components/auth-form-skeleton";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Sign in" };

const QUERY_ERRORS: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Sign in, or request a new link.",
};

async function LoginFormWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const errorKey = typeof params.error === "string" ? params.error : undefined;
  return <LoginForm next={next} initialError={errorKey ? QUERY_ERRORS[errorKey] : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to your second brain."
      footer={
        <>
          New here?{" "}
          <Link
            href={SIGNUP_PATH}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <Suspense fallback={<AuthFormSkeleton fields={2} />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
