// Airline moderator: bookings and passenger CSV of one flight (Marawan, A2: FLT-29). The
// work is in src/features/flights/airline.

import { Suspense } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { first, type RawSearchParams } from "@/features/flights/customer/lib/search-params";
import { FlightBookings } from "@/features/flights/airline/components/flight-bookings";
import { airlineRoutes } from "@/features/flights/airline/lib/routes";
import {
  AIRLINE_BOOKING_STATUSES,
  type AirlineBookingStatus,
} from "@/features/flights/airline/lib/types";
import { Link } from "@/i18n/navigation";

// Per request only: see the note in flights/bookings/[bookingId]/page.tsx.
export const instant = false;

export default async function FlightBookingsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/airline/flights/[flightId]/bookings">) {
  const t = await getTranslations("Airline.bookings");
  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="ghost">
            <Link href={airlineRoutes.flights}>
              <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
              {t("back")}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <BookingsLoader params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function BookingsLoader({
  params,
  searchParams,
}: {
  params: Promise<{ flightId: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ flightId }, query] = await Promise.all([params, searchParams]);
  const requested = first(query.status).toUpperCase();
  const status = (AIRLINE_BOOKING_STATUSES as readonly string[]).includes(requested)
    ? (requested as AirlineBookingStatus)
    : undefined;
  const page = Math.max(1, Math.floor(Number(first(query.page))) || 1);
  return <FlightBookings flightId={flightId} page={page} status={status} />;
}
