// Admin: deactivate or reactivate an airline or hotel (Taher, C2: ACC-15). The work is in
// src/features/admin/accounts; this file only places it in the shell.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { AdminTabs } from "@/features/admin/accounts/components/admin-shared";
import { ProvidersPanel } from "@/features/admin/accounts/components/providers-panel";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminAccounts.providers");
  return { title: t("pageTitle") };
}

export default async function AdminProvidersPage() {
  const t = await getTranslations("AdminAccounts");
  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("providers.pageTitle")}
        description={t("providers.pageDescription")}
      />
      <AdminTabs current="providers" />
      <ProvidersPanel />
    </PageContainer>
  );
}
