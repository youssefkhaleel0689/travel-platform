// Airline moderator: one flight, its schedule, cabins and cancellation (Marawan, A2: FLT-04,
// FLT-05, FLT-06). The work is in src/features/flights/airline.

import { Suspense } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { FlightManage } from "@/features/flights/airline/components/flight-manage";
import { airlineRoutes } from "@/features/flights/airline/lib/routes";
import { Link } from "@/i18n/navigation";

// Per request only (the moderator's live flight data): see the note in
// flights/bookings/[bookingId]/page.tsx about `instant = false`.
export const instant = false;

export default async function ManageFlightPage({
  params,
}: PageProps<"/[locale]/airline/flights/[flightId]">) {
  const t = await getTranslations("Airline.manage");
  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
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
        <FlightLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function FlightLoader({ params }: { params: Promise<{ flightId: string }> }) {
  const { flightId } = await params;
  return <FlightManage flightId={flightId} />;
}
