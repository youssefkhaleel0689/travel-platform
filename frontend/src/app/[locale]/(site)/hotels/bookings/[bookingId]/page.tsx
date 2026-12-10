// One hotel booking: hold countdown, confirmation (Youssef, B2: HTL-18; cancellation and the
// review come in later PRs). The work is in src/features/hotels/customer.

import { Suspense } from "react";
import { PageContainer } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingView } from "@/features/hotels/customer/components/booking-view";

export default function HotelBookingPage({
  params,
}: PageProps<"/[locale]/hotels/bookings/[bookingId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <BookingLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

// The id is in the URL (read per request); the booking itself is loaded in the browser, with
// the signed-in user's cookie.
async function BookingLoader({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  return <BookingView bookingId={bookingId} />;
}
