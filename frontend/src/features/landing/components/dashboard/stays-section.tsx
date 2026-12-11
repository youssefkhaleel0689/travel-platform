"use client";

// "Stay somewhere good." (PR 14): a shelf of tall cards, one per hotel from my upcoming and
// recent stays (scroll-snap, previous and next buttons that stop at the ends), then an inset
// grouped list of my hotel bookings (at most 5) with a link to My stays. Real data only: the
// photo and city come from GET /api/hotels/{id}; without them the card shows a placeholder.

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BedDoubleIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { isBookingStatus } from "@/lib/booking-status";
import { formatStayDates } from "@/features/hotels/customer/lib/format";
import { hotelPhotoSrc } from "@/features/hotels/customer/lib/queries";
import { hotelRoutes } from "@/features/hotels/customer/lib/routes";
import type { Hotel, HotelBookingWithHotel } from "@/features/hotels/customer/lib/types";
import { roomCount, shelfItems, stayRows, type ShelfItem } from "./dashboard-model";
import { CardLink, PartError } from "./dashboard-parts";
import { LIST_LIMIT, SHELF_LIMIT, useTravellerData } from "./traveller-data";

const SHELF_CARD = "h-[26rem] w-64 shrink-0 md:w-72";
const LIST_ROW = "h-20";

export function StaysSection() {
  const t = useTranslations("Landing.dashboard.stays");
  const { data } = useTravellerData();
  const { staysUpcoming, staysPast } = data;

  if (staysUpcoming.status === "loading" || staysPast.status === "loading") {
    return <StaysSkeleton />;
  }

  const upcoming = staysUpcoming.status === "ready" ? staysUpcoming.data.items : [];
  const past = staysPast.status === "ready" ? staysPast.data.items : [];
  const bothFailed = staysUpcoming.status === "error" && staysPast.status === "error";
  const oneFailed = staysUpcoming.status === "error" || staysPast.status === "error";
  const shelf = shelfItems(upcoming, past, SHELF_LIMIT);
  const rows = stayRows(upcoming, past, LIST_LIMIT);

  return (
    <StaysFrame title={t("title")}>
      {bothFailed ? (
        <div className="rounded-2xl border border-border bg-card p-6">
          <PartError />
        </div>
      ) : rows.length === 0 && !oneFailed ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-6 text-card-foreground">
          <BedDoubleIcon aria-hidden="true" className="size-6 text-muted-foreground" />
          <p className="text-xl font-semibold">{t("emptyTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("emptyDescription")}</p>
          <Button asChild variant="secondary" shape="pill" className="mt-2">
            <Link href={hotelRoutes.search}>
              <SearchIcon data-icon="inline-start" />
              {t("find")}
            </Link>
          </Button>
        </div>
      ) : (
        <>
          {oneFailed ? <PartError /> : null}
          {shelf.length > 0 ? (
            <Shelf items={shelf} hotels={data.hotels} cityNames={data.cityNames} />
          ) : null}
          {rows.length > 0 ? <StayList rows={rows} hotels={data.hotels} /> : null}
        </>
      )}
    </StaysFrame>
  );
}

function StaysFrame({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-8">
      <h2
        id={headingId}
        className="text-4xl font-semibold tracking-tight md:text-5xl lg:text-[3.5rem] lg:leading-[1.05]"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export function StaysSkeleton() {
  const t = useTranslations("Landing.dashboard.stays");
  return (
    <StaysFrame title={t("title")}>
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className={cn("rounded-2xl", SHELF_CARD)} />
        ))}
      </div>
      <div className="flex flex-col gap-px overflow-hidden rounded-2xl border border-border">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className={cn("rounded-none", LIST_ROW)} />
        ))}
      </div>
    </StaysFrame>
  );
}

