"use client";

// Search results (FLT-11, FLT-12, FLT-15): the price filter and sort order, the outbound and,
// for a round trip, the return flights, each paged by the backend. The traveller picks a
// cabin on one flight per leg; the bar at the bottom then opens the booking page with both
// choices, so a round trip becomes one booking with two segments (FLT-12).

import { useState, useTransition } from "react";
import { ArrowRightIcon, PlaneIcon, TriangleAlertIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { FieldError, FieldLegend, FieldSet, Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link, useRouter } from "@/i18n/navigation";
import { formatCalendarDate, formatPrice } from "../lib/format";
import { flightRoutes } from "../lib/routes";
import {
  AMOUNT,
  bookingQuery,
  criteriaQuery,
  seatedPassengers,
  type SearchCriteria,
} from "../lib/search-params";
import {
  SORT_FIELDS,
  SORT_ORDERS,
  type CabinCategory,
  type FlightSearchItem,
  type FlightSearchPage,
  type FlightSearchResponse,
  type SortField,
  type SortOrder,
} from "../lib/types";
import { FlightResultCard } from "./flight-result-card";
import { SectionHeading } from "./page-shell";
import { Pager } from "./pager";

type Leg = "outbound" | "inbound";
type Choice = { flight: FlightSearchItem; cabin: CabinCategory };
type Selection = Record<Leg, Choice | null>;

// "price:asc", "duration:desc"...: one select for both sort parameters.
const SORT_OPTIONS = SORT_FIELDS.flatMap((field) =>
  SORT_ORDERS.map((order) => `${field}:${order}` as const),
);

type ResultsBoardProps = {
  criteria: SearchCriteria;
  results: FlightSearchResponse;
};

export function ResultsBoard({ criteria, results }: ResultsBoardProps) {
  const t = useTranslations("Flights.results");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Kept while the traveller pages, sorts or filters; a new route or date starts empty
  // (the page gives this component a new key).
  const [selection, setSelection] = useState<Selection>({ outbound: null, inbound: null });

  const roundTrip = results.inbound !== null;
  const seatsNeeded = seatedPassengers(criteria);

  /** Same search with some criteria changed, without scrolling back to the top. */
  function navigate(changes: Partial<SearchCriteria>) {
    startTransition(() =>
      router.push(
        { pathname: flightRoutes.search, query: criteriaQuery(criteria, changes) },
        { scroll: false },
      ),
    );
  }

  function choose(leg: Leg, flight: FlightSearchItem, cabin: CabinCategory) {
    setSelection((current) => {
      const chosen = current[leg];
      // Choosing the selected cabin again clears the choice.
      const same = chosen?.flight.id === flight.id && chosen.cabin === cabin;
      return { ...current, [leg]: same ? null : { flight, cabin } };
    });
  }

  const passengerQuery = {
    adults: String(criteria.adults),
    children: String(criteria.children),
    infants: String(criteria.infants),
  };

  // The return flight must leave after the outbound one lands (RETURN_BEFORE_ARRIVAL).
  const returnTooEarly =
    selection.outbound !== null &&
    selection.inbound !== null &&
    Date.parse(selection.inbound.flight.departureAtUtc) <=
      Date.parse(selection.outbound.flight.arrivalAtUtc);
  const ready =
    selection.outbound !== null && (!roundTrip || selection.inbound !== null) && !returnTooEarly;

  const legs: { leg: Leg; page: FlightSearchPage }[] = [
    { leg: "outbound", page: results.outbound },
    ...(results.inbound ? [{ leg: "inbound" as const, page: results.inbound }] : []),
  ];

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4 rounded-xl border border-border p-4 md:flex-row md:items-end md:justify-between md:p-5">
        <PriceFilter
          minPrice={criteria.minPrice}
          maxPrice={criteria.maxPrice}
          onApply={(minPrice, maxPrice) => navigate({ minPrice, maxPrice, page: 1, returnPage: 1 })}
        />
        <Field className="md:w-60">
          <FieldLabel htmlFor="flight-results-sort">{t("sortBy")}</FieldLabel>
          <Select
            value={`${criteria.sortBy}:${criteria.sortOrder}`}
            onValueChange={(value) => {
              const [sortBy, sortOrder] = value.split(":") as [SortField, SortOrder];
              navigate({ sortBy, sortOrder, page: 1, returnPage: 1 });
            }}
          >
            <SelectTrigger id="flight-results-sort" className="w-full data-[size=default]:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`sort.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div
        aria-busy={pending}
        className={cn(
          "flex flex-col gap-14 transition-opacity motion-reduce:transition-none",
          pending && "opacity-60",
        )}
      >
        {legs.map(({ leg, page }) => (
          <LegResults
            key={leg}
            leg={leg}
            roundTrip={roundTrip}
            criteria={criteria}
            page={page}
            seatsNeeded={seatsNeeded}
            selectedId={selection[leg]?.flight.id ?? null}
            selectedCabin={selection[leg]?.cabin ?? null}
            onChoose={(flight, cabin) => choose(leg, flight, cabin)}
            detailsHref={(flight) => ({
              pathname: flightRoutes.details(flight.id),
              query: passengerQuery,
            })}
            onClearPrice={() => navigate({ minPrice: "", maxPrice: "", page: 1, returnPage: 1 })}
          />
        ))}
      </div>

      {selection.outbound ? (
        // bottom-24 clears the mobile tab bar; on desktop the rail is on the side.
        <div className="sticky bottom-24 z-30 md:bottom-6">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-popover p-4 text-popover-foreground sm:flex-row sm:items-center sm:justify-between md:px-6">
            <div className="flex min-w-0 flex-col gap-1.5 text-sm">
              <dl className="flex flex-col gap-1.5">
                <ChoiceLine
                  label={roundTrip ? t("outboundTitle") : t("chosenFlight")}
                  choice={selection.outbound}
                />
                {roundTrip ? (
                  <ChoiceLine label={t("returnTitle")} choice={selection.inbound} />
                ) : null}
              </dl>
              {returnTooEarly ? (
                <p role="alert" className="flex items-center gap-1.5 text-destructive">
                  <TriangleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
                  {t("returnTooEarly")}
                </p>
              ) : null}
            </div>
            {ready ? (
              <Button asChild size="lg" shape="pill" className="shrink-0">
                <Link
                  href={{
                    pathname: flightRoutes.book,
                    query: bookingQuery({
                      tripType: roundTrip ? "ROUND_TRIP" : "ONE_WAY",
                      outbound: {
                        flightId: selection.outbound.flight.id,
                        cabin: selection.outbound.cabin,
                      },
                      inbound: selection.inbound
                        ? { flightId: selection.inbound.flight.id, cabin: selection.inbound.cabin }
                        : null,
                      adults: criteria.adults,
                      children: criteria.children,
                      infants: criteria.infants,
                    }),
                  }}
                >
                  {t("continue")}
                  <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
                </Link>
              </Button>
            ) : (
              <Button size="lg" shape="pill" disabled className="shrink-0">
                {returnTooEarly ? t("continue") : t("chooseReturn")}
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type LegResultsProps = {
  leg: Leg;
  roundTrip: boolean;
  criteria: SearchCriteria;
  page: FlightSearchPage;
  seatsNeeded: number;
  selectedId: string | null;
  selectedCabin: CabinCategory | null;
  onChoose: (flight: FlightSearchItem, cabin: CabinCategory) => void;
  detailsHref: (flight: FlightSearchItem) => React.ComponentProps<typeof Link>["href"];
  onClearPrice: () => void;
};

/** One leg's heading, flights, empty state and pager. */
function LegResults({
  leg,
  roundTrip,
  criteria,
  page,
  seatsNeeded,
  selectedId,
  selectedCabin,
  onChoose,
  detailsHref,
  onClearPrice,
}: LegResultsProps) {
  const t = useTranslations("Flights.results");
  const locale = useLocale();
  const outbound = leg === "outbound";
  const [from, to] = outbound
    ? [criteria.departureAirportId, criteria.arrivalAirportId]
    : [criteria.arrivalAirportId, criteria.departureAirportId];
  const date = outbound ? criteria.departureDate : criteria.returnDate;
  const headingId = `flight-results-${leg}`;
  const filtered = criteria.minPrice !== "" || criteria.maxPrice !== "";

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-5">
      <SectionHeading
        title={
          <span id={headingId}>
            {roundTrip ? (outbound ? t("outboundTitle") : t("returnTitle")) : t("flightsTitle")}
          </span>
        }
        description={
          <>
            <span dir="ltr" className="font-mono text-foreground">
              {from} → {to}
            </span>
            <span aria-hidden="true"> · </span>
            {formatCalendarDate(date, locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </>
        }
        aside={
          <p className="text-sm text-muted-foreground tabular-nums">
            {t("count", { count: page.meta.totalItems })}
          </p>
        }
      />

      {page.items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PlaneIcon />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>
              {filtered ? t("emptyFiltered") : t("emptyDescription")}
            </EmptyDescription>
          </EmptyHeader>
          {filtered ? (
            <EmptyContent>
              <Button variant="outline" onClick={onClearPrice}>
                {t("clearPrice")}
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <ol className="flex flex-col gap-3">
          {page.items.map((flight) => (
            <li key={flight.id}>
              <FlightResultCard
                flight={flight}
                seatsNeeded={seatsNeeded}
                selectedCabin={selectedId === flight.id ? selectedCabin : null}
                onSelectCabin={(cabin) => onChoose(flight, cabin)}
                detailsHref={detailsHref(flight)}
              />
            </li>
          ))}
        </ol>
      )}

      <Pager
        meta={page.meta}
        label={outbound ? t("outboundPages") : t("returnPages")}
        hrefFor={(number) => ({
          pathname: flightRoutes.search,
          query: criteriaQuery(criteria, outbound ? { page: number } : { returnPage: number }),
        })}
      />
    </section>
  );
}

/** "Outbound  NS100 · Economy · $223.00" in the selection bar. */
function ChoiceLine({ label, choice }: { label: string; choice: Choice | null }) {
  const t = useTranslations("Flights.results");
  const tCabins = useTranslations("Flights.cabins");
  const locale = useLocale();
  const cabin = choice?.flight.cabins.find((item) => item.category === choice.cabin);

  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <dt className="w-20 shrink-0 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="min-w-0">
        {choice && cabin ? (
          <>
            <span dir="ltr" className="font-mono">
              {choice.flight.flightNumber} · {choice.flight.departureAirportId} →{" "}
              {choice.flight.arrivalAirportId}
            </span>
            <span className="text-muted-foreground"> · {tCabins(choice.cabin)} · </span>
            <span className="font-mono tabular-nums">
              <span dir="ltr">{formatPrice(cabin.pricePerSeat, "USD", locale)}</span>
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">{t("notChosen")}</span>
        )}
      </dd>
    </div>
  );
}

type PriceFilterProps = {
  minPrice: string;
  maxPrice: string;
  onApply: (minPrice: string, maxPrice: string) => void;
};

/** FLT-15: an inclusive price range per traveller. Min above max is refused here and by the API. */
function PriceFilter({ minPrice, maxPrice, onApply }: PriceFilterProps) {
  const t = useTranslations("Flights.results");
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
    if (low && high && Number(low) > Number(high)) {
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
            aria-describedby={invalid ? "flight-price-error" : undefined}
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
            aria-describedby={invalid ? "flight-price-error" : undefined}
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
        {problem ? (
          <FieldError id="flight-price-error" className="flex items-center gap-1.5">
            <TriangleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
            {t(problem)}
          </FieldError>
        ) : null}
      </FieldSet>
    </form>
  );
}
