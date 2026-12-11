// Email verification (Ahmed: ACC-02). The link in the verification email opens this page with
// ?token=... when the backend's optional EMAIL_VERIFICATION_LINK_BASE points here; the page
// then calls the existing GET /api/auth/verify-email. Without a token it shows the signed-in
// account's status with "Resend email" (linked from the banner and from EMAIL_NOT_VERIFIED).
// The work is in src/features/email-verification.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { VerifyEmailView } from "@/features/email-verification/components/verify-email-view";
import { readToken } from "@/features/email-verification/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("EmailVerification");
  return { title: t("title") };
}

export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/[locale]/verify-email">) {
  const t = await getTranslations("EmailVerification");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-48 rounded-xl" />}>
        <TokenLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The token comes from the URL (read per request); the check runs in the browser.
async function TokenLoader({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <VerifyEmailView token={readToken(params.token)} hadToken={params.token !== undefined} />;
}
