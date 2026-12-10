// One flight booking: hold, confirmation and e-ticket, cancellation (Khaled, A1: FLT-22,
// FLT-23, FLT-26). The work is in src/features/flights/customer.

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingView } from "@/features/flights/customer/components/booking-view";
import { PageContainer } from "@/features/flights/customer/components/page-shell";

export default function FlightBookingPage({
  params,
}: PageProps<"/[locale]/flights/bookings/[bookingId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <BookingLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

// The id is in the URL (read per request); the booking itself is loaded in the browser,
// with the signed-in user's cookie.
async function BookingLoader({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  return <BookingView bookingId={bookingId} />;
}
