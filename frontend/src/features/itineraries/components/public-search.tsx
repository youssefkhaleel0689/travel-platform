"use client";

// ITN-20: discover public itineraries. Search by title, country or city, and by length
// (minimum and maximum days); 10 results per page (GEN-05). The criteria live in the URL.

import { useEffect, useState } from "react";
import { ChevronRightIcon, CompassIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FavouriteToggle } from "@/features/favourites/components/favourite-toggle";
import { FavouritesProvider } from "@/features/favourites/components/favourites-provider";
import { Link, useRouter } from "@/i18n/navigation";
import { errorCodeOf, type ItineraryErrorCode } from "../lib/errors";
import { endDateOf } from "../lib/format";
import { searchPublicItineraries, type PublicSearch } from "../lib/queries";
import { namesOf, useReferenceData } from "../lib/reference-data";
import { itineraryRoutes } from "../lib/routes";
import { searchQuery } from "../lib/search-params";
import { MAX_DAYS, type Page, type PublicItinerarySummary, type ReferenceData } from "../lib/types";
import { DateText } from "./bits";
import { ListSkeleton } from "./itinerary-list";
import { Pager } from "./pager";
import { ErrorState } from "./state-panels";

const ANY = "any";

type ResultsState =
  | { kind: "loading" }
  | { kind: "error"; code: ItineraryErrorCode }
  | { kind: "loaded"; data: Page<PublicItinerarySummary> };

export function PublicSearchView({ search }: { search: PublicSearch }) {
  const reference = useReferenceData();
  const data = reference.kind === "loaded" ? reference.data : null;
  const key = JSON.stringify(search);
  // The results of the current search; results of an older one show as loading.
  const [result, setResult] = useState<{ key: string; state: ResultsState } | null>(null);
  const state: ResultsState = result?.key === key ? result.state : { kind: "loading" };

  useEffect(() => {
    let active = true;
    searchPublicItineraries(JSON.parse(key) as PublicSearch)
      .then((page) => active && setResult({ key, state: { kind: "loaded", data: page } }))
      .catch(
        (error: unknown) =>
          active && setResult({ key, state: { kind: "error", code: errorCodeOf(error) } }),
      );
    return () => {
      active = false;
    };
  }, [key]);

  return (
    <div className="flex flex-col gap-8">
      <SearchForm key={key} search={search} reference={data} />
      <Results state={state} search={search} reference={data} />
    </div>
  );
}

