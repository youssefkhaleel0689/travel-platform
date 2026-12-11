// Favourites (BON-02): the traveller's saved hotels and itineraries. The work is in
// src/features/favourites; this file only places it in the shell. Travellers only: RoleGate
// sends a visitor to sign in and shows other roles an access-denied state.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { RoleGate } from "@/features/auth/components/role-gate";
import { FavouritesList } from "@/features/favourites/components/favourites-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Favourites.page");
  return { title: t("title") };
}

export default async function FavouritesPage() {
  const t = await getTranslations("Favourites.page");

  return (
    <RoleGate allow={["USER"]}>
      <PageContainer>
        <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
        <FavouritesList />
      </PageContainer>
    </RoleGate>
  );
}
