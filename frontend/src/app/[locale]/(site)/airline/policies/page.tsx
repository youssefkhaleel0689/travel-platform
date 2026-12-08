// Airline moderator: extra baggage and cancellation tiers (Marawan, A2: FLT-08, FLT-09).
// The work is in src/features/flights/airline.

import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { AirlinePolicies } from "@/features/flights/airline/components/airline-policies";
import { AirlineAreaNav } from "@/features/flights/airline/components/area-nav";

export default async function AirlinePoliciesPage() {
  const t = await getTranslations("Airline.policies");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <AirlineAreaNav />
      <AirlinePolicies />
    </PageContainer>
  );
}