function SearchForm({ search, reference }: { search: PublicSearch; reference: ReferenceData | null }) {
  const t = useTranslations("Itineraries.discover");
  const router = useRouter();
  const [q, setQ] = useState(search.q ?? "");
  const [country, setCountry] = useState(search.country ?? ANY);
  const [city, setCity] = useState(search.city ?? ANY);
  const [minDays, setMinDays] = useState(search.minDays ? String(search.minDays) : "");
  const [maxDays, setMaxDays] = useState(search.maxDays ? String(search.maxDays) : "");
  const [rangeError, setRangeError] = useState(false);

  const cities = (reference?.cities ?? []).filter((item) => country === ANY || item.countryId === country);

  function onCountry(value: string) {
    setCountry(value);
    const current = reference?.cities.find((item) => item.id === city);
    if (value !== ANY && current && current.countryId !== value) setCity(ANY);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const min = minDays ? Number(minDays) : undefined;
    const max = maxDays ? Number(maxDays) : undefined;
    const bad = (value: number | undefined) =>
      value !== undefined && !(Number.isInteger(value) && value >= 1 && value <= MAX_DAYS);
    if (bad(min) || bad(max) || (min !== undefined && max !== undefined && min > max)) {
      setRangeError(true);
      return;
    }
    setRangeError(false);
    router.push({
      pathname: itineraryRoutes.discover,
      query: searchQuery({
        page: 1,
        q: q.trim() || undefined,
        country: country === ANY ? undefined : country,
        city: city === ANY ? undefined : city,
        minDays: min,
        maxDays: max,
      }),
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      role="search"
      className="grid gap-4 rounded-xl border border-border p-5 md:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto] lg:items-end"
    >
      <Field>
        <FieldLabel htmlFor="discover-q">{t("query")}</FieldLabel>
        <Input
          id="discover-q"
          type="search"
          value={q}
          maxLength={100}
          placeholder={t("queryPlaceholder")}
          onChange={(event) => setQ(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="discover-country">{t("country")}</FieldLabel>
        <Select value={country} onValueChange={onCountry}>
          <SelectTrigger id="discover-country" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{t("anyCountry")}</SelectItem>
            {reference?.countries.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="discover-city">{t("city")}</FieldLabel>
        <Select value={city} onValueChange={setCity}>
          <SelectTrigger id="discover-city" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{t("anyCity")}</SelectItem>
            {cities.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field data-invalid={rangeError || undefined}>
        <FieldLabel htmlFor="discover-min">{t("minDays")}</FieldLabel>
        <Input
          id="discover-min"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_DAYS}
          dir="ltr"
          value={minDays}
          aria-invalid={rangeError || undefined}
          onChange={(event) => setMinDays(event.target.value)}
          className="font-mono lg:w-24"
        />
      </Field>
      <Field data-invalid={rangeError || undefined}>
        <FieldLabel htmlFor="discover-max">{t("maxDays")}</FieldLabel>
        <Input
          id="discover-max"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_DAYS}
          dir="ltr"
          value={maxDays}
          aria-invalid={rangeError || undefined}
          onChange={(event) => setMaxDays(event.target.value)}
          className="font-mono lg:w-24"
        />
      </Field>
      <Button type="submit" shape="pill" className="md:col-span-2 lg:col-span-1">
        <SearchIcon data-icon="inline-start" />
        {t("search")}
      </Button>
      {rangeError ? (
        <FieldError className="md:col-span-2 lg:col-span-6">{t("rangeError", { max: MAX_DAYS })}</FieldError>
      ) : null}
    </form>
  );
}

function Results({
  state,
  search,
  reference,
}: {
  state: ResultsState;
  search: PublicSearch;
  reference: ReferenceData | null;
}) {
  const t = useTranslations("Itineraries.discover");
  const tList = useTranslations("Itineraries.list");
  const names = namesOf(reference);

  if (state.kind === "loading") return <ListSkeleton />;
  if (state.kind === "error") return <ErrorState code={state.code} />;

  const { items, meta } = state.data;
  if (items.length === 0) {
    return (
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CompassIcon />
          </EmptyMedia>
          <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section aria-labelledby="discover-results" className="flex flex-col gap-4">
      <h2 id="discover-results" className="text-sm text-muted-foreground" aria-live="polite">
        {t("count", { count: meta.totalItems })}
      </h2>
      {/* BON-02: one favourites list for every heart on the page (not one per card). */}
      <FavouritesProvider>
        <ol className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <li key={item.id} className="relative">
              <Link
                href={itineraryRoutes.publicView(item.id)}
                className="group flex h-full flex-col gap-3 rounded-xl border border-border p-5 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-semibold tracking-tight group-hover:underline">
                    <bdi>{item.title}</bdi>
                  </h3>
                  <ChevronRightIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {item.cities.length > 0
                    ? item.cities.map(names.city).join(" · ")
                    : item.countries.map(names.country).join(" · ")}
                </p>
                {/* pe-12 keeps the dates clear of the heart, which sits over this corner. */}
                <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pe-12 text-sm text-muted-foreground">
                  <span>{tList("days", { count: item.dayCount })}</span>
                  <span>
                    <DateText date={item.startDate} />
                    {item.dayCount > 1 ? (
                      <>
                        {" – "}
                        <DateText date={endDateOf(item.startDate, item.dayCount)} />
                      </>
                    ) : null}
                  </span>
                </p>
              </Link>
              {/* Outside the link: a button inside a link is not allowed. */}
              <FavouriteToggle
                type="ITINERARY"
                targetId={item.id}
                name={item.title}
                className="absolute end-4 bottom-4"
              />
            </li>
          ))}
        </ol>
      </FavouritesProvider>
      <Pager
        meta={meta}
        label={t("pagesLabel")}
        hrefFor={(page) => ({ pathname: itineraryRoutes.discover, query: searchQuery({ ...search, page }) })}
      />
    </section>
  );
}
