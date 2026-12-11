"use client";

// One flight booking, as the backend stores it (FLT-22, FLT-23, FLT-25, FLT-26). The top
// panel depends on the state: a running hold with the way to payment, the confirmation with
// the e-ticket, or what happened to a cancelled or expired booking. While a booking waits for
// payment the page asks the backend again every few seconds, so it shows the confirmation as
// soon as the payment is verified (the browser never confirms anything itself, GEN-11).

import { useCallback, useEffect, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, CircleCheckIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { isBookingStatus, type BookingStatus } from "@/lib/booking-status";
import { errorCodeOf, isSignInError, type FlightErrorCode } from "../lib/errors";
import { formatPrice, localParts } from "../lib/format";
import { getBooking } from "../lib/queries";
import { checkoutHref, flightRoutes } from "../lib/routes";
import type { CancelledFlightBooking, FlightBooking } from "../lib/types";
import { CancelBooking, HoldCountdown, TicketButton, useNowInSeconds } from "./booking-actions";
import {
  BookingCard,
  PassengerList,
  PriceBreakdown,
  SegmentList,
  TermsSummary,
} from "./booking-parts";
import { DataLabel, PageHeader } from "./page-shell";
// FLT-27, FLT-28 (Ahmed): seats and flight changes of a confirmed booking.
import { BookingChanges } from "../../booking-changes/components/booking-changes";
import { ErrorState, SignInPrompt } from "./state-panels";

/** How often a booking waiting for payment is loaded again. */
const PAYMENT_POLL_MS = 5000;

type ViewState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: FlightErrorCode }
  | { kind: "loaded"; booking: FlightBooking };

