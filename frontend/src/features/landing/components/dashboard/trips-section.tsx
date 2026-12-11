"use client";

// "Your trips." (PR 14): a bento grid of the signed-in traveller's real data. The next flight
// (or a hotel hold still to pay), four counts the API returns, the latest itinerary and the
// three latest notifications. Each card reads its own part: one that failed shows its own
// error, the others carry on.

import { useId } from "react";
import { CalendarRangeIcon, MapPinIcon, PlaneIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { isBookingStatus } from "@/lib/booking-status";
import { useHoldSeconds } from "@/features/checkout/components/checkout-parts";
import { formatCalendarDate, localParts } from "@/features/flights/customer/lib/format";
import { flightRoutes } from "@/features/flights/customer/lib/routes";
import type { MyFlightBooking } from "@/features/flights/customer/lib/types";
import { formatStayDates } from "@/features/hotels/customer/lib/format";
import { checkoutHref, hotelRoutes } from "@/features/hotels/customer/lib/routes";
import type { HotelBookingWithHotel } from "@/features/hotels/customer/lib/types";
import { formatDate } from "@/features/itineraries/lib/format";
import { itineraryRoutes } from "@/features/itineraries/lib/routes";
import { NotificationBodyText } from "@/features/notifications/components/notification-body";
import { NOTIFICATIONS_PATH, resourceHref } from "@/features/notifications/lib/routes";
import {
  isNotificationType,
  type AppNotification,
  type NotificationType,
} from "@/features/notifications/lib/types";
import {
  itineraryEndDate,
  pickNextFlight,
  pickOpenHold,
  relativeTimeBucket,
  splitReferences,
  timelineDays,
} from "./dashboard-model";
import { CardLabel, CardLink, DashCard, PartError } from "./dashboard-parts";
import { useTravellerData, type NextFlightDetail, type Part } from "./traveller-data";

/** Days the itinerary card lists before "+n more days". */
const TIMELINE_DAYS = 4;
const NOTIFICATIONS_SHOWN = 3;

// Fixed heights per card, shared with the skeleton, so nothing jumps when the data arrives.
const HERO_CARD = "lg:col-span-8 min-h-80";
const STATS = "lg:col-span-4";
const ITINERARY_CARD = "lg:col-span-5 min-h-96";
const NOTIFICATIONS_CARD = "lg:col-span-7 min-h-96";

export function TripsSection({ now }: { now: number }) {
  const t = useTranslations("Landing.dashboard");
  const { data } = useTravellerData();

  const hold =
    data.staysUpcoming.status === "ready" ? pickOpenHold(data.staysUpcoming.data.items, now) : null;

  return (
    <TripsFrame title={t("title")}>
      {hold ? (
        <HoldCard booking={hold} className={HERO_CARD} />
      ) : (
        <NextFlightCard
          flights={data.flights}
          detail={data.nextFlight}
          now={now}
          className={HERO_CARD}
        />
      )}
      <StatCards className={STATS} />
      <ItineraryCard className={ITINERARY_CARD} />
      <NotificationsCard now={now} className={NOTIFICATIONS_CARD} />
    </TripsFrame>
  );
}

/** The section's heading and grid, shared with the skeleton. */
function TripsFrame({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-8">
      <h2
        id={headingId}
        className="text-4xl font-semibold tracking-tight md:text-5xl lg:text-[3.5rem] lg:leading-[1.05]"
      >
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">{children}</div>
    </section>
  );
}

export function TripsSkeleton() {
  const t = useTranslations("Landing.dashboard");
  return (
    <TripsFrame title={t("title")}>
      <Skeleton className={cn("rounded-2xl", HERO_CARD)} />
      <div className={cn("grid grid-cols-2 gap-4", STATS)}>
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-36 rounded-2xl" />
        ))}
      </div>
      <Skeleton className={cn("rounded-2xl", ITINERARY_CARD)} />
      <Skeleton className={cn("rounded-2xl", NOTIFICATIONS_CARD)} />
    </TripsFrame>
  );
}

// ---------------------------------------------------------------- next flight

type NextFlightCardProps = {
  flights: Part<{ bookings: { items: MyFlightBooking[] } }>;
  detail: Part<NextFlightDetail | null>;
  now: number;
  className: string;
};

