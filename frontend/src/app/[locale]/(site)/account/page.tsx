// Account profile (Taher, C2: ACC-09). The work is in src/features/account; this file only
// places it in the shell. The profile loads in the browser, with the signed-in user's cookie.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { ProfilePage } from "@/features/account/components/profile-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.profilePage");
  return { title: t("title") };
}

export default async function AccountPage() {
  const t = await getTranslations("Account.profilePage");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <ProfilePage />
    </PageContainer>
  );
}
