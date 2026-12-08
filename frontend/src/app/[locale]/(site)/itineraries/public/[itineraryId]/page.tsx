// A public itinerary, read-only, with clone and report (Abdelrahman, D1: ITN-20, ITN-21,
// GEN-09). Open to guests. The work is in src/features/itineraries.

import { Suspense } from "react";
import { PageContainer } from "@/features/itineraries/components/page-shell";
import { PlannerSkeleton } from "@/features/itineraries/components/planner";
import { PublicItineraryView } from "@/features/itineraries/components/public-itinerary";

export const instant = false;

export default function PublicItineraryPage({
  params,
}: PageProps<"/[locale]/itineraries/public/[itineraryId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<PlannerSkeleton />}>
        <PublicLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function PublicLoader({ params }: { params: Promise<{ itineraryId: string }> }) {
  const { itineraryId } = await params;
  return <PublicItineraryView itineraryId={itineraryId} />;
}
