"use client";

// Flight search form (FLT-11, FLT-12): one way or round trip between two seeded airports
// (FLT-02, GEN-12), departure and return dates on the departure airport's calendar (GEN-06),
// passenger counts and an optional cabin. Submitting writes the criteria to the URL; the page
// reads them back and searches on the server, so every search can be shared or reloaded.

import { useState, useSyncExternalStore, useTransition } from "react";
import { ArrowRightLeftIcon, Loader2Icon, SearchIcon } from "lucide-react";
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
import { flightRoutes } from "../lib/routes";
import { criteriaQuery, MAX_SEATED_PASSENGERS, type SearchCriteria } from "../lib/search-params";
import { CABIN_CATEGORIES, type Airport, type CabinCategory, type TripType } from "../lib/types";
import { SegmentedControl } from "./segmented-control";

type FormField = "departureAirportId" | "arrivalAirportId" | "departureDate" | "returnDate";
type FormProblem =
  "chooseAirport" | "sameAirport" | "chooseDate" | "dateInPast" | "returnBeforeDeparture";
type FormErrors = Partial<Record<FormField, FormProblem>>;

// Radix Select cannot hold "" as a value, so "any cabin" has its own.
const ANY_CABIN = "ANY";

/** Today on an airport's calendar ("YYYY-MM-DD"); en-CA writes dates in that order. */
function todayAt(timeZone: string | undefined): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function subscribeNothing() {
  return () => {};
}

/**
 * Today at the departure airport, read only in the browser: the server snapshot is
 * undefined, so the prerendered HTML never depends on the clock.
 */
function useTodayAt(timeZone: string | undefined): string | undefined {
  return useSyncExternalStore(
    subscribeNothing,
    () => todayAt(timeZone),
    () => undefined,
  );
}

/** Problems that block the search; the backend checks the same rules again. */
function validate(form: SearchCriteria, today: string): FormErrors {
  const errors: FormErrors = {};
  if (!form.departureAirportId) errors.departureAirportId = "chooseAirport";
  if (!form.arrivalAirportId) errors.arrivalAirportId = "chooseAirport";
  else if (form.arrivalAirportId === form.departureAirportId)
    errors.arrivalAirportId = "sameAirport";
  if (!form.departureDate) errors.departureDate = "chooseDate";
  else if (form.departureDate < today) errors.departureDate = "dateInPast";
  if (form.tripType === "ROUND_TRIP") {
    if (!form.returnDate) errors.returnDate = "chooseDate";
    else if (form.departureDate && form.returnDate < form.departureDate) {
      errors.returnDate = "returnBeforeDeparture";
    }
  }
  return errors;
}

/** 0..max as select options. */
function range(min: number, max: number): number[] {
  return Array.from({ length: Math.max(0, max - min + 1) }, (_, index) => min + index);
}

type SearchFormProps = {
  airports: Airport[];
  /** The criteria in the URL: the form starts from them (prefill contract). */
  criteria: SearchCriteria;
};

