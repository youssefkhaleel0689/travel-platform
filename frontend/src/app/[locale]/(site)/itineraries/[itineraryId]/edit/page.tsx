// Edit an itinerary's title, countries and start date (Abdelrahman, D1: ITN-01).

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { FormSkeleton, ItineraryForm } from "@/features/itineraries/components/itinerary-form";
import { PageContainer, PageHeader } from "@/features/itineraries/components/page-shell";

export const instant = false;

export default async function EditItineraryPage({
  params,
}: PageProps<"/[locale]/itineraries/[itineraryId]/edit">) {
  const t = await getTranslations("Itineraries.form");

  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("editTitle")} description={t("editDescription")} />
      <Suspense fallback={<FormSkeleton />}>
        <EditLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function EditLoader({ params }: { params: Promise<{ itineraryId: string }> }) {
  const { itineraryId } = await params;
  return <ItineraryForm mode="edit" itineraryId={itineraryId} />;
}
