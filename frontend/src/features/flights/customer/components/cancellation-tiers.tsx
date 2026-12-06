// The airline's refund tiers (FLT-09) as a short table: "30 days or more before departure:
// 90%". The last row covers the time after the smallest threshold, when nothing is refunded.
// Used on the flight details page and on a booking. No "use client": the hook is not async.

import { useTranslations } from "next-intl";
import type { CancellationTier } from "../lib/types";

export function CancellationTiers({ tiers }: { tiers: CancellationTier[] }) {
  const t = useTranslations("Flights.details");
  if (tiers.length === 0) {
    return <p className="text-sm">{t("noRefunds")}</p>;
  }
  // The API sends the highest threshold first.
  const lastDays = tiers[tiers.length - 1].daysBeforeDeparture;

  return (
    <dl className="flex flex-col text-sm">
      {tiers.map((tier) => (
        <div
          key={tier.daysBeforeDeparture}
          className="flex items-baseline justify-between gap-4 border-b border-border py-2"
        >
          <dt className="text-muted-foreground">
            {t("tierAtLeast", { days: tier.daysBeforeDeparture })}
          </dt>
          <dd className="font-mono tabular-nums">
            <span dir="ltr">{tier.refundPercentage}%</span>
          </dd>
        </div>
      ))}
      {lastDays > 0 ? (
        <div className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-muted-foreground">{t("tierLater", { days: lastDays })}</dt>
          <dd className="font-mono tabular-nums">
            <span dir="ltr">0%</span>
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
