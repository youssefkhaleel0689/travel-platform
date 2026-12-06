// Flight search and results (Khaled, A1: FLT-11, FLT-12, FLT-15). The work is in
// src/features/flights/customer; this file only places it in the shell.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { TicketIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import {
  FlightSearchSection,
  SearchFormSkeleton,
} from "@/features/flights/customer/components/search-section";
import { flightRoutes } from "@/features/flights/customer/lib/routes";

export default async function FlightsPage({ searchParams }: PageProps<"/[locale]/flights">) {
  const t = await getTranslations("Flights.searchPage");

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="outline">
            <Link href={flightRoutes.myBookings}>
              <TicketIcon data-icon="inline-start" />
              {t("myBookings")}
            </Link>
          </Button>
        }
      />
      {/* The criteria are in the URL: read per request, so behind Suspense. */}
      <Suspense fallback={<SearchFormSkeleton />}>
        <FlightSearchSection searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
