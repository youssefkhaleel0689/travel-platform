// Airline moderator: the airline profile and logo (Marawan, A2: FLT-01, GEN-08). The work is
// in src/features/flights/airline; this file only places it in the shell.

import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { AirlineAreaNav } from "@/features/flights/airline/components/area-nav";
import { MyAirlineProfile } from "@/features/flights/airline/components/my-airline-profile";

export default async function AirlineProfilePage() {
  const t = await getTranslations("Airline.profile");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <AirlineAreaNav />
      <MyAirlineProfile />
    </PageContainer>
  );
}