function NextFlightCard({ flights, detail, now, className }: NextFlightCardProps) {
  const t = useTranslations("Landing.dashboard.nextFlight");
  const labelId = useId();

  if (flights.status === "loading") return <Skeleton className={cn("rounded-2xl", className)} />;

  const next = flights.status === "ready" ? pickNextFlight(flights.data.bookings.items, now) : null;

  return (
    <DashCard aria-labelledby={labelId} className={className}>
      <CardLabel id={labelId}>{t("label")}</CardLabel>
      {flights.status === "error" ? (
        <PartError />
      ) : next ? (
        <FlightDetails booking={next.booking} segmentIndex={next.segmentIndex} detail={detail} />
      ) : (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <PlaneIcon aria-hidden="true" className="size-6 rotate-45 text-muted-foreground rtl:-rotate-135" />
          <p className="text-xl font-semibold">{t("emptyTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("emptyDescription")}</p>
          <Button asChild variant="secondary" shape="pill" className="mt-2">
            <Link href={flightRoutes.search}>
              <SearchIcon data-icon="inline-start" />
              {t("search")}
            </Link>
          </Button>
        </div>
      )}
    </DashCard>
  );
}

function FlightDetails({
  booking,
  segmentIndex,
  detail,
}: {
  booking: MyFlightBooking;
  segmentIndex: number;
  detail: Part<NextFlightDetail | null>;
}) {
  const t = useTranslations("Landing.dashboard.nextFlight");
  const locale = useLocale();
  const segment = booking.segments[segmentIndex];
  if (!segment) return null;

  // The stored booking has the airport-local times; the list has only UTC.
  const stored =
    detail.status === "ready" && detail.data?.booking.id === booking.id ? detail.data : null;
  const local = stored?.booking.segments.find(
    (item) => item.departureAtUtc === segment.departureAtUtc,
  );
  const departure = local ? localParts(local.departureLocalTime) : null;
  const arrival = local ? localParts(local.arrivalLocalTime) : null;
  const date = departure
    ? formatCalendarDate(departure.date, locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        numberingSystem: "latn",
      }).format(new Date(segment.departureAtUtc));
  const timesLoading = detail.status === "loading";

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {stored?.airline ? (
            <span className="text-lg font-semibold">
              <bdi>{stored.airline}</bdi>
            </span>
          ) : null}
          <span dir="ltr" className="font-mono text-sm text-muted-foreground">
            {segment.flightNumber}
          </span>
        </p>
        {isBookingStatus(booking.status) ? <BookingStatusBadge status={booking.status} /> : null}
      </div>

      <div
        className="flex items-center gap-4"
        role="group"
        aria-label={t("route", { from: segment.departureAirportId, to: segment.arrivalAirportId })}
      >
        <Endpoint code={segment.departureAirportId} time={departure?.time} loading={timesLoading} />
        <div aria-hidden="true" className="flex flex-1 items-center gap-2 text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          <PlaneIcon className="size-4 shrink-0 rotate-45 rtl:-rotate-135" />
          <span className="h-px flex-1 bg-border" />
        </div>
        <Endpoint
          code={segment.arrivalAirportId}
          time={arrival?.time}
          loading={timesLoading}
          end
        />
      </div>

      <div className="mt-auto flex flex-wrap items-end justify-between gap-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarRangeIcon aria-hidden="true" className="size-4 shrink-0" />
          {date}
          {booking.bookingReference ? (
            <span dir="ltr" className="font-mono text-foreground">
              {booking.bookingReference}
            </span>
          ) : null}
        </p>
        <CardLink href={flightRoutes.booking(booking.id)}>{t("open")}</CardLink>
      </div>
    </div>
  );
}

function Endpoint({
  code,
  time,
  loading,
  end = false,
}: {
  code: string;
  time: string | undefined;
  loading: boolean;
  end?: boolean;
}) {
  return (
    <p className={cn("flex flex-col gap-1", end ? "items-end text-end" : "items-start")}>
      <span dir="ltr" className="font-mono text-4xl font-semibold tracking-tight md:text-5xl">
        {code}
      </span>
      {time ? (
        <span dir="ltr" className="font-mono text-lg text-muted-foreground">
          {time}
        </span>
      ) : loading ? (
        <Skeleton className="h-6 w-14" />
      ) : null}
    </p>
  );
}

// ---------------------------------------------------------------- hotel hold

