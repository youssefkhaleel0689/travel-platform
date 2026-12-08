"use client";

// FLT-29: who is booked on one flight of the airline: reference, passenger names, cabin,
// seats and state (Confirmed, Completed or Cancelled), 10 per page (GEN-05), the seats left
// per cabin, and the passenger list as a CSV file. Document numbers are never shown.

import { useState } from "react";
import { DownloadIcon, Loader2Icon, UsersIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { FlightStatusBadge } from "@/features/flights/customer/components/flight-status-badge";
import { DataLabel } from "@/features/flights/customer/components/page-shell";
import { Pager } from "@/features/flights/customer/components/pager";
import { formatInTimeZone } from "@/features/flights/customer/lib/format";
import { getAllAirports } from "@/features/flights/customer/lib/queries";
import { Link } from "@/i18n/navigation";
import { isBookingStatus } from "@/lib/booking-status";
import { cn } from "@/lib/utils";
import { errorCodeOf } from "../lib/errors";
import { exportPassengers, getFlightBookings, getMyFlight } from "../lib/queries";
import { airlineRoutes } from "../lib/routes";
import { AIRLINE_BOOKING_STATUSES, type AirlineBookingStatus } from "../lib/types";
import { LocalTime } from "./local-time";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

type FlightBookingsProps = {
  flightId: string;
  page: number;
  status: AirlineBookingStatus | undefined;
};

export function FlightBookings({ flightId, page, status }: FlightBookingsProps) {
  const t = useTranslations("Airline.bookings");
  const tCabins = useTranslations("Flights.cabins");
  const tStatus = useTranslations("BookingStatus");
  const tErrors = useTranslations("Airline.errors");
  const tPassenger = useTranslations("Flights.passengerTypes");
  const locale = useLocale();
  const [exporting, setExporting] = useState(false);
  const { state, reload } = useLoad(`bookings-${flightId}-${status ?? "ALL"}-${page}`, async () => {
    const [bookings, flight, airports] = await Promise.all([
      getFlightBookings(flightId, page, status),
      getMyFlight(flightId),
      getAllAirports(),
    ]);
    return { bookings, flight, airports };
  });

  async function onExport() {
    setExporting(true);
    try {
      const { blob, filename } = await exportPassengers(flightId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
    } finally {
      setExporting(false);
    }
  }

  const listHref = (next: { page?: number; status?: AirlineBookingStatus }) => ({
    pathname: airlineRoutes.flightBookings(flightId),
    query: {
      ...(next.status ? { status: next.status } : {}),
      ...(next.page && next.page > 1 ? { page: next.page } : {}),
    },
  });

  return (
    <LoadGate state={state} returnTo={airlineRoutes.flightBookings(flightId)} onRetry={reload}>
      {({ bookings, flight, airports }) => {
        const departureZone = airports.find((a) => a.id === flight.departureAirportId)?.timeZone;
        const items = bookings.bookings.items;
        return (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <DataLabel>{t("flight")}</DataLabel>
                  <Link
                    href={airlineRoutes.flight(flight.id)}
                    dir="ltr"
                    className="font-mono text-xl font-semibold hover:underline"
                  >
                    {flight.flightNumber}
                  </Link>
                </div>
                <div>
                  <DataLabel>{t("departure")}</DataLabel>
                  <LocalTime
                    localInput={flight.departureLocalInput}
                    airportId={flight.departureAirportId}
                  />
                </div>
                <div>
                  <DataLabel>{t("arrival")}</DataLabel>
                  <LocalTime
                    localInput={flight.arrivalLocalInput}
                    airportId={flight.arrivalAirportId}
                  />
                </div>
                <FlightStatusBadge status={flight.status} />
              </div>
              <Button onClick={() => void onExport()} disabled={exporting}>
                {exporting ? (
                  <Loader2Icon data-icon="inline-start" className="animate-spin" />
                ) : (
                  <DownloadIcon data-icon="inline-start" />
                )}
                {t("export")}
              </Button>
            </div>

            <section aria-labelledby="seats-heading" className="flex flex-col gap-3">
              <h2 id="seats-heading" className="text-lg font-semibold">
                {t("seatsTitle")}
              </h2>
              {bookings.seats.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noCabins")}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {bookings.seats.map((cabin) => (
                    <li key={cabin.category} className="rounded-lg border border-border bg-card p-4">
                      <DataLabel>{tCabins(cabin.category)}</DataLabel>
                      <p className="font-mono text-2xl font-semibold tabular-nums" dir="ltr">
                        {cabin.remainingSeats}
                        <span className="text-sm font-normal text-muted-foreground">
                          {" "}
                          / {cabin.totalSeats}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("seatsDetail", { booked: cabin.bookedSeats, held: cabin.heldSeats })}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="bookings-heading" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="bookings-heading" className="text-lg font-semibold">
                  {t("listTitle", { count: bookings.bookings.meta.totalItems })}
                </h2>
                <nav
                  aria-label={t("filterLabel")}
                  className="flex w-fit max-w-full overflow-x-auto rounded-full border border-border bg-background p-1"
                >
                  {[undefined, ...AIRLINE_BOOKING_STATUSES].map((item) => {
                    const current = item === status;
                    return (
                      <Link
                        key={item ?? "ALL"}
                        href={listHref({ status: item })}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          "flex h-8 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
                          "focus-visible:ring-3 focus-visible:ring-ring/50",
                          current
                            ? "bg-foreground text-background"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {item ? tStatus(item) : t("all")}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              {items.length === 0 ? (
                <Empty className="border border-border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <UsersIcon />
                    </EmptyMedia>
                    <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                    <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[720px] text-sm">
                    <caption className="sr-only">{t("listCaption")}</caption>
                    <thead className="border-b border-border text-xs tracking-[0.08em] text-muted-foreground uppercase">
                      <tr>
                        {(["reference", "passengers", "cabin", "seats", "status", "confirmed"] as const).map(
                          (column) => (
                            <th key={column} scope="col" className="px-4 py-3 text-start font-semibold">
                              {t(`columns.${column}`)}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((booking) => (
                        <tr key={booking.id} className="border-b border-border last:border-b-0">
                          <td dir="ltr" className="px-4 py-3 text-start align-top font-mono">
                            {booking.bookingReference ?? "—"}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <ul className="flex flex-col gap-0.5">
                              {booking.passengers.map((passenger, index) => (
                                <li key={index}>
                                  <bdi>{passenger.fullName}</bdi>{" "}
                                  <span className="text-xs text-muted-foreground">
                                    {tPassenger(passenger.passengerType)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td className="px-4 py-3 align-top">{tCabins(booking.cabin)}</td>
                          <td className="px-4 py-3 align-top font-mono tabular-nums">
                            {booking.seats}
                          </td>
                          <td className="px-4 py-3 align-top">
                            {isBookingStatus(booking.status) ? (
                              <BookingStatusBadge status={booking.status} />
                            ) : (
                              booking.status
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-muted-foreground">
                            {booking.confirmedAt && departureZone ? (
                              <span dir="ltr" className="font-mono text-xs">
                                {formatInTimeZone(booking.confirmedAt, departureZone, locale, {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Pager
                meta={bookings.bookings.meta}
                label={t("pagesLabel")}
                hrefFor={(next) => listHref({ page: next, status })}
              />
            </section>
          </div>
        );
      }}
    </LoadGate>
  );
}
