"use client";

// One hotel booking, as the backend stores it (HTL-18, HTL-21): the status, the hotel and the
// stay, each room as it was booked with its guests, the total the backend computed and the
// policy version accepted at booking time, and the way to cancel a confirmed stay or what
// happened to a cancelled one (cancel-booking.tsx). While the rooms are on hold the page shows
// the time left, the way to Taher's checkout, and asks the backend again every few seconds, so
// the confirmation appears as soon as the payment is verified. The browser never decides a status:
// even when the countdown reaches zero it only asks the backend again (GEN-11).

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeftIcon, ArrowRightIcon, CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { DataLabel, PageHeader } from "@/components/common/page-shell";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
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
import { errorCodeOf, isSignInError, type HotelErrorCode } from "../lib/errors";
import { formatPrice, formatStayDates } from "../lib/format";
import { getHotelBooking } from "../lib/queries";
import { checkoutHref, hotelRoutes, signInHref } from "../lib/routes";
import type { HotelBookingRoom, HotelBookingWithHotel } from "../lib/types";
import { BookingCard } from "./booking-parts";
import { CancelBooking, CancellationDetails } from "./cancel-booking";
import { detailsQuery } from "./details-query";
import { PolicySummary } from "./policy-summary";
import { ReviewSection } from "./review-section";
import { useTodayUtc } from "./today";

/** How often a booking waiting for payment is loaded again. */
const PAYMENT_POLL_MS = 5000;
/** The backend's HOLD_MINUTES (hotel-bookings.service.ts), for the countdown bar. */
const HOLD_SECONDS = 10 * 60;

type ViewState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "notFound" }
  | { kind: "error"; code: HotelErrorCode }
  | { kind: "loaded"; booking: HotelBookingWithHotel };

export function BookingView({ bookingId }: { bookingId: string }) {
  const t = useTranslations("Hotels");
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  // Bumped to load the booking again (polling, when the hold runs out).
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getHotelBooking(bookingId)
      .then((booking) => {
        if (active) setState({ kind: "loaded", booking });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) {
          setState({ kind: "signedOut" });
          return;
        }
        const code = errorCodeOf(error);
        // Someone else's booking is a 404 too (owner only), so both read "not found".
        if (code === "NOT_FOUND") {
          setState({ kind: "notFound" });
          return;
        }
        // A failed refresh keeps the booking on screen; the next poll tries again.
        setState((current) => (current.kind === "loaded" ? current : { kind: "error", code }));
      });
    return () => {
      active = false;
    };
  }, [bookingId, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const waitingForPayment = state.kind === "loaded" && state.booking.status === "PENDING_PAYMENT";

  // Poll while the booking waits for payment and the page is visible; a page in a background
  // tab asks nothing, and asks at once when it is shown again.
  useEffect(() => {
    if (!waitingForPayment) return;
    let timer: number | undefined;
    function start() {
      if (timer === undefined) timer = window.setInterval(reload, PAYMENT_POLL_MS);
    }
    function stop() {
      window.clearInterval(timer);
      timer = undefined;
    }
    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        reload();
        start();
      } else {
        stop();
      }
    }
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [waitingForPayment, reload]);

  if (state.kind === "loading") return <BookingViewSkeleton />;
  if (state.kind === "signedOut") {
    return (
      <SignInPrompt
        title={t("booking.signInTitle")}
        description={t("booking.signInDescription")}
        signInLabel={t("book.signIn")}
        href={signInHref(hotelRoutes.booking(bookingId))}
      />
    );
  }
  if (state.kind === "notFound") return <BookingNotFound />;
  if (state.kind === "error") {
    return (
      <ErrorState
        title={t("states.errorTitle")}
        description={t(`errors.${state.code}`)}
        action={
          <Button variant="outline" onClick={reload}>
            {t("common.tryAgain")}
          </Button>
        }
      />
    );
  }

  return <BookingDetails booking={state.booking} onReload={reload} />;
}

type BookingDetailsProps = {
  booking: HotelBookingWithHotel;
  /** Loads the booking again: the hold ran out, or it was just cancelled. */
  onReload: () => void;
};

