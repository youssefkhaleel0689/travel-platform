// Admin: create an airline profile (Marawan, A2: FLT-01, GEN-08). Taher (C2) links it from
// the admin navigation. The work is in src/features/flights/airline.

import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { AdminNewAirline } from "@/features/flights/airline/components/admin-new-airline";

export default async function AdminNewAirlinePage() {
  const t = await getTranslations("Airline.adminNew");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <AdminNewAirline />
    </PageContainer>
  );
}
