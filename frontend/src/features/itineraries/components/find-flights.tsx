"use client";

// ITN-26: search flights for the trip: one-way or round trip, from an airport the traveller
// picks to a seeded airport in the city of the first day. The outbound date defaults to the
// start date, the return date to the last day. Opens Khaled's flight search, prefilled (no
// search logic is repeated here).

import { useState } from "react";
import { PlaneTakeoffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { flightSearchHref } from "../lib/routes";
import type { Airport, Itinerary } from "../lib/types";

type FindFlightsPanelProps = {
  itinerary: Itinerary;
  airports: Airport[];
  cityName: (id: string) => string;
};

export function FindFlightsPanel({ itinerary, airports, cityName }: FindFlightsPanelProps) {
  const t = useTranslations("Itineraries.flights");
  const router = useRouter();
  const firstDay = itinerary.days[0];
  const lastDay = itinerary.days.at(-1);
  const destinations = firstDay ? airports.filter((airport) => airport.cityId === firstDay.city) : [];
  const origins = airports.filter((airport) => airport.cityId !== firstDay?.city);

  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState(destinations[0]?.id ?? "");
  const [roundTrip, setRoundTrip] = useState(true);
  const [departureDate, setDepartureDate] = useState(itinerary.startDate.slice(0, 10));
  const [returnDate, setReturnDate] = useState(lastDay?.date ?? itinerary.startDate.slice(0, 10));
  const [invalid, setInvalid] = useState<string[]>([]);
  const is = (field: string) => invalid.includes(field) || undefined;

  if (!firstDay) return null;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: string[] = [];
    if (!origin) found.push("origin");
    if (!destination) found.push("destination");
    if (!departureDate) found.push("departureDate");
    if (roundTrip && (!returnDate || returnDate < departureDate)) found.push("returnDate");
    setInvalid(found);
    if (found.length > 0) return;
    router.push(
      flightSearchHref({
        departureAirportId: origin,
        arrivalAirportId: destination,
        departureDate,
        returnDate: roundTrip ? returnDate : undefined,
      }),
    );
  }

  return (
    <section aria-labelledby="flights-heading" className="flex flex-col gap-4 rounded-xl border border-border p-5">
      <div className="flex flex-col gap-1">
        <h2 id="flights-heading" className="text-lg font-semibold tracking-tight">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("description", { city: cityName(firstDay.city) })}
        </p>
      </div>

      {destinations.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noAirport", { city: cityName(firstDay.city) })}</p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <div
              role="radiogroup"
              aria-label={t("tripType")}
              className="flex w-fit rounded-full border border-border bg-background p-1"
            >
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  role="radio"
                  aria-checked={roundTrip === value}
                  onClick={() => setRoundTrip(value)}
                  className={
                    roundTrip === value
                      ? "h-7 rounded-full bg-foreground px-3 text-xs font-medium text-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      : "h-7 rounded-full px-3 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  }
                >
                  {value ? t("roundTrip") : t("oneWay")}
                </button>
              ))}
            </div>
            <Field data-invalid={is("origin")}>
              <FieldLabel htmlFor="flight-origin">{t("from")}</FieldLabel>
              <Select value={origin} onValueChange={setOrigin}>
                <SelectTrigger id="flight-origin" className="w-full" aria-invalid={is("origin")}>
                  <SelectValue placeholder={t("fromPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {origins.map((airport) => (
                    <SelectItem key={airport.id} value={airport.id}>
                      <span dir="ltr" className="font-mono">{airport.id}</span> {cityName(airport.cityId)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {is("origin") ? <FieldError>{t("fromError")}</FieldError> : null}
            </Field>
            <Field data-invalid={is("destination")}>
              <FieldLabel htmlFor="flight-destination">{t("to")}</FieldLabel>
              <Select value={destination} onValueChange={setDestination}>
                <SelectTrigger id="flight-destination" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {destinations.map((airport) => (
                    <SelectItem key={airport.id} value={airport.id}>
                      <span dir="ltr" className="font-mono">{airport.id}</span> {airport.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Field data-invalid={is("departureDate")}>
                <FieldLabel htmlFor="flight-out">{t("departure")}</FieldLabel>
                <Input
                  id="flight-out"
                  type="date"
                  dir="ltr"
                  value={departureDate}
                  aria-invalid={is("departureDate")}
                  onChange={(event) => setDepartureDate(event.target.value)}
                  className="font-mono"
                />
              </Field>
              {roundTrip ? (
                <Field data-invalid={is("returnDate")}>
                  <FieldLabel htmlFor="flight-back">{t("return")}</FieldLabel>
                  <Input
                    id="flight-back"
                    type="date"
                    dir="ltr"
                    value={returnDate}
                    min={departureDate}
                    aria-invalid={is("returnDate")}
                    onChange={(event) => setReturnDate(event.target.value)}
                    className="font-mono"
                  />
                  {is("returnDate") ? <FieldError>{t("returnError")}</FieldError> : null}
                </Field>
              ) : null}
            </div>
          </FieldGroup>
          <Button type="submit" variant="outline" className="w-full">
            <PlaneTakeoffIcon data-icon="inline-start" className="rtl:-scale-x-100" />
            {t("search")}
          </Button>
        </form>
      )}
    </section>
  );
}