export function SearchForm({ airports, criteria }: SearchFormProps) {
  const t = useTranslations("Flights.search");
  const tCabins = useTranslations("Flights.cabins");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<SearchCriteria>(criteria);
  const [errors, setErrors] = useState<FormErrors>({});

  const departureZone = airports.find(
    (airport) => airport.id === form.departureAirportId,
  )?.timeZone;
  const today = useTodayAt(departureZone);
  const roundTrip = form.tripType === "ROUND_TRIP";

  function update(changes: Partial<SearchCriteria>) {
    setForm((current) => {
      const next = { ...current, ...changes };
      // Keep the counts valid: at most 9 seated, no more infants than adults.
      next.children = Math.min(next.children, MAX_SEATED_PASSENGERS - next.adults);
      next.infants = Math.min(next.infants, next.adults);
      if (next.tripType === "ONE_WAY") next.returnDate = "";
      return next;
    });
    // A field the traveller just changed loses its old error.
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(changes)) delete next[key as FormField];
      return next;
    });
  }

  function swapAirports() {
    update({
      departureAirportId: form.arrivalAirportId,
      arrivalAirportId: form.departureAirportId,
    });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems = validate(form, todayAt(departureZone));
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    // A new search starts on the first page of results.
    const query = criteriaQuery(form, { page: 1, returnPage: 1 });
    startTransition(() => router.push({ pathname: flightRoutes.search, query }));
  }

  const airportOptions = airports.map((airport) => (
    <SelectItem key={airport.id} value={airport.id}>
      <span dir="ltr" className="font-mono font-medium">
        {airport.id}
      </span>
      <span className="truncate text-muted-foreground">{airport.name}</span>
    </SelectItem>
  ));

  function errorOf(field: FormField) {
    const problem = errors[field];
    return problem ? (
      <FieldError id={`flight-search-${field}-error`}>{t(`errors.${problem}`)}</FieldError>
    ) : null;
  }

  function invalidProps(field: FormField) {
    return errors[field]
      ? { "aria-invalid": true, "aria-describedby": `flight-search-${field}-error` }
      : {};
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label={t("formLabel")}
      className="flex flex-col gap-6 rounded-xl border border-border bg-card p-4 md:p-6"
    >
      <SegmentedControl<TripType>
        aria-label={t("tripType")}
        value={form.tripType}
        onValueChange={(tripType) => update({ tripType })}
        options={[
          { value: "ONE_WAY", label: t("oneWay") },
          { value: "ROUND_TRIP", label: t("roundTrip") },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,0.75fr)_minmax(0,0.75fr)] lg:items-start">
        <Field data-invalid={errors.departureAirportId ? true : undefined}>
          <FieldLabel htmlFor="flight-search-from">{t("from")}</FieldLabel>
          <Select
            value={form.departureAirportId}
            onValueChange={(departureAirportId) => update({ departureAirportId })}
          >
            <SelectTrigger
              id="flight-search-from"
              className="w-full data-[size=default]:h-10"
              {...invalidProps("departureAirportId")}
            >
              <SelectValue placeholder={t("chooseAirport")} />
            </SelectTrigger>
            <SelectContent>{airportOptions}</SelectContent>
          </Select>
          {errorOf("departureAirportId")}
        </Field>

        <div className="flex justify-center lg:pt-7">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={swapAirports}
            aria-label={t("swap")}
            className="rotate-90 lg:rotate-0"
          >
            <ArrowRightLeftIcon />
          </Button>
        </div>

        <Field data-invalid={errors.arrivalAirportId ? true : undefined}>
          <FieldLabel htmlFor="flight-search-to">{t("to")}</FieldLabel>
          <Select
            value={form.arrivalAirportId}
            onValueChange={(arrivalAirportId) => update({ arrivalAirportId })}
          >
            <SelectTrigger
              id="flight-search-to"
              className="w-full data-[size=default]:h-10"
              {...invalidProps("arrivalAirportId")}
            >
              <SelectValue placeholder={t("chooseAirport")} />
            </SelectTrigger>
            <SelectContent>{airportOptions}</SelectContent>
          </Select>
          {errorOf("arrivalAirportId")}
        </Field>

        <Field data-invalid={errors.departureDate ? true : undefined}>
          <FieldLabel htmlFor="flight-search-depart">{t("depart")}</FieldLabel>
          <Input
            id="flight-search-depart"
            type="date"
            value={form.departureDate}
            min={today}
            onChange={(event) => update({ departureDate: event.target.value })}
            className="h-10 font-mono dark:scheme-dark"
            {...invalidProps("departureDate")}
          />
          {errorOf("departureDate")}
        </Field>

        <Field data-invalid={errors.returnDate ? true : undefined} data-disabled={!roundTrip}>
          <FieldLabel htmlFor="flight-search-return">{t("return")}</FieldLabel>
          <Input
            id="flight-search-return"
            type="date"
            value={form.returnDate}
            min={form.departureDate || today}
            disabled={!roundTrip}
            onChange={(event) => update({ returnDate: event.target.value })}
            className="h-10 font-mono dark:scheme-dark"
            {...invalidProps("returnDate")}
          />
          {roundTrip ? errorOf("returnDate") : null}
        </Field>
      </div>

      <div className="grid grid-cols-3 items-end gap-4 md:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.4fr)_auto]">
        <CountField
          id="flight-search-adults"
          label={t("adults")}
          hint={t("adultsHint")}
          value={form.adults}
          options={range(1, MAX_SEATED_PASSENGERS)}
          onChange={(adults) => update({ adults })}
        />
        <CountField
          id="flight-search-children"
          label={t("children")}
          hint={t("childrenHint")}
          value={form.children}
          options={range(0, MAX_SEATED_PASSENGERS - form.adults)}
          onChange={(children) => update({ children })}
        />
        <CountField
          id="flight-search-infants"
          label={t("infants")}
          hint={t("infantsHint")}
          value={form.infants}
          options={range(0, form.adults)}
          onChange={(infants) => update({ infants })}
        />

        <Field className="col-span-3 md:col-span-1">
          <FieldLabel htmlFor="flight-search-cabin">{t("cabin")}</FieldLabel>
          <Select
            value={form.cabin || ANY_CABIN}
            onValueChange={(cabin) =>
              update({ cabin: cabin === ANY_CABIN ? "" : (cabin as CabinCategory) })
            }
          >
            <SelectTrigger id="flight-search-cabin" className="w-full data-[size=default]:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_CABIN}>{t("anyCabin")}</SelectItem>
              {CABIN_CATEGORIES.map((cabin) => (
                <SelectItem key={cabin} value={cabin}>
                  {tCabins(cabin)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Button
          type="submit"
          size="lg"
          shape="pill"
          disabled={pending}
          className="col-span-3 md:col-span-1"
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

type CountFieldProps = {
  id: string;
  label: string;
  hint: string;
  value: number;
  options: number[];
  onChange: (value: number) => void;
};

/** A passenger count (adults, children, infants) with its age rule next to the label. */
function CountField({ id, label, hint, value, options, onChange }: CountFieldProps) {
  return (
    <Field>
      <FieldLabel htmlFor={id} className="items-baseline">
        {label}
        <span className="text-xs font-normal text-muted-foreground">{hint}</span>
      </FieldLabel>
      <Select value={String(value)} onValueChange={(next) => onChange(Number(next))}>
        <SelectTrigger id={id} className="w-full font-mono data-[size=default]:h-10">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={String(option)} className="font-mono">
              {String(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
