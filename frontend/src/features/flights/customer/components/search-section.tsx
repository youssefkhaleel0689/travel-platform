// Server side of the search page: reads the criteria from the URL, loads the seeded airports
// for the form and, once the criteria are complete, searches (FLT-11, FLT-12, FLT-15). The
// search runs on the server, so results arrive as HTML and no cookie is needed: search is
// public (guests can search, FLT-11).

import { Suspense } from "react";
import { PlaneTakeoffIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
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
import { settle } from "../lib/api";
import { errorCodeOf } from "../lib/errors";
import { getAllAirports, searchFlights } from "../lib/queries";
import { flightRoutes } from "../lib/routes";
import {
  canSearch,
  criteriaQuery,
  readCriteria,
  type RawSearchParams,
  type SearchCriteria,
} from "../lib/search-params";
import { ResultsBoard } from "./results-board";
import { SearchForm } from "./search-form";
import { ErrorState } from "./state-panels";

type FlightSearchSectionProps = {
  searchParams: Promise<RawSearchParams>;
};

export async function FlightSearchSection({ searchParams }: FlightSearchSectionProps) {
  const criteria = readCriteria(await searchParams);
  const airports = await settle(getAllAirports());
  const t = await getTranslations("Flights");

  if (!airports.ok) {
    return (
      <ErrorState
        code={errorCodeOf(airports.error)}
        action={<RetryLink criteria={criteria} label={t("common.tryAgain")} />}
      />
    );
  }

  // The results keep the traveller's cabin choices while they sort, filter or page; a new
  // route, date, passenger count or cabin is a new search and starts again.
  const searchKey = [
    criteria.tripType,
    criteria.departureAirportId,
    criteria.arrivalAirportId,
    criteria.departureDate,
    criteria.returnDate,
    criteria.adults,
    criteria.children,
    criteria.infants,
    criteria.cabin,
  ].join("|");

  return (
    <div className="flex flex-col gap-12">
      {/* Keyed by the URL: going back to an earlier search refills the form. */}
      <SearchForm
        key={JSON.stringify(criteriaQuery(criteria))}
        airports={airports.value}
        criteria={criteria}
      />
      {canSearch(criteria) ? (
        <Suspense key={searchKey} fallback={<ResultsSkeleton />}>
          <SearchResults criteria={criteria} />
        </Suspense>
      ) : (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PlaneTakeoffIcon className="rtl:-scale-x-100" />
            </EmptyMedia>
            <EmptyTitle>{t("search.startTitle")}</EmptyTitle>
            <EmptyDescription>{t("search.startDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}

async function SearchResults({ criteria }: { criteria: SearchCriteria }) {
  const results = await settle(searchFlights(criteria));
  const t = await getTranslations("Flights.common");

  if (!results.ok) {
    return (
      <ErrorState
        code={errorCodeOf(results.error)}
        action={<RetryLink criteria={criteria} label={t("tryAgain")} />}
      />
    );
  }
  return <ResultsBoard criteria={criteria} results={results.value} />;
}

/** Loads the same search again (a soft navigation re-runs the server request). */
function RetryLink({ criteria, label }: { criteria: SearchCriteria; label: string }) {
  return (
    <Button asChild variant="outline">
      <Link href={{ pathname: flightRoutes.search, query: criteriaQuery(criteria) }}>{label}</Link>
    </Button>
  );
}

/** Placeholder of the form while the airports load. */
export function SearchFormSkeleton() {
  return (
    <div className="flex flex-col gap-6 rounded-xl border border-border bg-card p-4 md:p-6">
      <Skeleton className="h-10 w-56 rounded-full" />
      <div className="grid gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-12 w-40 rounded-full" />
      </div>
    </div>
  );
}

/** Placeholder of three result rows while the search runs. */
export function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="mb-2 h-8 w-48" />
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5"
        >
          <Skeleton className="h-4 w-40" />
          <div className="flex items-center gap-4">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-px flex-1" />
            <Skeleton className="h-8 w-20" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24 rounded-lg" />
            <Skeleton className="h-24 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
