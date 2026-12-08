// One search result as a departures-board row (FLT-11, FLT-17): airline and flight number,
// the timeline, the lowest fare, and every matching cabin as a tile to choose from.

import { ChevronRightIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "../lib/format";
import type { CabinCategory, FlightSearchItem } from "../lib/types";
import { CabinTile } from "./cabin-tile";
import { FlightTimeline } from "./flight-timeline";

type FlightResultCardProps = {
  flight: FlightSearchItem;
  /** Adults plus children: a cabin with fewer free seats cannot be chosen. */
  seatsNeeded: number;
  selectedCabin: CabinCategory | null;
  onSelectCabin: (cabin: CabinCategory) => void;
  detailsHref: React.ComponentProps<typeof Link>["href"];
};

export function FlightResultCard({
  flight,
  seatsNeeded,
  selectedCabin,
  onSelectCabin,
  detailsHref,
}: FlightResultCardProps) {
  const t = useTranslations("Flights.results");
  const tCommon = useTranslations("Flights.common");
  const locale = useLocale();
  const titleId = `flight-${flight.id}-title`;

  return (
    <article
      aria-labelledby={titleId}
      data-selected={selectedCabin !== null}
      className={cn(
        "flex flex-col gap-5 rounded-xl border bg-card p-4 transition-colors motion-reduce:transition-none md:p-5",
        selectedCabin ? "border-foreground/40" : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="flex min-w-0 items-baseline gap-2 text-sm">
          <bdi className="truncate font-medium">{flight.airline.name}</bdi>
          <span dir="ltr" className="font-mono text-muted-foreground">
            {flight.flightNumber}
          </span>
        </h3>
        <Button asChild variant="link" size="sm" className="shrink-0 px-0">
          <Link href={detailsHref}>
            {t("details")}
            <ChevronRightIcon data-icon="inline-end" className="rtl:rotate-180" />
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10">
        <FlightTimeline
          className="flex-1"
          departureLocalTime={flight.departureLocalTime}
          arrivalLocalTime={flight.arrivalLocalTime}
          departureAirportId={flight.departureAirportId}
          arrivalAirportId={flight.arrivalAirportId}
          durationMinutes={flight.durationMinutes}
        />
        <div className="flex items-baseline justify-between gap-2 border-t border-border pt-4 md:flex-col md:items-end md:border-t-0 md:border-s md:ps-10 md:pt-0">
          <span className="text-xs text-muted-foreground">{t("fromPrice")}</span>
          <span className="font-mono text-2xl font-semibold tabular-nums">
            <span dir="ltr">{formatPrice(flight.lowestPrice, "USD", locale)}</span>
          </span>
          <span className="hidden text-xs text-muted-foreground md:block">
            {tCommon("perTraveller")}
          </span>
        </div>
      </div>

      <div
        role="group"
        aria-label={t("chooseCabin")}
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
      >
        {flight.cabins.map((cabin) => (
          <CabinTile
            key={cabin.category}
            category={cabin.category}
            pricePerSeat={cabin.pricePerSeat}
            seatsLeft={cabin.seatsAvailable}
            freeBaggageCount={cabin.freeBaggageCount}
            maxBagWeightKg={cabin.maxBagWeightKg}
            selected={selectedCabin === cabin.category}
            aria-pressed={selectedCabin === cabin.category}
            disabled={cabin.seatsAvailable < seatsNeeded}
            onClick={() => onSelectCabin(cabin.category)}
          />
        ))}
      </div>
    </article>
  );
}
