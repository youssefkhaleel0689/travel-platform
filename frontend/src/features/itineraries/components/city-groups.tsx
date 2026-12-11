"use client";

// ITN-09: consecutive days in the same city, with their day count and, when totals are
// loaded, their subtotal. ITN-25: each city group links to hotel search in that city, with
// check-in on its first day and check-out the day after its last day.

import { BedDoubleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { addDays } from "../lib/format";
import { hotelSearchHref } from "../lib/routes";
import type { BudgetSummary, City, CityGroup } from "../lib/types";
import { DateText, Money } from "./bits";

type CityGroupsPanelProps = {
  groups: CityGroup[];
  cities: City[];
  cityName: (id: string) => string;
  summary?: BudgetSummary;
  /** Show the "Find hotels" links (the owner's planner). */
  withHotels: boolean;
};

export function CityGroupsPanel({ groups, cities, cityName, summary, withHotels }: CityGroupsPanelProps) {
  const t = useTranslations("Itineraries.cityGroups");
  if (groups.length === 0) return null;

  return (
    <section aria-labelledby="city-groups-heading" className="flex flex-col gap-4 rounded-xl border border-border p-5">
      <div className="flex flex-col gap-1">
        <h2 id="city-groups-heading" className="text-lg font-semibold tracking-tight">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <ol className="flex flex-col divide-y divide-border">
        {groups.map((group) => {
          const subtotal = summary?.byCityGroup.find(
            (item) => item.fromDay === group.fromDay && item.city === group.city,
          );
          const countryId = cities.find((city) => city.id === group.city)?.countryId;
          return (
            <li key={`${group.city}-${group.fromDay}`} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-medium">{cityName(group.city)}</p>
                {subtotal && summary ? (
                  <Money amount={subtotal.total} currency={summary.currency} className="text-sm" />
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                {group.fromDay === group.toDay
                  ? t("oneDay", { day: group.fromDay })
                  : t("dayRange", { from: group.fromDay, to: group.toDay })}
                {" · "}
                {t("dayCount", { count: group.dayCount })}
                {" · "}
                <DateText date={group.startDate} options={{ day: "numeric", month: "short" }} />
                {group.endDate !== group.startDate ? (
                  <>
                    {" – "}
                    <DateText date={group.endDate} options={{ day: "numeric", month: "short" }} />
                  </>
                ) : null}
              </p>
              {withHotels ? (
                <Button asChild variant="outline" size="sm" className="w-fit">
                  <Link
                    href={hotelSearchHref({
                      cityId: group.city,
                      countryId,
                      checkInDate: group.startDate,
                      checkOutDate: addDays(group.endDate, 1),
                    })}
                  >
                    <BedDoubleIcon data-icon="inline-start" />
                    {t("findHotels", { city: cityName(group.city) })}
                  </Link>
                </Button>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
