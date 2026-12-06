// One flight booking: hold, confirmation and e-ticket, cancellation (Khaled, A1: FLT-22,
// FLT-23, FLT-26). The work is in src/features/flights/customer.

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingView } from "@/features/flights/customer/components/booking-view";
import { PageContainer } from "@/features/flights/customer/components/page-shell";

// This page renders per request (live flight data, the signed-in user's booking), so it has
// no useful static shell. The app shell reads usePathname() outside <Suspense>, which blocks
// prerendering a route with a dynamic [id]; `instant = false` lets this route block instead
// (node_modules/next/dist/docs/messages/blocking-prerender-client-hook.md).
export const instant = false;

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
