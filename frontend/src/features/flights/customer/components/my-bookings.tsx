"use client";

// My flight bookings (FLT-25): Upcoming, Past and Cancelled, with how many each holds, one
// page of 10 at a time (GEN-05). Each row shows the reference, route, date, passengers,
// cabin, state and total, and opens the booking. Times are shown in each departure airport's
// time zone (GEN-06): this answer carries UTC times only, so the airports list gives the zones.

import { useEffect, useState } from "react";
import { ChevronRightIcon, SearchIcon, TicketIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { isBookingStatus } from "@/lib/booking-status";
import { errorCodeOf, isSignInError, type FlightErrorCode } from "../lib/errors";
import { formatInTimeZone, formatPrice } from "../lib/format";
import { getAllAirports, getMyBookings } from "../lib/queries";
import { flightRoutes } from "../lib/routes";
import {
  BOOKING_GROUPS,
  type BookingGroup,
  type MyFlightBooking,
  type MyFlightBookings,
} from "../lib/types";
import { Pager } from "./pager";
import { ErrorState, SignInPrompt } from "./state-panels";

type ListState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: FlightErrorCode }
  | { kind: "loaded"; data: MyFlightBookings; zones: Record<string, string> };

// The count of each group in MyFlightBookingsDto.counts.
const COUNT_KEY = { UPCOMING: "upcoming", PAST: "past", CANCELLED: "cancelled" } as const;

type MyBookingsProps = {
  group: BookingGroup;
  page: number;
};

export function MyBookings({ group, page }: MyBookingsProps) {
  const t = useTranslations("Flights.myBookings");
  const [state, setState] = useState<ListState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    Promise.all([getMyBookings(group, page), getAllAirports()])
      .then(([data, airports]) => {
        if (!active) return;
        const zones = Object.fromEntries(airports.map((airport) => [airport.id, airport.timeZone]));
        setState({ kind: "loaded", data, zones });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isSignInError(error)
            ? { kind: "signedOut" }
            : { kind: "error", code: errorCodeOf(error) },
        );
      });
    return () => {
      active = false;
    };
  }, [group, page]);

  if (state.kind === "signedOut") return <SignInPrompt returnTo={flightRoutes.myBookings} />;

  const counts = state.kind === "loaded" ? state.data.counts : null;

  return (
    <div className="flex flex-col gap-6">
      <nav
        aria-label={t("groupsLabel")}
        className="flex w-fit rounded-full border border-border bg-background p-1"
      >
        {BOOKING_GROUPS.map((item) => {
          const current = item === group;
          return (
            <Link
              key={item}
              href={{
                pathname: flightRoutes.myBookings,
                query: item === "UPCOMING" ? {} : { group: item },
              }}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex h-8 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
                "focus-visible:ring-3 focus-visible:ring-ring/50",
                current
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`groups.${item}`)}
              {counts ? (
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    current ? "opacity-70" : "opacity-60",
                  )}
                >
                  {counts[COUNT_KEY[item]]}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {state.kind === "loading" ? (
        <ListSkeleton />
      ) : state.kind === "error" ? (
        <ErrorState code={state.code} />
      ) : state.data.bookings.items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TicketIcon />
            </EmptyMedia>
            <EmptyTitle>{t(`empty.${group}`)}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild shape="pill">
              <Link href={flightRoutes.search}>
                <SearchIcon data-icon="inline-start" />
                {t("searchFlights")}
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <ol className="flex flex-col gap-3">
            {state.data.bookings.items.map((booking) => (
              <li key={booking.id}>
                <BookingRow booking={booking} zones={state.zones} />
              </li>
            ))}
          </ol>
          <Pager
            meta={state.data.bookings.meta}
            label={t("pagesLabel")}
            hrefFor={(number) => ({
              pathname: flightRoutes.myBookings,
              query: { ...(group === "UPCOMING" ? {} : { group }), page: String(number) },
            })}
          />
        </>
      )}
    </div>
  );
}

/** One booking as a card that opens it. */
function BookingRow({
  booking,
  zones,
}: {
  booking: MyFlightBooking;
  zones: Record<string, string>;
}) {
  const t = useTranslations("Flights.myBookings");
  const tCabins = useTranslations("Flights.cabins");
  const locale = useLocale();
  const [first, ...rest] = booking.segments;
  const timeZone = zones[first.departureAirportId] ?? "UTC";
  const date = formatInTimeZone(first.departureAtUtc, timeZone, locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = formatInTimeZone(first.departureAtUtc, timeZone, locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const roundTrip = rest.length > 0;
  const status = isBookingStatus(booking.status) ? booking.status : null;
  const refund = booking.refund;

  return (
    <Link
      href={flightRoutes.booking(booking.id)}
      className="group flex flex-col gap-4 rounded-xl border border-border bg-card p-4 transition-colors outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none md:flex-row md:items-center md:justify-between md:p-5"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-mono text-xl font-semibold tracking-tight">
            <span dir="ltr">
              {first.departureAirportId} {roundTrip ? "⇄" : "→"} {first.arrivalAirportId}
            </span>
          </p>
          {status ? <BookingStatusBadge status={status} /> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {date}
          <span aria-hidden="true"> · </span>
          <span dir="ltr" className="font-mono text-foreground">
            {time}
          </span>
          <span aria-hidden="true"> · </span>
          <span dir="ltr" className="font-mono">
            {booking.segments.map((segment) => segment.flightNumber).join(" / ")}
          </span>
        </p>
        <p className="text-sm text-muted-foreground">
          {t(roundTrip ? "roundTrip" : "oneWay")}
          <span aria-hidden="true"> · </span>
          {t("passengers", { count: booking.passengerCount })}
          <span aria-hidden="true"> · </span>
          {/* Each leg can fly in its own cabin: "Economy / Business". */}
          {[...new Set(booking.segments.map((segment) => segment.cabin))]
            .map((cabin) => tCabins(cabin))
            .join(" / ")}
        </p>
      </div>

      <div className="flex items-end justify-between gap-6 border-t border-border pt-4 md:items-center md:border-t-0 md:pt-0">
        <div className="flex flex-col gap-1 md:items-end">
          {booking.bookingReference ? (
            <p className="text-xs text-muted-foreground">
              {t("reference")}{" "}
              <span dir="ltr" className="font-mono text-foreground">
                {booking.bookingReference}
              </span>
            </p>
          ) : null}
          <p className="font-mono text-lg font-semibold tabular-nums">
            <span dir="ltr">{formatPrice(booking.total, booking.currency, locale)}</span>
          </p>
          {refund ? (
            <p className="text-xs text-muted-foreground">
              {t.rich("refund", {
                amount: () => (
                  <span dir="ltr" className="font-mono text-foreground">
                    {formatPrice(refund.amount, booking.currency, locale)}
                  </span>
                ),
                percent: refund.percentage,
              })}
            </p>
          ) : null}
        </div>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
        />
      </div>
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
        >
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
        </div>
      ))}
    </div>
  );
}
