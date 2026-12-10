// Server side of the hotel search page (HTL-11, HTL-12): reads the criteria from the URL,
// loads the seeded countries and cities for the form and, once the criteria are complete,
// searches. Search is public, so it runs here without a cookie and the results arrive as
// HTML. Same structure as the flight search (features/flights/customer/components).

import { Suspense } from "react";
import { BedDoubleIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { ErrorState } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { settle } from "@/lib/api";
import { errorCodeOf, type HotelErrorCode } from "../lib/errors";
import { getAllCities, getAllCountries, searchHotels } from "../lib/queries";
import { hotelRoutes } from "../lib/routes";
import {
  canSearch,
  criteriaQuery,
  priceRangeInverted,
  readCriteria,
  stayProblem,
  type RawSearchParams,
  type SearchCriteria,
} from "../lib/search-params";
import type { City, Country } from "../lib/types";
import { HotelResultsBoard } from "./results-board";
import { HotelSearchForm } from "./search-form";

/**
 * Today's date in UTC ("YYYY-MM-DD"), the day the backend compares stays with (todayUtc in
 * backend common/dates.ts). Call it only after `await io()`: reading the clock in a
 * prerendered Server Component fails the build (CLAUDE.md, next/cache io()).
 */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

type HotelSearchSectionProps = {
  searchParams: Promise<RawSearchParams>;
};

export async function HotelSearchSection({ searchParams }: HotelSearchSectionProps) {
  const criteria = readCriteria(await searchParams);
  // The rest runs per request, never in the prerender: the date rules need today.
  await io();
  const today = todayUtc();

  const [countries, cities] = await Promise.all([
    settle(getAllCountries()),
    settle(getAllCities()),
  ]);
  const t = await getTranslations("Hotels");

  if (!countries.ok) {
    return <SearchError code={errorCodeOf(countries.error)} criteria={criteria} />;
  }
  if (!cities.ok) {
    return <SearchError code={errorCodeOf(cities.error)} criteria={criteria} />;
  }

  const hasDestination = criteria.cityId !== "" || criteria.countryId !== "";
  const problem = stayProblem(criteria, today);

  // A new destination, stay or party shows the skeleton again; sorting, filtering and paging
  // keep the old results on screen, dimmed, until the new ones arrive.
  const searchKey = [
    criteria.cityId,
    criteria.countryId,
    criteria.checkInDate,
    criteria.checkOutDate,
    criteria.guestCount,
    criteria.roomCount,
  ].join("|");

  return (
    <div className="flex flex-col gap-12">
      {/* Keyed by the URL: going back to an earlier search refills the form. */}
      <HotelSearchForm
        key={JSON.stringify(criteriaQuery(criteria))}
        countries={countries.value}
        cities={cities.value}
        criteria={criteria}
      />
      {canSearch(criteria, today) ? (
        <Suspense key={searchKey} fallback={<ResultsSkeleton />}>
          <SearchResults
            criteria={criteria}
            destination={destinationName(criteria, countries.value, cities.value)}
            cities={cities.value}
          />
        </Suspense>
      ) : hasDestination && problem === null && priceRangeInverted(criteria) ? (
        // A shared link with min above max: the backend would refuse it (VALIDATION_FAILED).
        <ErrorState
          title={t("results.invalidFilterTitle")}
          description={t("results.minAboveMax")}
          action={
            <Button asChild variant="outline">
              <Link
                href={{
                  pathname: hotelRoutes.search,
                  query: criteriaQuery(criteria, {
                    minPricePerNight: "",
                    maxPricePerNight: "",
                    page: 1,
                  }),
                }}
              >
                {t("results.clearPrice")}
              </Link>
            </Button>
          }
        />
      ) : (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BedDoubleIcon />
            </EmptyMedia>
            <EmptyTitle>{t("search.startTitle")}</EmptyTitle>
            <EmptyDescription>
              {problem === "checkInInPast"
                ? t("search.pastDatesDescription")
                : t("search.startDescription")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}

type SearchResultsProps = {
  criteria: SearchCriteria;
  destination: string;
  cities: City[];
};

async function SearchResults({ criteria, destination, cities }: SearchResultsProps) {
  const results = await settle(searchHotels(criteria));

  if (!results.ok) {
    return <SearchError code={errorCodeOf(results.error)} criteria={criteria} />;
  }

  // Only the names the cards need, not the whole list.
  const cityNames: Record<string, string> = {};
  for (const item of results.value.items) {
    const city = cities.find((candidate) => candidate.id === item.cityId);
    if (city) cityNames[city.id] = city.name;
  }

  return (
    <HotelResultsBoard
      criteria={criteria}
      results={results.value}
      destination={destination}
      cityNames={cityNames}
    />
  );
}

/** The searched place by name: the city, else the country, else its code. */
function destinationName(criteria: SearchCriteria, countries: Country[], cities: City[]): string {
  if (criteria.cityId) {
    return cities.find((city) => city.id === criteria.cityId)?.name ?? criteria.cityId;
  }
  return countries.find((country) => country.id === criteria.countryId)?.name ?? criteria.countryId;
}

async function SearchError({ code, criteria }: { code: HotelErrorCode; criteria: SearchCriteria }) {
  const t = await getTranslations("Hotels");

  return (
    <ErrorState
      title={t("states.errorTitle")}
      description={t(`errors.${code}`)}
      action={
        // A soft navigation to the same URL runs the server request again.
        <Button asChild variant="outline">
          <Link href={{ pathname: hotelRoutes.search, query: criteriaQuery(criteria) }}>
            {t("common.tryAgain")}
          </Link>
        </Button>
      }
    />
  );
}

/** Placeholder of the form while the countries and cities load. */
export function SearchFormSkeleton() {
  return (
    <div className="flex flex-col gap-6 rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="grid grid-cols-2 gap-4 md:w-80">
          {Array.from({ length: 2 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ))}
        </div>
        <Skeleton className="h-12 w-full rounded-full md:w-40" />
      </div>
    </div>
  );
}

/** Placeholder of the filter row and three hotel cards while the search runs. */
export function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden="true">
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-8 w-56" />
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row md:p-5"
        >
          <Skeleton className="aspect-[4/3] w-full rounded-lg sm:w-56" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-64 max-w-full" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-10 w-32 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
