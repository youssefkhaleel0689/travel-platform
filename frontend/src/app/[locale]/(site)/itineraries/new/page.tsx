// Create an itinerary (Abdelrahman, D1: ITN-01). The work is in src/features/itineraries.

import { getTranslations } from "next-intl/server";
import { ItineraryForm } from "@/features/itineraries/components/itinerary-form";
import { PageContainer, PageHeader } from "@/features/itineraries/components/page-shell";

export default async function NewItineraryPage() {
  const t = await getTranslations("Itineraries.form");

  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("createTitle")} description={t("createDescription")} />
      <ItineraryForm mode="create" />
    </PageContainer>
  );
}
