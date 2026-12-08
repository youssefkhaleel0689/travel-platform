// Airline moderator: the airline's flights (Marawan, A2: FLT-03, FLT-30). The work is in
// src/features/flights/airline.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { first, type RawSearchParams } from "@/features/flights/customer/lib/search-params";
import { AirlineAreaNav } from "@/features/flights/airline/components/area-nav";
import { FlightsList } from "@/features/flights/airline/components/flights-list";
import { FLIGHT_STATUSES, type FlightStatus } from "@/features/flights/airline/lib/types";

export default async function AirlineFlightsPage({
  searchParams,
}: PageProps<"/[locale]/airline/flights">) {
  const t = await getTranslations("Airline.flights");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <AirlineAreaNav />
      <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
        <FlightsLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The filter and page are in the URL (read per request); the flights load in the browser.
async function FlightsLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = await searchParams;
  const requested = first(query.status).toUpperCase();
  const status = (FLIGHT_STATUSES as readonly string[]).includes(requested)
    ? (requested as FlightStatus)
    : undefined;
  const page = Math.max(1, Math.floor(Number(first(query.page))) || 1);
  return <FlightsList status={status} page={page} />;
}
