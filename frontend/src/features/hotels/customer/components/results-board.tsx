"use client";

// Hotel search results (HTL-11, HTL-12, GEN-04, GEN-05): the price, rating and sort row, the
// stay summary, one card per hotel, the empty state and the pager. Every filter lives in the
// URL, so changing one is a new server search; it starts again on page 1.

import { useState, useTransition } from "react";
import { BedDoubleIcon, StarIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Pager } from "@/components/common/pager";
import { SectionHeading } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { formatStayDates } from "../lib/format";
import { hotelRoutes } from "../lib/routes";
import {
  AMOUNT,
  criteriaQuery,
  priceRangeInverted,
  type SearchCriteria,
} from "../lib/search-params";
import {
  HOTEL_SORT_FIELDS,
  SORT_ORDERS,
  type HotelSearchResponse,
  type HotelSortField,
  type SortOrder,
} from "../lib/types";
import { HotelResultCard } from "./hotel-result-card";

/** The order the backend uses when sortOrder is not sent (HotelSearchDto). */
const DEFAULT_ORDER: Record<HotelSortField, SortOrder> = { price: "asc", rating: "desc" };

// One select for both sort parameters: "price:asc", "rating:desc"...
const SORT_OPTIONS = HOTEL_SORT_FIELDS.flatMap((sortBy) =>
  SORT_ORDERS.map((sortOrder) => ({ key: `${sortBy}:${sortOrder}` as const, sortBy, sortOrder })),
);

// Radix Select cannot hold "" as a value, so "any rating" has its own.
const ANY_RATING = "ANY";
const RATINGS = ["1", "2", "3", "4", "5"];

type HotelResultsBoardProps = {
  criteria: SearchCriteria;
  results: HotelSearchResponse;
  /** The searched city or country by name. */
  destination: string;
  /** City names by id, for the cards. */
  cityNames: Record<string, string>;
};

