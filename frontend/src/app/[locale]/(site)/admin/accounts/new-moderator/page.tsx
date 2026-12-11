// Admin: create a moderator for one airline or hotel (Taher, C2: ACC-13). The work is in
// src/features/admin/accounts; this file only places it in the shell.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminTabs } from "@/features/admin/accounts/components/admin-shared";
import { NewModeratorForm } from "@/features/admin/accounts/components/new-moderator-form";
import { readNewModeratorQuery, type RawSearchParams } from "@/features/admin/accounts/lib/query";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminAccounts.newModerator");
  return { title: t("title") };
}

export default async function NewModeratorPage({
  searchParams,
}: PageProps<"/[locale]/admin/accounts/new-moderator">) {
  const t = await getTranslations("AdminAccounts");
  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("newModerator.title")}
        description={t("newModerator.description")}
      />
      <AdminTabs current="newModerator" />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <FormLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// ?role= and ?providerId= prefill the form (read per request).
async function FormLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { role, providerId } = readNewModeratorQuery(await searchParams);
  return <NewModeratorForm initialRole={role} initialProviderId={providerId} />;
}