export function BookingView({ bookingId }: { bookingId: string }) {
  const t = useTranslations("Flights.bookingPage");
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  // Bumped to load the booking again (polling, after the hold ends, after cancelling).
  const [version, setVersion] = useState(0);
  // The cancellation answer, shown until the traveller leaves the page (FLT-26, PAY-03).
  const [cancellation, setCancellation] = useState<CancelledFlightBooking | null>(null);

  useEffect(() => {
    let active = true;
    getBooking(bookingId)
      .then((booking) => {
        if (active) setState({ kind: "loaded", booking });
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
  }, [bookingId, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const waitingForPayment = state.kind === "loaded" && state.booking.status === "PENDING_PAYMENT";

  useEffect(() => {
    if (!waitingForPayment) return;
    const timer = window.setInterval(reload, PAYMENT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [waitingForPayment, reload]);

  if (state.kind === "loading") return <BookingViewSkeleton />;
  if (state.kind === "signedOut")
    return <SignInPrompt returnTo={flightRoutes.booking(bookingId)} />;
  if (state.kind === "error") {
    return (
      <ErrorState
        code={state.code}
        action={
          <Button asChild variant="outline">
            <Link href={flightRoutes.myBookings}>{t("backToBookings")}</Link>
          </Button>
        }
      />
    );
  }

  const { booking } = state;
  // A status the frontend does not know yet is shown without a badge rather than guessed.
  const status: BookingStatus | null = isBookingStatus(booking.status) ? booking.status : null;
  const titleKey = status ?? "UNKNOWN";

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="w-fit px-0 text-muted-foreground hover:bg-transparent"
        >
          <Link href={flightRoutes.myBookings}>
            <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
            {t("backToBookings")}
          </Link>
        </Button>
        <PageHeader
          eyebrow={
            booking.bookingReference ? (
              <>
                {t("reference")}{" "}
                <span dir="ltr" className="font-mono text-foreground">
                  {booking.bookingReference}
                </span>
              </>
            ) : (
              t("eyebrow")
            )
          }
          title={t(`titles.${titleKey}`)}
          description={t(`descriptions.${titleKey}`)}
          actions={
            status ? <BookingStatusBadge status={status} className="h-7 px-3 text-sm" /> : null
          }
        />
      </div>

      <StatusPanel
        booking={booking}
        cancellation={cancellation}
        onExpire={reload}
        onCancelled={(result) => {
          setCancellation(result);
          reload();
        }}
      />

      {booking.status === "CONFIRMED" ? (
        <BookingChanges booking={booking} onChanged={reload} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex flex-col gap-6">
          <BookingCard title={t("flightsTitle")}>
            <SegmentList segments={booking.segments} />
          </BookingCard>
          <BookingCard title={t("passengersTitle")}>
            <PassengerList passengers={booking.passengers} currency={booking.price.currency} />
          </BookingCard>
          <BookingCard title={t("termsTitle")}>
            <TermsSummary policy={booking.policy} />
          </BookingCard>
        </div>
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold tracking-tight">{t("priceTitle")}</h2>
          <PriceBreakdown price={booking.price} />
        </div>
      </div>
    </div>
  );
}

type StatusPanelProps = {
  booking: FlightBooking;
  cancellation: CancelledFlightBooking | null;
  onExpire: () => void;
  onCancelled: (result: CancelledFlightBooking) => void;
};

/** The part of the page that changes with the booking's state. */
function StatusPanel({ booking, cancellation, onExpire, onCancelled }: StatusPanelProps) {
  const t = useTranslations("Flights.bookingPage");
  const locale = useLocale();
  const panel =
    "flex flex-col gap-6 rounded-xl border border-border bg-card p-5 md:flex-row md:items-center md:justify-between md:p-6";
  const searchAgain = (
    <Button asChild variant="outline">
      <Link
        href={{
          pathname: flightRoutes.search,
          query: {
            departureAirportId: booking.segments[0].departureAirportId,
            arrivalAirportId: booking.segments[0].arrivalAirportId,
            departureDate: localParts(booking.segments[0].departureLocalTime).date,
          },
        }}
      >
        <SearchIcon data-icon="inline-start" />
        {t("searchAgain")}
      </Link>
    </Button>
  );

  switch (booking.status) {
    case "PENDING_PAYMENT":
      return (
        <HoldPanel
          booking={booking}
          onExpire={onExpire}
          className={panel}
          searchAgain={searchAgain}
        />
      );
    case "CONFIRMED":
    case "COMPLETED":
      return (
        <section aria-label={t("ticketTitle")} className={panel}>
          <div className="flex items-start gap-3">
            <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
            <div className="flex flex-col gap-1">
              <p className="font-medium">{t("ticketTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("ticketNote")}</p>
            </div>
          </div>
          {/* On phones the buttons stack, the e-ticket first. */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            {booking.status === "CONFIRMED" ? (
              <CancelBooking bookingId={booking.id} onCancelled={onCancelled} />
            ) : null}
            <TicketButton bookingId={booking.id} bookingReference={booking.bookingReference} />
          </div>
        </section>
      );
    case "CANCELLED":
      return (
        <section aria-label={t("titles.CANCELLED")} className={panel}>
          <p className="text-sm text-muted-foreground">
            {cancellation
              ? Number(cancellation.refundAmount) > 0
                ? t.rich("refunded", {
                    amount: () => (
                      <span dir="ltr" className="font-mono text-foreground">
                        {formatPrice(cancellation.refundAmount, cancellation.currency, locale)}
                      </span>
                    ),
                    percent: cancellation.refundPercentage,
                  })
                : t("notRefunded")
              : t("refundInList")}
          </p>
          {searchAgain}
        </section>
      );
    case "EXPIRED":
      return (
        <section aria-label={t("titles.EXPIRED")} className={panel}>
          <p className="text-sm text-muted-foreground">{t("expiredNote")}</p>
          {searchAgain}
        </section>
      );
    default:
      return null;
  }
}

type HoldPanelProps = {
  booking: FlightBooking;
  onExpire: () => void;
  className: string;
  searchAgain: React.ReactNode;
};

/**
 * The running hold (FLT-22): the countdown and the way to Taher's checkout. Once the 10
 * minutes are over the seats are no longer the traveller's, so the payment link goes away
 * at once, even if the backend has not marked the booking EXPIRED yet.
 */
function HoldPanel({ booking, onExpire, className, searchAgain }: HoldPanelProps) {
  const t = useTranslations("Flights.bookingPage");
  const now = useNowInSeconds();
  const expiresAt = Math.floor(Date.parse(booking.holdExpiresAt) / 1000);
  const secondsLeft = now === null ? null : Math.max(0, expiresAt - now);
  const over = secondsLeft === 0;

  // Load the booking again when the hold ends, to show the backend's new state.
  useEffect(() => {
    if (over) onExpire();
  }, [over, onExpire]);

  if (over) {
    return (
      <section aria-label={t("holdTitle")} className={className}>
        <p className="text-sm text-muted-foreground">{t("holdEnded")}</p>
        {searchAgain}
      </section>
    );
  }

  return (
    <section aria-label={t("holdTitle")} className={className}>
      <div className="flex flex-col gap-3 md:w-96">
        <DataLabel>{t("holdTitle")}</DataLabel>
        <HoldCountdown secondsLeft={secondsLeft} />
      </div>
      <div className="flex flex-col gap-3 md:max-w-sm md:items-end md:text-end">
        <Button asChild size="lg" shape="pill">
          <Link href={checkoutHref(booking.id)}>
            {t("continueToPayment")}
            <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
          </Link>
        </Button>
        <p className="text-xs text-muted-foreground">{t("paymentNote")}</p>
      </div>
    </section>
  );
}

function BookingViewSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-hidden="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-32 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}
