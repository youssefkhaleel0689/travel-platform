// The itinerary planner (Abdelrahman, D1: ITN-03 … ITN-18, ITN-20, ITN-25, ITN-26). The
// work is in src/features/itineraries.

import { Suspense } from "react";
import { ItineraryPlanner, PlannerSkeleton } from "@/features/itineraries/components/planner";
import { PageContainer } from "@/features/itineraries/components/page-shell";

// Rendered per request (the signed-in owner's data, a dynamic [id]): no useful static shell.
// Same reason as the flight booking page (blocking-prerender-client-hook.md).
export const instant = false;

export default function ItineraryPlannerPage({
  params,
}: PageProps<"/[locale]/itineraries/[itineraryId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<PlannerSkeleton />}>
        <PlannerLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function PlannerLoader({ params }: { params: Promise<{ itineraryId: string }> }) {
  const { itineraryId } = await params;
  return <ItineraryPlanner itineraryId={itineraryId} />;
}
