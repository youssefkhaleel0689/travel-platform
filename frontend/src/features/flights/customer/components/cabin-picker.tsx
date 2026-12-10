"use client";

// The cabin choice on the flight details page (FLT-17) and the step to the booking page. This
// control is the source of truth for the cabin. Youssef's 3D cabin view (CabinExplorer) is an
// optional layer on top: it receives the same `cabin` and calls the same `onCabinChange`, and
// never sends a seat number (the backend counts seats per cabin).

import { useState } from "react";
import { ArrowRightIcon, InfoIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "../lib/format";
import { flightRoutes } from "../lib/routes";
import { bookingQuery } from "../lib/search-params";
import type { CabinCategory, FlightDetails } from "../lib/types";
import { CabinExplorer } from "./cabin-explorer/cabin-explorer";
import { CabinTile } from "./cabin-tile";
import { DataLabel } from "./page-shell";

type CabinPickerProps = {
  flight: FlightDetails;
  adults: number;
  children: number;
  infants: number;
};

export function CabinPicker({ flight, adults, children, infants }: CabinPickerProps) {
  const t = useTranslations("Flights.details");
  const tCabins = useTranslations("Flights.cabins");
  const locale = useLocale();
  const seatsNeeded = adults + children;
  const bookable = flight.status === "SCHEDULED";

  // Start on the cheapest cabin that still has enough seats, if there is one.
  const [cabin, setCabin] = useState<CabinCategory | null>(
    () =>
      [...flight.cabins]
        .filter((item) => item.seatsRemaining >= seatsNeeded)
        .sort((a, b) => Number(a.pricePerSeat) - Number(b.pricePerSeat))[0]?.category ?? null,
  );
  // The one setter both views call (the 3D view contract in the delivery plan, section 8).
  const onCabinChange = (next: CabinCategory) => setCabin(next);
  const chosen = flight.cabins.find((item) => item.category === cabin) ?? null;

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 id="flight-cabins-title" className="text-lg font-semibold tracking-tight">
          {t("cabinsTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("travellers", { adults, children, infants })}
        </p>
      </div>

      <CabinExplorer
        cabins={flight.cabins.map((item) => ({
          category: item.category,
          pricePerSeat: item.pricePerSeat,
          disabled: !bookable || item.seatsRemaining < seatsNeeded,
        }))}
        value={cabin}
        onCabinChange={onCabinChange}
      />
      <div role="group" aria-labelledby="flight-cabins-title" className="flex flex-col gap-2">
        {flight.cabins.map((item) => (
          <CabinTile
            key={item.category}
            aria-pressed={cabin === item.category}
            category={item.category}
            pricePerSeat={item.pricePerSeat}
            seatsLeft={item.seatsRemaining}
            freeBaggageCount={item.freeBaggageCount}
            maxBagWeightKg={item.maxBagWeightKg}
            selected={cabin === item.category}
            disabled={!bookable || item.seatsRemaining < seatsNeeded}
            onClick={() => onCabinChange(item.category)}
          />
        ))}
      </div>

      {chosen ? (
        <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
          <DataLabel>{tCabins(chosen.category)}</DataLabel>
          <p className="text-end">
            <span className="font-mono text-2xl font-semibold tabular-nums">
              <span dir="ltr">{formatPrice(chosen.pricePerSeat, "USD", locale)}</span>
            </span>
            <span className="block text-xs text-muted-foreground">{t("perSeat")}</span>
          </p>
        </div>
      ) : null}

      {bookable && chosen ? (
        <Button asChild size="lg" shape="pill" className="w-full">
          <Link
            href={{
              pathname: flightRoutes.book,
              query: bookingQuery({
                tripType: "ONE_WAY",
                outbound: { flightId: flight.id, cabin: chosen.category },
                inbound: null,
                adults,
                children,
                infants,
              }),
            }}
          >
            {t("continue")}
            <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
          </Link>
        </Button>
      ) : (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {bookable ? t("noCabinFits") : t("notBookable")}
        </p>
      )}
      {bookable && chosen ? (
        <p className="text-xs text-muted-foreground">{t("nothingCharged")}</p>
      ) : null}
    </div>
  );
}
