// Hotel details (HTL-02, HTL-15, HTL-24): name, star class, address, rating, photos,
// description and amenities, then the policies, the rooms free for the stay in the URL and the
// guest reviews. Everything here is public, so it loads on the server without a cookie. The
// policy, rooms and reviews requests start together with the hotel's and each one renders
// behind its own Suspense, so one that fails or is slow never holds up the others.

import { Suspense } from "react";
import { ArrowLeftIcon, CheckIcon, CircleAlertIcon, StarIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { PageHeader } from "@/components/common/page-shell";
import { ErrorState } from "@/components/common/state-panels";
import { Badge } from "@/components/ui/badge";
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
import { FavouriteToggle } from "@/features/favourites/components/favourite-toggle";
import { FavouritesProvider } from "@/features/favourites/components/favourites-provider";
import { Link } from "@/i18n/navigation";
import { settle } from "@/lib/api";
import { errorCodeOf, type HotelErrorCode } from "../lib/errors";
import { hasRating } from "../lib/format";
import {
  getAllCities,
  getAvailableRooms,
  getHotel,
  getHotelPolicy,
  getHotelReviews,
} from "../lib/queries";
import { hotelRoutes } from "../lib/routes";
import { criteriaQuery, readCriteria, type RawSearchParams } from "../lib/search-params";
import type { Hotel } from "../lib/types";
import { readRoomIds } from "./book-query";
import { readReviewsPage, stayDateErrors, type DetailsStay } from "./details-query";
import { HotelGallery } from "./hotel-gallery";
import { HotelPolicies } from "./hotel-policies";
import { HotelReviews, HotelReviewsSkeleton } from "./hotel-reviews";
import { HotelRooms, HotelRoomsSkeleton } from "./hotel-rooms";
import { StarRow } from "./star-row";

/** The answers that mean "no such hotel for you": a wrong id, a missing or inactive hotel. */
const NOT_FOUND_CODES: readonly HotelErrorCode[] = ["HOTEL_NOT_FOUND", "NOT_FOUND", "INVALID_VALUE"];

/**
 * Today's date in UTC ("YYYY-MM-DD"), the day the backend compares stays with. Call it only
 * after `await io()`, as in the search section.
 */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

type HotelDetailsSectionProps = {
  params: Promise<{ hotelId: string }>;
  searchParams: Promise<RawSearchParams>;
};

export async function HotelDetailsSection({ params, searchParams }: HotelDetailsSectionProps) {
  const [{ hotelId }, query] = await Promise.all([params, searchParams]);
  // The rest runs per request, never in the prerender: the stay rules need today.
  await io();
  const today = todayUtc();

  const criteria = readCriteria(query);
  const stay: DetailsStay = {
    checkInDate: criteria.checkInDate,
    checkOutDate: criteria.checkOutDate,
    guestCount: criteria.guestCount,
    roomCount: criteria.roomCount,
  };
  const reviewsPage = readReviewsPage(query);
  // Empty dates are not an error here: the page was opened without a stay.
  const stayErrors = stayDateErrors(stay, today, false);
  const stayValid =
    stay.checkInDate !== "" && stay.checkOutDate !== "" && Object.keys(stayErrors).length === 0;

  // All requests start now; settle() never rejects, so the ones not awaited (the hotel was
  // not found) are simply dropped.
  const hotelRequest = settle(getHotel(hotelId));
  const citiesRequest = settle(getAllCities());
  const policy = settle(getHotelPolicy(hotelId));
  const reviews = settle(getHotelReviews(hotelId, reviewsPage));
  const rooms = stayValid
    ? settle(getAvailableRooms(hotelId, stay.checkInDate, stay.checkOutDate))
    : null;

  const [result, cities, t] = await Promise.all([
    hotelRequest,
    citiesRequest,
    getTranslations("Hotels"),
  ]);

  if (!result.ok) {
    const code = errorCodeOf(result.error);
    if (NOT_FOUND_CODES.includes(code)) return <HotelNotFound />;
    return (
      <ErrorState
        title={t("states.errorTitle")}
        description={t(`errors.${code}`)}
        action={
          <Button asChild variant="outline">
            <Link href={{ pathname: hotelRoutes.details(hotelId), query }}>
              {t("common.tryAgain")}
            </Link>
          </Button>
        }
      />
    );
  }

  const hotel = result.value;
  const cityName =
    (cities.ok ? cities.value.find((city) => city.id === hotel.cityId)?.name : undefined) ??
    hotel.cityId;

  // Back to a search of this hotel's city for the same stay, when there is one.
  const backHref =
    stay.checkInDate && stay.checkOutDate
      ? {
          pathname: hotelRoutes.search,
          query: criteriaQuery(criteria, { cityId: hotel.cityId, countryId: "", page: 1 }),
        }
      : hotelRoutes.search;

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
            {t("details.backToSearch")}
          </Link>
        </Button>
        <PageHeader
          eyebrow={
            <StarRow
              count={hotel.starClass}
              label={t("results.stars", { count: hotel.starClass })}
              className="text-foreground"
            />
          }
          title={<bdi>{hotel.name}</bdi>}
          description={
            <>
              <bdi>{hotel.address}</bdi>
              <span aria-hidden="true"> · </span>
              <bdi>{cityName}</bdi>
            </>
          }
          actions={
            <>
              <RatingSummary hotel={hotel} />
              {/* BON-02: save the hotel (travellers), or sign in first (visitors). */}
              <FavouritesProvider>
                <FavouriteToggle type="HOTEL" targetId={hotel.id} name={hotel.name} />
              </FavouritesProvider>
            </>
          }
        />
        {hotel.status !== "ACTIVE" ? (
          <p role="status" className="flex items-center gap-2 text-sm">
            <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-warning" />
            {t("details.notActive")}
          </p>
        ) : null}
      </div>

      <HotelGallery hotelName={hotel.name} photos={hotel.photos} />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-12">
          <section aria-labelledby="hotel-about-title" className="flex flex-col gap-5">
            <h2 id="hotel-about-title" className="text-2xl font-semibold tracking-tight">
              {t("details.aboutTitle")}
            </h2>
            {hotel.description ? (
              <p className="max-w-prose whitespace-pre-line text-muted-foreground">
                <bdi>{hotel.description}</bdi>
              </p>
            ) : null}
            <div className="flex flex-col gap-3">
              <h3 className="font-semibold">{t("details.amenitiesTitle")}</h3>
              {hotel.amenities.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {hotel.amenities.map((amenity) => (
                    <li key={amenity}>
                      <Badge variant="secondary" className="h-7 gap-1.5 px-3 text-sm font-normal">
                        <CheckIcon aria-hidden="true" />
                        <bdi>{amenity}</bdi>
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("details.noAmenities")}</p>
              )}
            </div>
          </section>

          {/* Keyed by the stay: new dates show the skeleton instead of the old rooms. */}
          <Suspense
            key={`${stay.checkInDate}|${stay.checkOutDate}|${stay.guestCount}`}
            fallback={<HotelRoomsSkeleton />}
          >
            <HotelRooms
              hotelId={hotel.id}
              stay={stay}
              rooms={rooms}
              stayErrors={stayErrors}
              reviewsPage={reviewsPage}
              selectedRoomIds={readRoomIds(query)}
            />
          </Suspense>

          <Suspense fallback={<HotelReviewsSkeleton />}>
            <HotelReviews hotelId={hotel.id} reviews={reviews} stay={stay} />
          </Suspense>
        </div>

        <div className="lg:sticky lg:top-24">
          <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
            <HotelPolicies policy={policy} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

/** The overall rating and its count, or "New, no reviews yet" (hasRating, never the average). */
async function RatingSummary({ hotel }: { hotel: Hotel }) {
  const [t, locale] = await Promise.all([getTranslations("Hotels.results"), getLocale()]);
  const rating = hasRating(hotel.ratingCount) ? hotel.ratingAverage : null;

  if (rating === null) {
    return <p className="text-sm text-muted-foreground">{t("noReviews")}</p>;
  }
  // "4.6" ("4,6" in German), Latin digits, like the search card.
  const value = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(rating);

  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        dir="ltr"
        className="flex h-10 items-center gap-1.5 rounded-lg bg-secondary px-3 font-mono text-lg font-semibold tabular-nums"
      >
        <StarIcon className="size-4 fill-current" />
        {value}
      </span>
      <p className="flex flex-col text-sm">
        <span className="sr-only">{t("ratingValue", { rating: value })}</span>
        <span className="text-muted-foreground">{t("reviews", { count: hotel.ratingCount })}</span>
      </p>
    </div>
  );
}

/** A wrong id, or a hotel that is gone or not active: a way back instead of an error. */
async function HotelNotFound() {
  const t = await getTranslations("Hotels.details");

  return (
    <Empty className="border border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleAlertIcon />
        </EmptyMedia>
        <EmptyTitle>
          <h1>{t("notFoundTitle")}</h1>
        </EmptyTitle>
        <EmptyDescription>{t("notFoundDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href={hotelRoutes.search}>
            <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
            {t("backToSearch")}
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

/** Placeholder of the whole page while the hotel loads. */
export function HotelDetailsSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-hidden="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="aspect-[21/9] w-full rounded-xl" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
