// Sign in (Taher, C2: ACC-04, ACC-05, ACC-10). Takes `?returnTo=<path without the locale>`.
// The work is in src/features/auth.

import { Suspense } from "react";
import { AuthFormSkeleton, LoginSection } from "@/features/auth/components/auth-sections";

export default function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <LoginSection searchParams={searchParams} />
    </Suspense>
  );
}
