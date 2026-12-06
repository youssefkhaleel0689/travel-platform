// Flight details (Khaled, A1: FLT-17). The work is in src/features/flights/customer.

import { Suspense } from "react";
import { PageContainer } from "@/features/flights/customer/components/page-shell";
import {
  FlightDetailsSection,
  FlightDetailsSkeleton,
} from "@/features/flights/customer/components/flight-details-section";

// This page renders per request (live flight data, the signed-in user's booking), so it has
// no useful static shell. The app shell reads usePathname() outside <Suspense>, which blocks
// prerendering a route with a dynamic [id]; `instant = false` lets this route block instead
// (node_modules/next/dist/docs/messages/blocking-prerender-client-hook.md).
export const instant = false;

export default function FlightDetailsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/flights/[flightId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<FlightDetailsSkeleton />}>
        <FlightDetailsSection params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