function BookingDetails({ booking, onReload }: BookingDetailsProps) {
  const t = useTranslations("Hotels");
  const locale = useLocale();
  // A status the frontend does not know yet is shown without a badge rather than guessed.
  const status = isBookingStatus(booking.status) ? booking.status : null;
  const titleKey = status ?? "UNKNOWN";
  const dates = formatStayDates(booking.checkInDate, booking.checkOutDate, locale);
  const today = useTodayUtc();
  // A stay can be reviewed once it is over: COMPLETED, or CONFIRMED with check-out before
  // today in UTC (the worker has not flipped it yet), the backend's rule in reviews.service.ts.
  const reviewable =
    booking.status === "COMPLETED" ||
    (booking.status === "CONFIRMED" &&
      today !== null &&
      booking.checkOutDate.slice(0, 10) < today);
  const nights = booking.roomsSnapshot[0]?.nights ?? 0;

  // The hotel page for the same stay, to choose rooms again.
  const hotelHref = {
    pathname: hotelRoutes.details(booking.hotelId),
    query: detailsQuery({
      checkInDate: booking.checkInDate.slice(0, 10),
      checkOutDate: booking.checkOutDate.slice(0, 10),
      guestCount: Math.max(1, booking.adultCount + booking.childCount),
      roomCount: 1,
    }),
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
          <Link href={hotelRoutes.myBookings}>
            <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
            {t("booking.backToStays")}
          </Link>
        </Button>
        <PageHeader
          eyebrow={t("booking.eyebrow")}
          title={t(`booking.titles.${titleKey}`)}
          description={t(`booking.descriptions.${titleKey}`)}
          actions={
            status ? <BookingStatusBadge status={status} className="h-7 px-3 text-sm" /> : null
          }
        />
      </div>

      {booking.status === "PENDING_PAYMENT" && booking.holdExpiresAt ? (
        <HoldPanel
          bookingId={booking._id}
          holdExpiresAt={booking.holdExpiresAt}
          onExpire={onReload}
        />
      ) : null}
      {booking.status === "EXPIRED" ? (
        <section aria-label={t("booking.titles.EXPIRED")} className={PANEL}>
          <p className="text-sm text-muted-foreground">{t("booking.expiredNote")}</p>
          <Button asChild variant="outline" className="shrink-0">
            <Link href={hotelHref}>{t("booking.chooseAgain")}</Link>
          </Button>
        </section>
      ) : null}
      {booking.status === "CONFIRMED" && booking.bookingReference ? (
        <section aria-labelledby="hotel-booking-reference" className={PANEL}>
          <div className="flex items-start gap-3">
            <CircleCheckIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-success" />
            <div className="flex flex-col gap-1">
              <DataLabel id="hotel-booking-reference">{t("booking.reference")}</DataLabel>
              <p className="font-mono text-3xl font-semibold tracking-wide tabular-nums">
                <span dir="ltr">{booking.bookingReference}</span>
              </p>
              <p className="text-sm text-muted-foreground">{t("booking.referenceNote")}</p>
            </div>
          </div>
          {/* Cancelling (HTL-21): offered while check-in is at least one day away. */}
          <CancelBooking
            bookingId={booking._id}
            checkInDate={booking.checkInDate}
            policyVersion={booking.policySnapshot.policyVersion}
            onChanged={onReload}
          />
        </section>
      ) : null}
      {booking.status === "CANCELLED" && booking.cancellation ? (
        <BookingCard title={t("cancel.cancelledTitle")} titleId="hotel-booking-cancellation">
          <CancellationDetails cancellation={booking.cancellation} currency={booking.currency} />
        </BookingCard>
      ) : null}
      {reviewable ? <ReviewSection bookingId={booking._id} /> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <BookingCard title={t("booking.stayTitle")} titleId="hotel-booking-stay">
            <dl className="grid gap-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1 sm:col-span-2">
                <dt>
                  <DataLabel>{t("booking.hotel")}</DataLabel>
                </dt>
                <dd className="flex flex-col">
                  {booking.hotel ? (
                    <>
                      <bdi className="font-medium">{booking.hotel.name}</bdi>
                      <bdi className="text-sm text-muted-foreground">{booking.hotel.address}</bdi>
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {t("booking.hotelGone")}
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt>
                  <DataLabel>{t("booking.dates")}</DataLabel>
                </dt>
                <dd>
                  {dates.checkIn} – {dates.checkOut}
                  <span aria-hidden="true"> · </span>
                  {t("results.nights", { count: nights })}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt>
                  <DataLabel>{t("booking.guests")}</DataLabel>
                </dt>
                <dd>
                  {t("booking.adults", { count: booking.adultCount })}
                  {booking.childCount > 0 ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      {t("booking.children", { count: booking.childCount })}
                    </>
                  ) : null}
                </dd>
              </div>
            </dl>
          </BookingCard>

          <BookingCard title={t("booking.roomsTitle")} titleId="hotel-booking-rooms">
            <ul className="flex flex-col gap-4">
              {booking.roomsSnapshot.map((room) => (
                <li key={room.roomId}>
                  <BookedRoom room={room} currency={booking.currency} />
                </li>
              ))}
            </ul>
          </BookingCard>

          <BookingCard title={t("booking.policyTitle")} titleId="hotel-booking-policy">
            {/* Version 0 is the defaults: the hotel had set no policy when it was booked. */}
            <PolicySummary
              checkInTime={booking.policySnapshot.checkInTime}
              checkOutTime={booking.policySnapshot.checkOutTime}
              tiers={booking.policySnapshot.cancellationTiers}
              isDefault={booking.policySnapshot.policyVersion === 0}
            />
          </BookingCard>
        </div>

        <section
          aria-labelledby="hotel-booking-price"
          className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-24"
        >
          <h2 id="hotel-booking-price" className="text-lg font-semibold tracking-tight">
            {t("booking.priceTitle")}
          </h2>
          <ul className="flex flex-col gap-3 text-sm">
            {booking.roomsSnapshot.map((room) => (
              <li key={room.roomId} className="flex items-baseline justify-between gap-4">
                <span className="min-w-0">
                  <bdi>{room.roomNameSnapshot}</bdi>
                </span>
                <span className="shrink-0 font-mono tabular-nums">
                  <span dir="ltr">{formatPrice(room.lineTotal, booking.currency, locale)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
            <span className="font-medium">{t("booking.total")}</span>
            <span className="font-mono text-xl font-semibold tabular-nums">
              <span dir="ltr">{formatPrice(booking.totalPrice, booking.currency, locale)}</span>
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

const PANEL =
  "flex flex-col gap-6 rounded-xl border border-border bg-card p-5 md:flex-row md:items-center md:justify-between md:p-6";

/** One room as it was booked, with its guests and its price for the stay. */
function BookedRoom({ room, currency }: { room: HotelBookingRoom; currency: string }) {
  const t = useTranslations("Hotels");
  const locale = useLocale();
  let adults = 0;
  let children = 0;

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">
          <bdi>{room.roomNameSnapshot}</bdi>{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {t("details.roomNumber", { number: room.roomNumberSnapshot })}
          </span>
        </h3>
        <p className="text-sm text-muted-foreground">
          {t.rich("booking.lineTotal", {
            price: () => (
              <span dir="ltr" className="font-mono tabular-nums">
                {formatPrice(room.pricePerNightSnapshot, currency, locale)}
              </span>
            ),
            nights: room.nights,
            total: () => (
              <span dir="ltr" className="font-mono font-medium text-foreground tabular-nums">
                {formatPrice(room.lineTotal, currency, locale)}
              </span>
            ),
          })}
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        <bdi>{room.roomTypeSnapshot}</bdi>
        <span aria-hidden="true"> · </span>
        {t("details.beds", { count: room.bedsSnapshot })}
      </p>
      <ul className="flex flex-col gap-1 text-sm">
        {room.assignedGuests.map((guest, index) => {
          const number = guest.type === "CHILD" ? ++children : ++adults;
          const label = t(guest.type === "CHILD" ? "book.child" : "book.adult", { number });
          return (
            <li key={index} className="flex flex-wrap gap-x-2">
              <span className="text-muted-foreground">{label}:</span>
              {guest.fullName ? (
                <bdi>{guest.fullName}</bdi>
              ) : (
                <span className="text-muted-foreground">{t("booking.noName")}</span>
              )}
              {guest.type === "CHILD" && guest.age !== undefined ? (
                <span className="text-muted-foreground">
                  ({t("booking.age", { age: guest.age })})
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function subscribeEverySecond(onChange: () => void) {
  const timer = window.setInterval(onChange, 1000);
  return () => window.clearInterval(timer);
}

/** The current time in whole seconds, ticking every second; null in the server HTML. */
function useNowInSeconds(): number | null {
  return useSyncExternalStore(
    subscribeEverySecond,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
}

type HoldPanelProps = {
  bookingId: string;
  holdExpiresAt: string;
  onExpire: () => void;
};

/**
 * The running hold: the time left and the way to Taher's checkout. At zero the payment link
 * goes away and the booking is loaded again; the backend expires the hold on that request
 * (findOneFor runs expireDueHolds first), so EXPIRED comes from it, not from this timer.
 */
function HoldPanel({ bookingId, holdExpiresAt, onExpire }: HoldPanelProps) {
  const t = useTranslations("Hotels.booking");
  const now = useNowInSeconds();
  const expiresAt = Math.floor(Date.parse(holdExpiresAt) / 1000);
  const secondsLeft = now === null ? null : Math.max(0, expiresAt - now);
  const over = secondsLeft === 0;

  useEffect(() => {
    if (over) onExpire();
  }, [over, onExpire]);

  const minutes =
    secondsLeft === null ? "--" : String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = secondsLeft === null ? "--" : String(secondsLeft % 60).padStart(2, "0");
  const width = secondsLeft === null ? 100 : Math.min(100, (secondsLeft / HOLD_SECONDS) * 100);

  return (
    <section aria-labelledby="hotel-booking-hold" className={PANEL}>
      <div className="flex flex-col gap-3 md:w-96">
        <DataLabel id="hotel-booking-hold">{t("holdTitle")}</DataLabel>
        <p className="flex items-baseline gap-3">
          <span
            aria-hidden="true"
            className="font-mono text-4xl font-semibold text-warning tabular-nums"
          >
            <span dir="ltr">
              {minutes}:{seconds}
            </span>
          </span>
          <span className="text-sm text-muted-foreground">{t("holdLeft")}</span>
        </p>
        {/* The text changes once a minute, so screen readers hear it once a minute. */}
        <span className="sr-only" aria-live="polite">
          {secondsLeft === null
            ? null
            : over
              ? t("holdChecking")
              : t("holdLeftMinutes", { minutes: Math.ceil(secondsLeft / 60) })}
        </span>
        <div aria-hidden="true" className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-warning transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
            style={{ width: `${width}%` }}
          />
        </div>
      </div>
      <div className="flex flex-col gap-3 md:max-w-sm md:items-end md:text-end">
        {over ? (
          <p className="text-sm text-muted-foreground">{t("holdChecking")}</p>
        ) : (
          <>
            {/* Brand is for payment only (DESIGN.md): this is its one place in the hotel pages. */}
            <Button asChild variant="brand" size="lg" shape="pill">
              <Link href={checkoutHref(bookingId)}>
                {t("continueToPayment")}
                <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
              </Link>
            </Button>
            <p className="text-xs text-muted-foreground">{t("paymentNote")}</p>
          </>
        )}
      </div>
    </section>
  );
}

/** A wrong id, or someone else's booking: the backend answers 404 for both. */
function BookingNotFound() {
  const t = useTranslations("Hotels");

  return (
    <Empty className="border border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleAlertIcon />
        </EmptyMedia>
        <EmptyTitle>
          <h1>{t("booking.notFoundTitle")}</h1>
        </EmptyTitle>
        <EmptyDescription>{t("booking.notFoundDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href={hotelRoutes.search}>
            <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
            {t("details.backToSearch")}
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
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
