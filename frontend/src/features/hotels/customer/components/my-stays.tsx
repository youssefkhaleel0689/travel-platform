"use client";

// My stays (HTL-20): the traveller's hotel bookings in three tabs, Upcoming, Past and
// Cancelled, with the backend's count on each, one page of 10 at a time (GEN-05). The tab and
// page live in the URL (stays-query.ts), so Back and reload work. Each card opens the booking.
// Which booking is in which tab, and its status, come from the backend (GEN-11).

import { useEffect, useState } from "react";
import { BedDoubleIcon, ChevronRightIcon, SearchIcon, StarIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Pager } from "@/components/common/pager";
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
import { cn } from "@/lib/utils";
import { errorCodeOf, isSignInError, type HotelErrorCode } from "../lib/errors";
import { formatPrice, formatStayDates } from "../lib/format";
import { getMyHotelBookings } from "../lib/queries";
import { hotelRoutes, signInHref } from "../lib/routes";
import { BOOKING_GROUPS, type HotelBookingList, type HotelBookingWithHotel } from "../lib/types";
import { getCurrentUser } from "./account";
import { REVIEW_SECTION_ID } from "./review-section";
import { staysQuery, type StaysQuery } from "./stays-query";

type Access = "checking" | "ready" | "signedOut" | HotelErrorCode;

/** An answer, tagged with the request it answers (tab, page, retry). */
type ListResult = { request: string } & (
  | { kind: "error"; code: HotelErrorCode }
  /** `now` is when the list arrived: holds show their time left as of then, not ticking. */
  | { kind: "loaded"; data: HotelBookingList; now: number }
);

// The count of each tab in HotelBookingListResponseDto.counts.
const COUNT_KEY = { UPCOMING: "upcoming", PAST: "past", CANCELLED: "cancelled" } as const;

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
};

