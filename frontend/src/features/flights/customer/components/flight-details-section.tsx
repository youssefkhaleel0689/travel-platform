// Flight details (FLT-17, FLT-30, GEN-06): airline and flight number, both airports with their
// local times and IANA time zones, the duration, every cabin with price, seats remaining and
// baggage, and the airline's extra-baggage and cancellation terms. Public data, loaded on
// the server.

import { ArrowLeftIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { settle } from "../lib/api";
import { errorCodeOf } from "../lib/errors";
import { formatCalendarDate, formatPrice, localParts } from "../lib/format";
import { getFlight } from "../lib/queries";
import { flightRoutes } from "../lib/routes";
import { readPassengerCounts, type RawSearchParams } from "../lib/search-params";
import type { Airport, FlightDetails } from "../lib/types";
import { CabinPicker } from "./cabin-picker";
import { CancellationTiers } from "./cancellation-tiers";
import { FlightStatusBadge } from "./flight-status-badge";
import { FlightTimeline } from "./flight-timeline";
import { DataLabel, PageHeader } from "./page-shell";
import { ErrorState } from "./state-panels";

type FlightDetailsSectionProps = {
  params: Promise<{ flightId: string }>;
  searchParams: Promise<RawSearchParams>;
};

export async function FlightDetailsSection({ params, searchParams }: FlightDetailsSectionProps) {
  const [{ flightId }, query] = await Promise.all([params, searchParams]);
  const result = await settle(getFlight(flightId));
  const t = await getTranslations("Flights");

  if (!result.ok) {
    return (
      <ErrorState
        code={errorCodeOf(result.error)}
        action={
          <Button asChild variant="outline">
            <Link href={flightRoutes.search}>{t("common.backToSearch")}</Link>
          </Button>
        }
      />
    );
  }

  const flight = result.value;
  // Passenger counts come from the search, so the booking page starts with the same party.
  const counts = readPassengerCounts(query);

  // Back to the same route and day, so the traveller lands on the list they came from.
  const backHref = {
    pathname: flightRoutes.search,
    query: {
      departureAirportId: flight.departureAirport.id,
      arrivalAirportId: flight.arrivalAirport.id,
      departureDate: localParts(flight.departureLocalTime).date,
      adults: String(counts.adults),
      children: String(counts.children),
      infants: String(counts.infants),
    },
  };

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="w-fit px-0 text-muted-foreground hover:bg-transparent"
        >
          <Link href={backHref}>
            <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
            {t("common.backToSearch")}
          </Link>
        </Button>
        <PageHeader
          eyebrow={
            <>
              <bdi>{flight.airline.name}</bdi>
              <span aria-hidden="true"> · </span>
              <span dir="ltr" className="font-mono">
                {flight.flightNumber}
              </span>
            </>
          }
          title={
            <span dir="ltr" className="font-mono">
              {flight.departureAirport.id} → {flight.arrivalAirport.id}
            </span>
          }
          description={t("details.route", {
            from: flight.departureAirport.name,
            to: flight.arrivalAirport.name,
          })}
          actions={<FlightStatusBadge status={flight.status} className="h-7 px-3 text-sm" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex flex-col gap-6">
          <section
            aria-labelledby="flight-schedule-title"
            className="flex flex-col gap-8 rounded-xl border border-border bg-card p-5 md:p-6"
          >
            <h2 id="flight-schedule-title" className="text-lg font-semibold tracking-tight">
              {t("details.scheduleTitle")}
            </h2>
            <FlightTimeline
              size="lg"
              departureLocalTime={flight.departureLocalTime}
              arrivalLocalTime={flight.arrivalLocalTime}
              departureAirportId={flight.departureAirport.id}
              arrivalAirportId={flight.arrivalAirport.id}
              durationMinutes={flight.durationMinutes}
            />
            <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
              <AirportBlock
                label={t("details.departs")}
                airport={flight.departureAirport}
                localTime={flight.departureLocalTime}
              />
              <AirportBlock
                label={t("details.arrives")}
                airport={flight.arrivalAirport}
                localTime={flight.arrivalLocalTime}
                end
              />
            </div>
          </section>

          <PolicySection flight={flight} />
        </div>

        <div className="lg:sticky lg:top-24">
          <CabinPicker flight={flight} {...counts} />
        </div>
      </div>
    </div>
  );
}

type AirportBlockProps = {
  label: string;
  airport: Airport;
  localTime: string;
  end?: boolean;
};

/** Airport name, local date and time, and its IANA time zone with the UTC offset. */
async function AirportBlock({ label, airport, localTime, end = false }: AirportBlockProps) {
  const locale = await getLocale();
  const t = await getTranslations("Flights.details");
  const { date, time } = localParts(localTime);
  // The API's local time ends with its UTC offset, for example "+02:00".
  const offset = localTime.slice(19);

  return (
    <div className={end ? "flex flex-col gap-1.5 sm:text-end" : "flex flex-col gap-1.5"}>
      <DataLabel>{label}</DataLabel>
      <p className="font-medium">
        <bdi>{airport.name}</bdi>
      </p>
      <p className="text-sm text-muted-foreground">
        {formatCalendarDate(date, locale, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
        <span aria-hidden="true"> · </span>
        <span dir="ltr" className="font-mono text-foreground">
          {time}
        </span>
      </p>
      <p className="text-xs text-muted-foreground">
        {t("timeZone")}{" "}
        <span dir="ltr" className="font-mono">
          {airport.timeZone} (UTC{offset})
        </span>
      </p>
    </div>
  );
}

/** Extra baggage (FLT-08) and cancellation refund tiers (FLT-09), as the airline set them. */
async function PolicySection({ flight }: { flight: FlightDetails }) {
  const t = await getTranslations("Flights.details");
  const locale = await getLocale();
  const { extraBagPrice, maxExtraBagsPerPassenger, cancellationTiers } = flight.policy;
  const sellsBags = extraBagPrice !== null && (maxExtraBagsPerPassenger ?? 0) > 0;

  return (
    <section
      aria-labelledby="flight-policy-title"
      className="flex flex-col gap-6 rounded-xl border border-border bg-card p-5 md:p-6"
    >
      <h2 id="flight-policy-title" className="text-lg font-semibold tracking-tight">
        {t("policyTitle")}
      </h2>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <DataLabel>{t("baggageTitle")}</DataLabel>
          <p className="text-sm text-muted-foreground">{t("freeBaggageNote")}</p>
          <p className="text-sm">
            {sellsBags
              ? t.rich("extraBags", {
                  price: () => (
                    <span dir="ltr" className="font-mono">
                      {formatPrice(extraBagPrice, "USD", locale)}
                    </span>
                  ),
                  max: maxExtraBagsPerPassenger ?? 0,
                })
              : t("noExtraBags")}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <DataLabel>{t("cancellationTitle")}</DataLabel>
          <CancellationTiers tiers={cancellationTiers} />
        </div>
      </div>
    </section>
  );
}

/** Placeholder of the details page while the flight loads. */
export function FlightDetailsSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-hidden="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  );
}
