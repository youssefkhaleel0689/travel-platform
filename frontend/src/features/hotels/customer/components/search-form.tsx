"use client";

// Hotel search form (HTL-11, HTL-12): a destination (a country, a city of that country, or
// both), the stay dates, guests and rooms. Submitting writes the criteria to the URL with the
// API's own query names; the page reads them back and searches on the server, so a search can
// be shared, reloaded and opened prefilled from an itinerary (ITN-25). The price, rating and
// sort filters in the URL are kept; a new search starts on page 1.

import { useState, useSyncExternalStore, useTransition } from "react";
import { Loader2Icon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { hotelRoutes } from "../lib/routes";
import {
  criteriaQuery,
  MAX_GUESTS,
  MAX_ROOMS,
  stayProblem,
  type SearchCriteria,
} from "../lib/search-params";
import type { City, Country } from "../lib/types";

type FormField = "destination" | "checkInDate" | "checkOutDate" | "guestCount" | "roomCount";
type FormProblem =
  | "chooseDestination"
  | "chooseDate"
  | "checkInInPast"
  | "checkOutBeforeCheckIn"
  | "guestCount"
  | "roomCount";
type FormErrors = Partial<Record<FormField, FormProblem>>;

/** What the traveller is typing; the counts stay text until they are checked. */
type FormState = {
  countryId: string;
  cityId: string;
  checkInDate: string;
  checkOutDate: string;
  guestCount: string;
  roomCount: string;
};

// Radix Select cannot hold "" as a value, so "any country" and "any city" have their own.
const ANY = "ANY";

/** Today in UTC ("YYYY-MM-DD"), the date the backend checks stays against. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function subscribeNothing() {
  return () => {};
}

/**
 * Today, read only in the browser: the server snapshot is undefined, so the HTML never
 * depends on the clock (the same approach as the flight search form).
 */
function useTodayUtc(): string | undefined {
  return useSyncExternalStore(subscribeNothing, todayUtc, () => undefined);
}

/** A whole number from 1 to max, or null. */
function count(value: string, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= 1 && number <= max ? number : null;
}

/** Problems that block the search; the backend checks the same rules again (GEN-13). */
function validate(form: FormState, today: string): FormErrors {
  const errors: FormErrors = {};
  if (!form.cityId && !form.countryId) errors.destination = "chooseDestination";

  const stay = stayProblem(form, today);
  if (stay === "chooseDates") {
    if (!form.checkInDate) errors.checkInDate = "chooseDate";
    if (!form.checkOutDate) errors.checkOutDate = "chooseDate";
  } else if (stay === "checkInInPast") {
    errors.checkInDate = "checkInInPast";
  } else if (stay === "checkOutBeforeCheckIn") {
    errors.checkOutDate = "checkOutBeforeCheckIn";
  }

  if (count(form.guestCount, MAX_GUESTS) === null) errors.guestCount = "guestCount";
  if (count(form.roomCount, MAX_ROOMS) === null) errors.roomCount = "roomCount";
  return errors;
}

type HotelSearchFormProps = {
  countries: Country[];
  cities: City[];
  /** The criteria in the URL: the form starts from them (prefill contract, ITN-25). */
  criteria: SearchCriteria;
};

export function HotelSearchForm({ countries, cities, criteria }: HotelSearchFormProps) {
  const t = useTranslations("Hotels.search");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>(() => ({
    // A link with only cityId still shows the city's country.
    countryId:
      criteria.countryId ||
      (cities.find((city) => city.id === criteria.cityId)?.countryId ?? ""),
    cityId: criteria.cityId,
    checkInDate: criteria.checkInDate,
    checkOutDate: criteria.checkOutDate,
    guestCount: String(criteria.guestCount),
    roomCount: String(criteria.roomCount),
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const today = useTodayUtc();

  const citiesShown = form.countryId
    ? cities.filter((city) => city.countryId === form.countryId)
    : cities;

  function update(changes: Partial<FormState>, fields: FormField[]) {
    setForm((current) => ({ ...current, ...changes }));
    // A field the traveller just changed loses its old error.
    setErrors((current) => {
      const next = { ...current };
      for (const field of fields) delete next[field];
      return next;
    });
  }

  function chooseCountry(value: string) {
    const countryId = value === ANY ? "" : value;
    const city = cities.find((item) => item.id === form.cityId);
    // A city of another country no longer fits.
    const cityId = city && countryId && city.countryId !== countryId ? "" : form.cityId;
    update({ countryId, cityId }, ["destination"]);
  }

  function chooseCity(value: string) {
    const cityId = value === ANY ? "" : value;
    const city = cities.find((item) => item.id === cityId);
    update({ cityId, countryId: city?.countryId ?? form.countryId }, ["destination"]);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems = validate(form, todayUtc());
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;

    // A city is enough on its own; the country is sent only for a country-wide search.
    const query = criteriaQuery(criteria, {
      cityId: form.cityId,
      countryId: form.cityId ? "" : form.countryId,
      checkInDate: form.checkInDate,
      checkOutDate: form.checkOutDate,
      guestCount: Number(form.guestCount),
      roomCount: Number(form.roomCount),
      page: 1,
    });
    startTransition(() => router.push({ pathname: hotelRoutes.search, query }));
  }

  function errorOf(field: FormField) {
    const problem = errors[field];
    if (!problem) return null;
    const max = field === "guestCount" ? MAX_GUESTS : MAX_ROOMS;
    return (
      <FieldError id={`hotel-search-${field}-error`}>{t(`errors.${problem}`, { max })}</FieldError>
    );
  }

  function invalidProps(field: FormField) {
    return errors[field]
      ? { "aria-invalid": true, "aria-describedby": `hotel-search-${field}-error` }
      : {};
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label={t("formLabel")}
      className="flex flex-col gap-6 rounded-xl border border-border bg-card p-4 md:p-6"
    >
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 lg:items-start">
        <Field data-invalid={errors.destination ? true : undefined}>
          <FieldLabel htmlFor="hotel-search-country">{t("country")}</FieldLabel>
          <Select value={form.countryId || ANY} onValueChange={chooseCountry}>
            <SelectTrigger
              id="hotel-search-country"
              className="w-full data-[size=default]:h-10"
              {...invalidProps("destination")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("anyCountry")}</SelectItem>
              {countries.map((country) => (
                <SelectItem key={country.id} value={country.id}>
                  <bdi className="truncate">{country.name}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errorOf("destination")}
        </Field>

        <Field data-invalid={errors.destination ? true : undefined}>
          <FieldLabel htmlFor="hotel-search-city">{t("city")}</FieldLabel>
          <Select value={form.cityId || ANY} onValueChange={chooseCity}>
            <SelectTrigger
              id="hotel-search-city"
              className="w-full data-[size=default]:h-10"
              {...invalidProps("destination")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("anyCity")}</SelectItem>
              {citiesShown.map((city) => (
                <SelectItem key={city.id} value={city.id}>
                  <bdi className="truncate">{city.name}</bdi>
                  {form.countryId ? null : (
                    <span dir="ltr" className="font-mono text-muted-foreground">
                      {city.countryId}
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={errors.checkInDate ? true : undefined}>
          <FieldLabel htmlFor="hotel-search-check-in">{t("checkIn")}</FieldLabel>
          <Input
            id="hotel-search-check-in"
            type="date"
            value={form.checkInDate}
            min={today}
            onChange={(event) => update({ checkInDate: event.target.value }, ["checkInDate"])}
            className="h-10 font-mono dark:scheme-dark"
            {...invalidProps("checkInDate")}
          />
          {errorOf("checkInDate")}
        </Field>

        <Field data-invalid={errors.checkOutDate ? true : undefined}>
          <FieldLabel htmlFor="hotel-search-check-out">{t("checkOut")}</FieldLabel>
          <Input
            id="hotel-search-check-out"
            type="date"
            value={form.checkOutDate}
            min={form.checkInDate || today}
            onChange={(event) => update({ checkOutDate: event.target.value }, ["checkOutDate"])}
            className="h-10 font-mono dark:scheme-dark"
            {...invalidProps("checkOutDate")}
          />
          {errorOf("checkOutDate")}
        </Field>
      </div>

      <div className="grid grid-cols-2 items-start gap-4 md:grid-cols-[minmax(0,10rem)_minmax(0,10rem)_1fr]">
        <Field data-invalid={errors.guestCount ? true : undefined}>
          <FieldLabel htmlFor="hotel-search-guests">{t("guests")}</FieldLabel>
          <Input
            id="hotel-search-guests"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_GUESTS}
            value={form.guestCount}
            onChange={(event) => update({ guestCount: event.target.value }, ["guestCount"])}
            className="h-10 font-mono"
            {...invalidProps("guestCount")}
          />
          {errorOf("guestCount")}
        </Field>

        <Field data-invalid={errors.roomCount ? true : undefined}>
          <FieldLabel htmlFor="hotel-search-rooms">{t("rooms")}</FieldLabel>
          <Input
            id="hotel-search-rooms"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_ROOMS}
            value={form.roomCount}
            onChange={(event) => update({ roomCount: event.target.value }, ["roomCount"])}
            className="h-10 font-mono"
            {...invalidProps("roomCount")}
          />
          {errorOf("roomCount")}
        </Field>

        <Button
          type="submit"
          size="lg"
          shape="pill"
          disabled={pending}
          className="col-span-2 md:col-span-1 md:mt-7 md:justify-self-end"
        >
          {pending ? (
            <Loader2Icon
              data-icon="inline-start"
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <SearchIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {pending ? t("searching") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