// ---------------------------------------------------------------- shelf

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function Shelf({
  items,
  hotels,
  cityNames,
}: {
  items: ShelfItem[];
  hotels: Record<string, Hotel>;
  cityNames: Record<string, string>;
}) {
  const t = useTranslations("Landing.dashboard.stays");
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });

  // scrollLeft runs negative in RTL: the distance from the start is its absolute value.
  const measure = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const max = scroller.scrollWidth - scroller.clientWidth;
    const position = Math.abs(scroller.scrollLeft);
    setEdges({ atStart: position <= 1, atEnd: position >= max - 1 });
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    // The observer also fires once right away, which takes the first measurement.
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    scroller.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", measure);
    };
  }, [measure]);

  const step = (direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const rtl = getComputedStyle(scroller).direction === "rtl";
    scroller.scrollBy({
      left: direction * (rtl ? -1 : 1) * scroller.clientWidth * 0.85,
      behavior: window.matchMedia(REDUCED_MOTION).matches ? "auto" : "smooth",
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <ul
        ref={scrollerRef}
        // A focusable region, so the keyboard can scroll it with the arrow keys too.
        tabIndex={0}
        aria-label={t("shelfLabel")}
        className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-2 outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <li key={item.hotelId} className={cn("snap-start", SHELF_CARD)}>
            <ShelfCard
              booking={item.booking}
              hotel={hotels[item.hotelId]}
              cityNames={cityNames}
            />
          </li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          shape="pill"
          aria-label={t("previous")}
          disabled={edges.atStart}
          onClick={() => step(-1)}
        >
          <ChevronLeftIcon className="rtl:rotate-180" />
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          shape="pill"
          aria-label={t("next")}
          disabled={edges.atEnd}
          onClick={() => step(1)}
        >
          <ChevronRightIcon className="rtl:rotate-180" />
        </Button>
      </div>
    </div>
  );
}

function ShelfCard({
  booking,
  hotel,
  cityNames,
}: {
  booking: HotelBookingWithHotel;
  hotel: Hotel | undefined;
  cityNames: Record<string, string>;
}) {
  const t = useTranslations("Landing.dashboard.stays");
  const locale = useLocale();
  const name = hotel?.name ?? booking.hotel?.name ?? t("unknownHotel");
  const city = hotel ? (cityNames[hotel.cityId] ?? null) : null;
  const { checkIn, checkOut } = formatStayDates(booking.checkInDate, booking.checkOutDate, locale);

  return (
    <Link
      href={hotelRoutes.booking(booking._id)}
      className="group flex size-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <HotelPhoto hotel={hotel} className="h-60 w-full" iconClassName="size-10" />
      <div className="flex flex-1 flex-col gap-1 p-5">
        {city ? (
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <bdi>{city}</bdi>
          </p>
        ) : null}
        <p className="line-clamp-2 text-lg font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4">
          <bdi>{name}</bdi>
        </p>
        <p className="text-sm text-muted-foreground">{t("dates", { checkIn, checkOut })}</p>
        {isBookingStatus(booking.status) ? (
          <BookingStatusBadge status={booking.status} className="mt-auto" />
        ) : null}
      </div>
    </Link>
  );
}

/** The hotel's first photo, or a bed icon on muted while it is unknown or there is none. */
function HotelPhoto({
  hotel,
  className,
  iconClassName,
}: {
  hotel: Hotel | undefined;
  className: string;
  iconClassName: string;
}) {
  const photo = hotel?.photos[0];
  return (
    <div className={cn("relative shrink-0 overflow-hidden bg-muted", className)}>
      {photo ? (
        // The photo is served by the backend (API_URL), which next/image is not configured
        // for; the hotel's name is next to it, so it is decorative (alt="").
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={hotelPhotoSrc(photo.url)}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        <div aria-hidden="true" className="flex size-full items-center justify-center">
          <BedDoubleIcon className={cn("text-muted-foreground", iconClassName)} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- list

function StayList({
  rows,
  hotels,
}: {
  rows: HotelBookingWithHotel[];
  hotels: Record<string, Hotel>;
}) {
  const t = useTranslations("Landing.dashboard.stays");
  return (
    <div className="flex flex-col gap-3">
      <ul
        aria-label={t("listLabel")}
        className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card text-card-foreground"
      >
        {rows.map((booking) => (
          <StayRow key={booking._id} booking={booking} hotel={hotels[booking.hotelId]} />
        ))}
      </ul>
      <CardLink href={hotelRoutes.myBookings} className="self-end">
        {t("seeAll")}
      </CardLink>
    </div>
  );
}

function StayRow({ booking, hotel }: { booking: HotelBookingWithHotel; hotel: Hotel | undefined }) {
  const t = useTranslations("Landing.dashboard.stays");
  const locale = useLocale();
  const name = hotel?.name ?? booking.hotel?.name ?? t("unknownHotel");
  const { checkIn, checkOut } = formatStayDates(booking.checkInDate, booking.checkOutDate, locale);

  return (
    <li>
      <Link
        href={hotelRoutes.booking(booking._id)}
        className={cn(
          "flex items-center gap-4 px-4 outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          LIST_ROW,
        )}
      >
        <HotelPhoto hotel={hotel} className="size-12 rounded-lg" iconClassName="size-5" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate font-medium">
            <bdi>{name}</bdi>
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {t("dates", { checkIn, checkOut })}
            {" · "}
            {t("rooms", { count: roomCount(booking) })}
          </p>
        </div>
        {isBookingStatus(booking.status) ? (
          <BookingStatusBadge status={booking.status} className="shrink-0" />
        ) : null}
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </Link>
    </li>
  );
}
