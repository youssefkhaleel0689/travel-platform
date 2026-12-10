// Flight details (Khaled, A1: FLT-17). The work is in src/features/flights/customer.

import { Suspense } from "react";
import { PageContainer } from "@/features/flights/customer/components/page-shell";
import {
  FlightDetailsSection,
  FlightDetailsSkeleton,
} from "@/features/flights/customer/components/flight-details-section";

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