function HoldCard({ booking, className }: { booking: HotelBookingWithHotel; className: string }) {
  const t = useTranslations("Landing.dashboard.hold");
  const locale = useLocale();
  const labelId = useId();
  const seconds = useHoldSeconds(booking.holdExpiresAt ?? null);
  const over = seconds === 0;
  const { checkIn, checkOut } = formatStayDates(booking.checkInDate, booking.checkOutDate, locale);
  const minutes = seconds === null ? "--" : String(Math.floor(seconds / 60)).padStart(2, "0");
  const rest = seconds === null ? "--" : String(seconds % 60).padStart(2, "0");

  return (
    <DashCard aria-labelledby={labelId} className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardLabel id={labelId}>{t("label")}</CardLabel>
        {isBookingStatus(booking.status) ? <BookingStatusBadge status={booking.status} /> : null}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-2xl font-semibold tracking-tight md:text-3xl">
          <bdi>{booking.hotel?.name ?? t("hotel")}</bdi>
        </p>
        <p className="text-sm text-muted-foreground">
          {t("dates", { checkIn, checkOut })}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <p className="flex items-baseline gap-3">
          <span
            aria-hidden="true"
            className="font-mono text-5xl font-semibold text-warning tabular-nums"
          >
            <span dir="ltr">
              {minutes}:{rest}
            </span>
          </span>
          <span className="text-sm text-muted-foreground">{over ? t("expired") : t("left")}</span>
        </p>
        {/* Screen readers hear the time once a minute, not every second. */}
        <span className="sr-only" aria-live="polite">
          {seconds === null || over ? null : t("leftMinutes", { minutes: Math.ceil(seconds / 60) })}
        </span>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-4">
        <CardLink href={hotelRoutes.booking(booking._id)}>{t("open")}</CardLink>
        {over ? null : (
          <Button asChild variant="brand" size="lg" shape="pill">
            <Link href={checkoutHref(booking._id)}>{t("pay")}</Link>
          </Button>
        )}
      </div>
    </DashCard>
  );
}

// ---------------------------------------------------------------- counts

function StatCards({ className }: { className: string }) {
  const t = useTranslations("Landing.dashboard.stats");
  const { data } = useTravellerData();
  const flights = mapPart(data.flights, (value) => value.counts.upcoming);
  const stays = mapPart(data.staysUpcoming, (value) => value.counts.upcoming);
  const itineraries = mapPart(data.itineraries, (value) => value.total);

  return (
    <div className={cn("grid grid-cols-2 gap-4", className)}>
      <Stat label={t("flights")} part={flights} />
      <Stat label={t("stays")} part={stays} />
      <Stat label={t("itineraries")} part={itineraries} />
      <Stat label={t("unread")} part={data.unread} />
    </div>
  );
}

function mapPart<T, U>(part: Part<T>, map: (value: T) => U): Part<U> {
  return part.status === "ready" ? { status: "ready", data: map(part.data) } : part;
}

