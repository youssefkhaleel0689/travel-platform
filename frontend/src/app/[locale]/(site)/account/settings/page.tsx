// Account security (Taher, C2: ACC-08, ACC-12): password change and deactivation. The work is
// in src/features/account; this file only places it in the shell.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { SettingsPage } from "@/features/account/components/settings-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.settingsPage");
  return { title: t("title") };
}

export default async function AccountSettingsPage() {
  const t = await getTranslations("Account.settingsPage");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <SettingsPage />
    </PageContainer>
  );
}
