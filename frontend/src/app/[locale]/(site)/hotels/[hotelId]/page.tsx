// Hotel details (Youssef, B2: HTL-02, HTL-15, HTL-24). The work is in
// src/features/hotels/customer; this file only places it in the shell, like the flight details.

import { Suspense } from "react";
import { PageContainer } from "@/components/common/page-shell";
import {
  HotelDetailsSection,
  HotelDetailsSkeleton,
} from "@/features/hotels/customer/components/hotel-details-section";

export default function HotelDetailsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/hotels/[hotelId]">) {
  return (
    <PageContainer>
      {/* The hotel id and the stay come from the URL: read per request, so behind Suspense. */}
      <Suspense fallback={<HotelDetailsSkeleton />}>
        <HotelDetailsSection params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
