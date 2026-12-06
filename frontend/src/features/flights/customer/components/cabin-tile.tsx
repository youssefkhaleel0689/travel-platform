// One cabin of a flight as a selectable tile: name, price per seat, seats left and the free
// baggage. Used by the search results and the flight details page. The selected cabin is
// one of the few things the design system marks in red.

import { CheckIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { formatPrice } from "../lib/format";
import type { CabinCategory } from "../lib/types";

type CabinTileProps = Omit<React.ComponentProps<"button">, "children"> & {
  category: CabinCategory;
  pricePerSeat: string;
  seatsLeft: number;
  freeBaggageCount: number;
  maxBagWeightKg: number;
  selected: boolean;
};

export function CabinTile({
  category,
  pricePerSeat,
  seatsLeft,
  freeBaggageCount,
  maxBagWeightKg,
  selected,
  className,
  ...props
}: CabinTileProps) {
  const t = useTranslations("Flights.common");
  const tCabins = useTranslations("Flights.cabins");
  const locale = useLocale();

  return (
    <button
      type="button"
      data-selected={selected}
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-lg border bg-background p-3 text-start transition-colors outline-none motion-reduce:transition-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        selected ? "border-brand ring-1 ring-brand" : "border-border enabled:hover:border-input",
        className,
      )}
      {...props}
    >
      <span className="flex items-center justify-between gap-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {tCabins(category)}
        {selected ? <CheckIcon aria-hidden="true" className="size-4 text-brand" /> : null}
      </span>
      <span className="font-mono text-lg font-semibold text-foreground tabular-nums">
        <span dir="ltr">{formatPrice(pricePerSeat, "USD", locale)}</span>
      </span>
      <span className="text-xs text-muted-foreground">{t("seatsLeft", { count: seatsLeft })}</span>
      <span className="text-xs text-muted-foreground">
        {t("freeBags", { count: freeBaggageCount, kg: maxBagWeightKg })}
      </span>
    </button>
  );
}
