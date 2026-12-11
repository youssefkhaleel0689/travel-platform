// Create a traveller account (Taher, C2: ACC-01). Takes `?returnTo=<path without the locale>`.
// The work is in src/features/auth.

import { Suspense } from "react";
import { AuthFormSkeleton, RegisterSection } from "@/features/auth/components/auth-sections";

export default function RegisterPage({ searchParams }: PageProps<"/[locale]/register">) {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <RegisterSection searchParams={searchParams} />
    </Suspense>
  );
}
