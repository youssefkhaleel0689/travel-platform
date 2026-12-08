"use client";

// FLT-03, FLT-30: the flights of the moderator's airline, 10 per page (GEN-05), soonest
// departure first, filtered by state. Each row opens the flight (edit, cabins, cancel) and
// its bookings (FLT-29).

import { PlaneIcon, PlusIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { FlightStatusBadge } from "@/features/flights/customer/components/flight-status-badge";
import { Pager } from "@/features/flights/customer/components/pager";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { remainingSeats } from "../lib/format";
import { getMyFlights } from "../lib/queries";
import { airlineRoutes } from "../lib/routes";
import { FLIGHT_STATUSES, type FlightStatus } from "../lib/types";
import { LocalTime } from "./local-time";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

type FlightsListProps = {
  status: FlightStatus | undefined;
  page: number;
};

export function FlightsList({ status, page }: FlightsListProps) {
  const t = useTranslations("Airline.flights");
  const tCommon = useTranslations("Flights.common");
  const { state, reload } = useLoad(`flights-${status ?? "ALL"}-${page}`, () =>
    getMyFlights(page, status),
  );

  const filters: (FlightStatus | undefined)[] = [undefined, ...FLIGHT_STATUSES];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label={t("filterLabel")}
          className="flex w-fit max-w-full overflow-x-auto rounded-full border border-border bg-background p-1"
        >
          {filters.map((item) => {
            const current = item === status;
            return (
              <Link
                key={item ?? "ALL"}
                href={{ pathname: airlineRoutes.flights, query: item ? { status: item } : {} }}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  current
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item ? t(`filters.${item}`) : t("filters.ALL")}
              </Link>
            );
          })}
        </nav>
        <Button asChild>
          <Link href={airlineRoutes.newFlight}>
            <PlusIcon data-icon="inline-start" />
            {t("newFlight")}
          </Link>
        </Button>
      </div>

      <LoadGate state={state} returnTo={airlineRoutes.flights} onRetry={reload}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <Empty className="border border-border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PlaneIcon />
                </EmptyMedia>
                <EmptyTitle>{status ? t("emptyFilteredTitle") : t("emptyTitle")}</EmptyTitle>
                <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild variant="outline">
                  <Link href={airlineRoutes.newFlight}>{t("newFlight")}</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[760px] text-sm">
                  <caption className="sr-only">{t("tableCaption")}</caption>
                  <thead className="border-b border-border text-xs tracking-[0.08em] text-muted-foreground uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-start font-semibold">
                        {t("columns.flight")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-semibold">
                        {t("columns.departure")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-semibold">
                        {t("columns.arrival")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-semibold">
                        {t("columns.seats")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-semibold">
                        {t("columns.status")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-end font-semibold">
                        <span className="sr-only">{t("columns.actions")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((flight) => {
                      const total = flight.cabinInventory.reduce((sum, c) => sum + c.totalSeats, 0);
                      const left = flight.cabinInventory.reduce((sum, c) => sum + remainingSeats(c), 0);
                      return (
                        <tr key={flight.id} className="border-b border-border last:border-b-0">
                          <td className="px-4 py-3 align-top">
                            <Link
                              href={airlineRoutes.flight(flight.id)}
                              className="font-mono font-medium hover:underline"
                              dir="ltr"
                            >
                              {flight.flightNumber}
                            </Link>
                            <p dir="ltr" className="font-mono text-xs text-muted-foreground">
                              {flight.departureAirportId} → {flight.arrivalAirportId}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {tCommon("duration", {
                                hours: Math.floor(flight.durationMinutes / 60),
                                minutes: flight.durationMinutes % 60,
                              })}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <LocalTime
                              localInput={flight.departureLocalInput}
                              airportId={flight.departureAirportId}
                            />
                          </td>
                          <td className="px-4 py-3 align-top">
                            <LocalTime
                              localInput={flight.arrivalLocalInput}
                              airportId={flight.arrivalAirportId}
                            />
                          </td>
                          <td className="px-4 py-3 align-top">
                            {flight.cabinInventory.length === 0 ? (
                              <span className="text-muted-foreground">{t("noCabins")}</span>
                            ) : (
                              <span className="font-mono tabular-nums" dir="ltr">
                                {t("seatsLeftOf", { left, total })}
                              </span>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {t("cabinCount", { count: flight.cabinInventory.length })}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <FlightStatusBadge status={flight.status} />
                          </td>
                          <td className="px-4 py-3 text-end align-top">
                            <div className="flex justify-end gap-2">
                              <Button asChild variant="ghost" size="sm">
                                <Link href={airlineRoutes.flightBookings(flight.id)}>
                                  <UsersIcon data-icon="inline-start" />
                                  {t("bookings")}
                                </Link>
                              </Button>
                              <Button asChild variant="secondary" size="sm">
                                <Link href={airlineRoutes.flight(flight.id)}>{t("manage")}</Link>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager
                meta={meta}
                label={t("pagesLabel")}
                hrefFor={(next) => ({
                  pathname: airlineRoutes.flights,
                  query: { ...(status ? { status } : {}), ...(next > 1 ? { page: next } : {}) },
                })}
              />
            </div>
          )
        }
      </LoadGate>
    </div>
  );
}
