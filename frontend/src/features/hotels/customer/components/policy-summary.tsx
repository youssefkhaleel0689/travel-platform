// Check-in and check-out times and the cancellation refund tiers, as a hotel set them: on the
// details page (the current policy), the booking page (the policy the hold will snapshot) and a
// booking (the snapshot taken at booking time). No "use client" and no async hook, so it
// renders on either side.

import { useTranslations } from "next-intl";
import { DataLabel } from "@/components/common/page-shell";
import type { HotelPolicyTier } from "../lib/types";

type PolicySummaryProps = {
  checkInTime: string;
  checkOutTime: string;
  /** Largest daysBeforeCheckIn first, as the API sorts them. */
  tiers: HotelPolicyTier[];
  /** The hotel has set no policy: the API's defaults (or a snapshot of version 0). */
  isDefault: boolean;
};

export function PolicySummary({ checkInTime, checkOutTime, tiers, isDefault }: PolicySummaryProps) {
  const t = useTranslations("Hotels.details");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <dl className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <dt>
              <DataLabel>{t("checkInFrom")}</DataLabel>
            </dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">
              <span dir="ltr">{checkInTime}</span>
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt>
              <DataLabel>{t("checkOutUntil")}</DataLabel>
            </dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">
              <span dir="ltr">{checkOutTime}</span>
            </dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">{t("localTime")}</p>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-6">
        <DataLabel>{t("cancellationTitle")}</DataLabel>
        {isDefault ? (
          <p className="text-sm">{t("defaultPolicy")}</p>
        ) : (
          <RefundTiers tiers={tiers} />
        )}
      </div>
    </div>
  );
}

/**
 * The tiers as a table: "30 days or more before check-in: 100%". The last row covers the time
 * after the smallest threshold, when nothing is refunded.
 */
function RefundTiers({ tiers }: { tiers: HotelPolicyTier[] }) {
  const t = useTranslations("Hotels.details");

  if (tiers.length === 0) return <p className="text-sm">{t("noRefunds")}</p>;
  const lastDays = tiers[tiers.length - 1].daysBeforeCheckIn;

  return (
    <table className="w-full text-sm">
      <thead className="sr-only">
        <tr>
          <th scope="col">{t("whenYouCancel")}</th>
          <th scope="col">{t("refund")}</th>
        </tr>
      </thead>
      <tbody>
        {tiers.map((tier) => (
          <tr key={tier.daysBeforeCheckIn} className="border-b border-border">
            <th scope="row" className="py-2 text-start font-normal text-muted-foreground">
              {t("tierAtLeast", { days: tier.daysBeforeCheckIn })}
            </th>
            <td className="py-2 text-end font-mono tabular-nums">
              <span dir="ltr">{tier.refundPercentage}%</span>
            </td>
          </tr>
        ))}
        {/* 0% after the last tier: pickRefundPercentage (backend/src/common/money.ts) returns 0 when no tier applies. */}
        {lastDays > 0 ? (
          <tr>
            <th scope="row" className="py-2 text-start font-normal text-muted-foreground">
              {t("tierLater", { days: lastDays })}
            </th>
            <td className="py-2 text-end font-mono tabular-nums">
              <span dir="ltr">0%</span>
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}
