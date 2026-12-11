// Forgot password, step 2: the code from the email and a new password (Taher, C2: ACC-07).
// Takes an optional `?token=<code>`. The work is in src/features/password-reset.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { ResetPasswordForm } from "@/features/password-reset/components/reset-password-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PasswordReset");
  return { title: t("reset.title") };
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/[locale]/reset-password">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12 md:py-16">
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <ResetSection searchParams={searchParams} />
    </Suspense>
  );
}

// The code may come in the link; it is only a prefill, checked again before sending.
async function ResetSection({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await searchParams;
  const code = typeof token === "string" ? token.slice(0, 128) : "";
  return <ResetPasswordForm initialCode={code} />;
}