export function MyStays({ group, page }: StaysQuery) {
  const t = useTranslations("Hotels");
  const [access, setAccess] = useState<Access>("checking");
  const [result, setResult] = useState<ListResult | null>(null);
  // Bumped by "Try again".
  const [version, setVersion] = useState(0);
  // Until the answer for this tab and page arrives, the list is loading.
  const request = `${group}|${page}|${version}`;
  const state = result?.request === request ? result : { kind: "loading" as const };

  // The list is for signed-in travellers only, like the booking page.
  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => {
        if (active) setAccess(user.role === "USER" ? "ready" : "FORBIDDEN");
      })
      .catch((error: unknown) => {
        if (active) setAccess(isSignInError(error) ? "signedOut" : errorCodeOf(error));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (access !== "ready") return;
    let active = true;
    getMyHotelBookings(group, page)
      .then((data) => {
        if (active) setResult({ request, kind: "loaded", data, now: Date.now() });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) setAccess("signedOut");
        else setResult({ request, kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [access, group, page, request]);

  if (access === "checking") return <ListSkeleton />;
  if (access === "signedOut") {
    return (
      <SignInPrompt
        title={t("stays.signInTitle")}
        description={t("stays.signInDescription")}
        signInLabel={t("book.signIn")}
        href={signInHref(
          `${hotelRoutes.myBookings}${toSearch(staysQuery({ group, page }))}`,
        )}
      />
    );
  }
  if (access !== "ready") {
    return <ErrorState title={t("states.errorTitle")} description={t(`errors.${access}`)} />;
  }

  const counts = state.kind === "loaded" ? state.data.counts : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <nav aria-label={t("stays.groupsLabel")} className="max-w-full overflow-x-auto">
          <ul className="flex w-fit rounded-full border border-border bg-background p-1">
            {BOOKING_GROUPS.map((item) => {
              const current = item === group;
              return (
                <li key={item}>
                  <Link
                    href={{
                      pathname: hotelRoutes.myBookings,
                      query: staysQuery({ group: item, page: 1 }),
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
                    {t(`stays.groups.${item}`)}
                    {counts ? (
                      <span
                        className={cn(
                          "font-mono text-xs tabular-nums",
                          current ? "opacity-70" : "opacity-60",
                        )}
                      >
                        <span className="sr-only">: </span>
                        {counts[COUNT_KEY[item]]}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <p className="text-sm text-muted-foreground">{t(`stays.hints.${group}`)}</p>
      </div>

      {state.kind === "loading" ? <ListSkeleton /> : null}
      {state.kind === "error" ? (
        <ErrorState
          title={t("states.errorTitle")}
          description={t(`errors.${state.code}`)}
          action={
            <Button variant="outline" onClick={() => setVersion((current) => current + 1)}>
              {t("common.tryAgain")}
            </Button>
          }
        />
      ) : null}
      {state.kind === "loaded" && state.data.items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BedDoubleIcon />
            </EmptyMedia>
            <EmptyTitle>{t(`stays.empty.${group}`)}</EmptyTitle>
            <EmptyDescription>{t("stays.emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild shape="pill">
              <Link href={hotelRoutes.search}>
                <SearchIcon data-icon="inline-start" />
                {t("stays.searchHotels")}
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : null}
      {state.kind === "loaded" && state.data.items.length > 0 ? (
        <>
          <ol className="flex flex-col gap-3">
            {state.data.items.map((booking) => (
              <li key={booking._id} className="flex flex-col gap-2">
                <StayCard booking={booking} now={state.now} />
                {/* Its own link, outside the card's link: the booking page has the review. */}
                {booking.status === "COMPLETED" ? (
                  <Link
                    href={{
                      pathname: hotelRoutes.booking(booking._id),
                      hash: REVIEW_SECTION_ID,
                    }}
                    className="flex w-fit items-center gap-1.5 self-end rounded-md px-1 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <StarIcon aria-hidden="true" className="size-4" />
                    {t("stays.reviewStay")}
                    <span className="sr-only">
                      : <bdi>{booking.hotel?.name ?? t("stays.hotelGone")}</bdi>
                    </span>
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
          <Pager
            meta={state.data.meta}
            label={t("stays.pagesLabel")}
            previousLabel={t("common.previous")}
            nextLabel={t("common.next")}
            pageLabel={t("common.pageOf", {
              page: state.data.meta.page,
              total: state.data.meta.totalPages,
            })}
            hrefFor={(number) => ({
              pathname: hotelRoutes.myBookings,
              query: staysQuery({ group, page: number }),
            })}
          />
        </>
      ) : null}
    </div>
  );
}

/** "?a=1" from a query object, or "" when it is empty. */
function toSearch(query: Record<string, string>): string {
  const search = new URLSearchParams(query).toString();
  return search ? `?${search}` : "";
}

/** One booking as a card that opens it. */
function StayCard({ booking, now }: { booking: HotelBookingWithHotel; now: number }) {
  const t = useTranslations("Hotels");
  const locale = useLocale();
  const status = isBookingStatus(booking.status) ? booking.status : null;
  const dates = formatStayDates(booking.checkInDate, booking.checkOutDate, locale, DATE_FORMAT);
  const nights = booking.roomsSnapshot[0]?.nights ?? 0;
  // Minutes left on a hold when the list was loaded, rounded up; the booking page has the timer.
  const minutesLeft =
    booking.status === "PENDING_PAYMENT" && booking.holdExpiresAt
      ? Math.ceil((Date.parse(booking.holdExpiresAt) - now) / 60000)
      : null;

  return (
    <Link
      href={hotelRoutes.booking(booking._id)}
      className="group flex flex-col gap-4 rounded-xl border border-border bg-card p-4 transition-colors outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none md:flex-row md:items-center md:justify-between md:p-5"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-lg font-semibold tracking-tight">
            {booking.hotel ? (
              <bdi>{booking.hotel.name}</bdi>
            ) : (
              <span className="text-muted-foreground">{t("stays.hotelGone")}</span>
            )}
          </p>
          {status ? <BookingStatusBadge status={status} /> : null}
        </div>
        {booking.hotel ? (
          <p className="text-sm text-muted-foreground">
            <bdi>{booking.hotel.address}</bdi>
          </p>
        ) : null}
        <p className="text-sm">
          {dates.checkIn} – {dates.checkOut}
          <span aria-hidden="true"> · </span>
          {t("results.nights", { count: nights })}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("results.rooms", { count: booking.roomsSnapshot.length })}
          <span aria-hidden="true"> · </span>
          {t("booking.adults", { count: booking.adultCount })}
          {booking.childCount > 0 ? (
            <>
              <span aria-hidden="true"> · </span>
              {t("booking.children", { count: booking.childCount })}
            </>
          ) : null}
        </p>
      </div>

      <div className="flex items-end justify-between gap-6 border-t border-border pt-4 md:items-center md:border-t-0 md:pt-0">
        <div className="flex flex-col gap-1 md:items-end">
          {booking.bookingReference ? (
            <p className="text-xs text-muted-foreground">
              {t("booking.reference")}{" "}
              <span dir="ltr" className="font-mono text-foreground">
                {booking.bookingReference}
              </span>
            </p>
          ) : null}
          <p className="font-mono text-lg font-semibold tabular-nums">
            <span dir="ltr">{formatPrice(booking.totalPrice, booking.currency, locale)}</span>
          </p>
          {minutesLeft !== null ? (
            <p className="text-xs font-medium text-warning">
              {minutesLeft > 0
                ? t("stays.expiresIn", { minutes: minutesLeft })
                : t("stays.holdEnding")}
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
        <div key={index} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
        </div>
      ))}
    </div>
  );
}
