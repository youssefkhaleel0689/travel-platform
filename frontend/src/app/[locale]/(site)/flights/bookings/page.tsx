// My flight bookings (Khaled, A1: FLT-25). The work is in src/features/flights/customer.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { MyBookings } from "@/features/flights/customer/components/my-bookings";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { flightRoutes } from "@/features/flights/customer/lib/routes";
import { first, type RawSearchParams } from "@/features/flights/customer/lib/search-params";
import { BOOKING_GROUPS, type BookingGroup } from "@/features/flights/customer/lib/types";

export default async function MyFlightBookingsPage({
  searchParams,
}: PageProps<"/[locale]/flights/bookings">) {
  const t = await getTranslations("Flights.myBookings");

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="outline">
            <Link href={flightRoutes.search}>
              <SearchIcon data-icon="inline-start" />
              {t("searchFlights")}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
        <BookingsLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The group and page are in the URL (read per request); the bookings are loaded in the
// browser, with the signed-in user's cookie.
async function BookingsLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = await searchParams;
  const requested = first(query.group).toUpperCase();
  const group: BookingGroup = (BOOKING_GROUPS as readonly string[]).includes(requested)
    ? (requested as BookingGroup)
    : "UPCOMING";
  const page = Math.max(1, Math.floor(Number(first(query.page))) || 1);
  return <MyBookings group={group} page={page} />;
}