export function HotelResultsBoard({
  criteria,
  results,
  destination,
  cityNames,
}: HotelResultsBoardProps) {
  const t = useTranslations("Hotels.results");
  const tCommon = useTranslations("Hotels.common");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  /** Same search with some criteria changed, without scrolling back to the top. */
  function navigate(changes: Partial<SearchCriteria>) {
    startTransition(() =>
      router.push(
        { pathname: hotelRoutes.search, query: criteriaQuery(criteria, changes) },
        { scroll: false },
      ),
    );
  }

  const sortOrder = criteria.sortOrder || DEFAULT_ORDER[criteria.sortBy];
  const ratingOptions = RATINGS.includes(criteria.minAverageRating) || !criteria.minAverageRating
    ? RATINGS
    : [...RATINGS, criteria.minAverageRating];
  const filtered =
    criteria.minPricePerNight !== "" ||
    criteria.maxPricePerNight !== "" ||
    criteria.minAverageRating !== "";

  // The stay comes from the criteria, not the answer: the answer leaves the stay fields out
  // when the destination has no active hotel (README, API facts).
  const stay = formatStayDates(criteria.checkInDate, criteria.checkOutDate, locale);

  // The details page lists rooms for these dates and this party (PR 4/5).
  const stayQuery = {
    checkInDate: criteria.checkInDate,
    checkOutDate: criteria.checkOutDate,
    guestCount: String(criteria.guestCount),
    roomCount: String(criteria.roomCount),
  };

  return (
    <div className="flex flex-col gap-10">
      <div
        role="group"
        aria-label={t("filtersLabel")}
        className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5 lg:flex-row lg:items-start lg:justify-between"
      >
        <PriceFilter
          minPrice={criteria.minPricePerNight}
          maxPrice={criteria.maxPricePerNight}
          onApply={(minPricePerNight, maxPricePerNight) =>
            navigate({ minPricePerNight, maxPricePerNight, page: 1 })
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:w-[30rem]">
          <Field>
            <FieldLabel htmlFor="hotel-results-rating">{t("rating")}</FieldLabel>
            <Select
              value={criteria.minAverageRating || ANY_RATING}
              onValueChange={(value) =>
                navigate({ minAverageRating: value === ANY_RATING ? "" : value, page: 1 })
              }
            >
              <SelectTrigger
                id="hotel-results-rating"
                aria-describedby="hotel-results-rating-hint"
                className="w-full data-[size=default]:h-10"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY_RATING}>{t("anyRating")}</SelectItem>
                {ratingOptions.map((rating) => (
                  <SelectItem key={rating} value={rating}>
                    <StarIcon aria-hidden="true" className="fill-current" />
                    <span dir="ltr" className="font-mono">
                      {t("ratingAtLeast", { rating })}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription id="hotel-results-rating-hint">{t("ratingHint")}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="hotel-results-sort">{t("sortBy")}</FieldLabel>
            <Select
              value={`${criteria.sortBy}:${sortOrder}`}
              onValueChange={(value) => {
                const option = SORT_OPTIONS.find((item) => item.key === value);
                if (!option) return;
                navigate({
                  sortBy: option.sortBy,
                  // The backend's own default order stays out of the URL.
                  sortOrder:
                    option.sortOrder === DEFAULT_ORDER[option.sortBy] ? "" : option.sortOrder,
                  page: 1,
                });
              }}
            >
              <SelectTrigger id="hotel-results-sort" className="w-full data-[size=default]:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.key} value={option.key}>
                    {t(`sort.${option.key}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </div>

      {/* PR 10: on wide screens this grid gets a second column with the map of these hotels
          (lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]); the list stays the first column. */}
      <div className="grid gap-8">
        <section
          aria-labelledby="hotel-results-title"
          aria-busy={pending}
          className={cn(
            "flex min-w-0 flex-col gap-5 transition-opacity motion-reduce:transition-none",
            pending && "opacity-60",
          )}
        >
          <SectionHeading
            title={
              <span id="hotel-results-title">
                {t("title", { destination })}
              </span>
            }
            description={
              <>
                {stay.checkIn} – {stay.checkOut}
                <span aria-hidden="true"> · </span>
                {t("nights", { count: results.nights })}
                <span aria-hidden="true"> · </span>
                {t("guests", { count: criteria.guestCount })}
                <span aria-hidden="true"> · </span>
                {t("rooms", { count: criteria.roomCount })}
              </>
            }
            aside={
              <p className="text-sm text-muted-foreground tabular-nums">
                {t("count", { count: results.meta.totalItems })}
              </p>
            }
          />

          {results.items.length === 0 ? (
            <Empty className="border border-border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BedDoubleIcon />
                </EmptyMedia>
                <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                <EmptyDescription>
                  {filtered ? t("emptyFiltered") : t("emptyDescription")}
                </EmptyDescription>
              </EmptyHeader>
              {filtered ? (
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={() =>
                      navigate({
                        minPricePerNight: "",
                        maxPricePerNight: "",
                        minAverageRating: "",
                        page: 1,
                      })
                    }
                  >
                    {t("clearFilters")}
                  </Button>
                </EmptyContent>
              ) : null}
            </Empty>
          ) : (
            <ol className="flex flex-col gap-3">
              {results.items.map((hotel) => (
                <li key={hotel.hotelId}>
                  <HotelResultCard
                    hotel={hotel}
                    cityName={cityNames[hotel.cityId] ?? hotel.cityId}
                    detailsHref={{
                      pathname: hotelRoutes.details(hotel.hotelId),
                      query: stayQuery,
                    }}
                  />
                </li>
              ))}
            </ol>
          )}

          <Pager
            meta={results.meta}
            label={t("pages")}
            previousLabel={tCommon("previous")}
            nextLabel={tCommon("next")}
            pageLabel={tCommon("pageOf", {
              page: results.meta.page,
              total: results.meta.totalPages,
            })}
            hrefFor={(page) => ({
              pathname: hotelRoutes.search,
              query: criteriaQuery(criteria, { page }),
            })}
          />
        </section>
      </div>
    </div>
  );
}

type PriceFilterProps = {
  minPrice: string;
  maxPrice: string;
  onApply: (minPrice: string, maxPrice: string) => void;
};

/** An inclusive price range per night (USD). Min above max is refused here and by the API. */
function PriceFilter({ minPrice, maxPrice, onApply }: PriceFilterProps) {
  const t = useTranslations("Hotels.results");
  const [min, setMin] = useState(minPrice);
  const [max, setMax] = useState(maxPrice);
  const [problem, setProblem] = useState<"invalidAmount" | "minAboveMax" | null>(null);
  const active = minPrice !== "" || maxPrice !== "";

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const [low, high] = [min.trim(), max.trim()];
    if ((low && !AMOUNT.test(low)) || (high && !AMOUNT.test(high))) {
      setProblem("invalidAmount");
      return;
    }
    if (priceRangeInverted({ minPricePerNight: low, maxPricePerNight: high })) {
      setProblem("minAboveMax");
      return;
    }
    setProblem(null);
    onApply(low, high);
  }

  function clear() {
    setMin("");
    setMax("");
    setProblem(null);
    onApply("", "");
  }

  const invalid = problem !== null;

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldSet className="gap-2">
        <FieldLegend variant="label">{t("priceFilter")}</FieldLegend>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            aria-label={t("minPrice")}
            placeholder={t("min")}
            inputMode="decimal"
            value={min}
            onChange={(event) => setMin(event.target.value)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "hotel-price-error" : undefined}
            className="h-10 w-28 font-mono"
          />
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <Input
            aria-label={t("maxPrice")}
            placeholder={t("max")}
            inputMode="decimal"
            value={max}
            onChange={(event) => setMax(event.target.value)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "hotel-price-error" : undefined}
            className="h-10 w-28 font-mono"
          />
          <Button type="submit" variant="outline">
            {t("apply")}
          </Button>
          {active ? (
            <Button type="button" variant="ghost" onClick={clear}>
              {t("clearPrice")}
            </Button>
          ) : null}
        </div>
        {problem ? <FieldError id="hotel-price-error">{t(problem)}</FieldError> : null}
      </FieldSet>
    </form>
  );
}