function Stat({ label, part }: { label: string; part: Part<number> }) {
  const t = useTranslations("Landing.dashboard.stats");
  return (
    <div className="flex h-36 flex-col justify-between rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <p className="text-sm text-muted-foreground">{label}</p>
      {part.status === "loading" ? (
        <Skeleton className="h-10 w-14" />
      ) : part.status === "error" ? (
        <p className="text-sm text-muted-foreground">{t("unavailable")}</p>
      ) : (
        <p dir="ltr" className="self-start font-mono text-[2.5rem] leading-none font-semibold tabular-nums">
          {part.data}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- itinerary

function ItineraryCard({ className }: { className: string }) {
  const t = useTranslations("Landing.dashboard.itinerary");
  const locale = useLocale();
  const labelId = useId();
  const { data } = useTravellerData();
  const { itineraries, itinerary } = data;

  if (itineraries.status === "loading") {
    return <Skeleton className={cn("rounded-2xl", className)} />;
  }

  const latest = itineraries.status === "ready" ? itineraries.data.latest : null;
  const cityName = (id: string) => data.cityNames[id] ?? id;

  return (
    <DashCard aria-labelledby={labelId} className={className}>
      <CardLabel id={labelId}>{t("label")}</CardLabel>
      {itineraries.status === "error" ? (
        <PartError />
      ) : latest ? (
        <>
          <div className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight">
              <bdi>{latest.title}</bdi>
            </p>
            <p className="text-sm text-muted-foreground">
              {t("dates", {
                start: formatDate(latest.startDate, locale, { day: "numeric", month: "short" }),
                end: formatDate(itineraryEndDate(latest.startDate, latest.dayCount), locale, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }),
              })}
            </p>
          </div>
          {itinerary.status === "loading" ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-10" />
              ))}
            </div>
          ) : itinerary.status === "error" || !itinerary.data ? (
            <PartError />
          ) : (
            <Timeline
              days={itinerary.data.days}
              cityName={cityName}
              emptyText={t("noDays")}
            />
          )}
          <CardLink href={itineraryRoutes.planner(latest.id)} className="mt-auto">
            {t("open")}
          </CardLink>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <MapPinIcon aria-hidden="true" className="size-6 text-muted-foreground" />
          <p className="text-xl font-semibold">{t("emptyTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("emptyDescription")}</p>
          <Button asChild variant="secondary" shape="pill" className="mt-2">
            <Link href={itineraryRoutes.create}>{t("plan")}</Link>
          </Button>
        </div>
      )}
    </DashCard>
  );
}

function Timeline({
  days,
  cityName,
  emptyText,
}: {
  days: Parameters<typeof timelineDays>[0];
  cityName: (id: string) => string;
  emptyText: string;
}) {
  const t = useTranslations("Landing.dashboard.itinerary");
  const locale = useLocale();
  const { shown, more } = timelineDays(days, TIMELINE_DAYS);
  if (shown.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col">
        {shown.map((day, index) => (
          <li key={day.id} className="relative flex gap-4 pb-4 last:pb-0">
            {/* The line between the dots; none after the last day. */}
            {index < shown.length - 1 ? (
              <span aria-hidden="true" className="absolute start-[0.2rem] top-3 bottom-0 w-px bg-border" />
            ) : null}
            <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-foreground" />
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
              <p className="font-medium">
                <bdi>{cityName(day.city)}</bdi>
              </p>
              <p className="text-xs text-muted-foreground">
                {t("day", {
                  number: day.dayNumber,
                  date: formatDate(day.date, locale, { day: "numeric", month: "short" }),
                })}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {more > 0 ? <p className="ps-6 text-xs text-muted-foreground">{t("more", { count: more })}</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------- notifications

function NotificationsCard({ now, className }: { now: number; className: string }) {
  const t = useTranslations("Landing.dashboard.notifications");
  const labelId = useId();
  const { data } = useTravellerData();
  const { notifications } = data;

  if (notifications.status === "loading") {
    return <Skeleton className={cn("rounded-2xl", className)} />;
  }

  const items =
    notifications.status === "ready" ? notifications.data.items.slice(0, NOTIFICATIONS_SHOWN) : [];

  return (
    <DashCard aria-labelledby={labelId} className={className}>
      <CardLabel id={labelId}>{t("label")}</CardLabel>
      {notifications.status === "error" ? (
        <PartError />
      ) : items.length === 0 ? (
        <p className="flex flex-1 items-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <NotificationItem key={item.id} notification={item} now={now} />
          ))}
        </ul>
      )}
      <CardLink href={NOTIFICATIONS_PATH} className="mt-auto">
        {t("seeAll")}
      </CardLink>
    </DashCard>
  );
}

function NotificationItem({ notification, now }: { notification: AppNotification; now: number }) {
  const t = useTranslations("Notifications");
  const tCard = useTranslations("Landing.dashboard.notifications");
  const locale = useLocale();
  const known = isNotificationType(notification.type);
  const title = known ? t(`types.${notification.type as NotificationType}`) : t("types.other");
  const href = resourceHref(notification.resourceType, notification.resourceId);
  const { value, unit } = relativeTimeBucket(notification.createdAt, now);
  // Latin digits, as everywhere else on the site ("-u-nu-latn": RelativeTimeFormat takes no
  // numberingSystem option in the TypeScript lib).
  const when = new Intl.RelativeTimeFormat(`${locale}-u-nu-latn`, { numeric: "auto" }).format(
    value,
    unit,
  );

  const heading = (
    <span className="flex items-center gap-2 font-medium">
      {!notification.read ? (
        <>
          {/* Not red: red marks only one or two things per screen (DESIGN.md). */}
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-foreground" />
          <span className="sr-only">{tCard("unread")}</span>
        </>
      ) : null}
      {title}
    </span>
  );

  return (
    <li className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        {href ? (
          <Link
            href={href}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {heading}
          </Link>
        ) : (
          heading
        )}
        <time dateTime={notification.createdAt} className="shrink-0 text-xs text-muted-foreground">
          {when}
        </time>
      </div>
      <p dir="auto" className="line-clamp-2 text-sm text-muted-foreground">
        {/* Translated from the backend's fixed formats; otherwise its own sentence, with the
            booking references in mono. */}
        <NotificationBodyText
          type={notification.type}
          message={notification.message}
          fallback={(message) =>
            splitReferences(message).map((part, index) =>
              part.reference ? (
                <span key={index} dir="ltr" className="font-mono text-foreground">
                  {part.text}
                </span>
              ) : (
                <span key={index}>{part.text}</span>
              ),
            )
          }
        />
      </p>
    </li>
  );
}
