// Check-in and check-out times and the cancellation refund tiers (HTL-02), as the hotel set
// them. When the hotel has no policy yet the API sends the defaults (isDefault, no tiers): the
// page says so, says a cancellation is then not refunded (pickRefundPercentage in
// backend/src/common/money.ts returns 0 when no tier applies) and shows the default times.

import { getTranslations } from "next-intl/server";
import { DataLabel } from "@/components/common/page-shell";
import { ErrorState } from "@/components/common/state-panels";
import type { Settled } from "@/lib/api";
import { errorCodeOf } from "../lib/errors";
import type { HotelPolicy, HotelPolicyTier } from "../lib/types";

type HotelPoliciesProps = {
  /** Started by the page with the other requests; awaited here, behind its own Suspense. */
  policy: Promise<Settled<HotelPolicy>>;
};

export async function HotelPolicies({ policy }: HotelPoliciesProps) {
  const [result, t] = await Promise.all([policy, getTranslations("Hotels")]);

  if (!result.ok) {
    return (
      <ErrorState
        title={t("states.errorTitle")}
        description={t(`errors.${errorCodeOf(result.error)}`)}
      />
    );
  }

  const { checkInTime, checkOutTime, cancellationTiers, isDefault } = result.value;

  return (
    <section
      aria-labelledby="hotel-policy-title"
      className="flex flex-col gap-6 rounded-xl border border-border bg-card p-5 md:p-6"
    >
      <h2 id="hotel-policy-title" className="text-lg font-semibold tracking-tight">
        {t("details.policyTitle")}
      </h2>

      <div className="flex flex-col gap-3">
        <dl className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <dt>
              <DataLabel>{t("details.checkInFrom")}</DataLabel>
            </dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">
              <span dir="ltr">{checkInTime}</span>
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt>
              <DataLabel>{t("details.checkOutUntil")}</DataLabel>
            </dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">
              <span dir="ltr">{checkOutTime}</span>
            </dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">{t("details.localTime")}</p>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-6">
        <DataLabel>{t("details.cancellationTitle")}</DataLabel>
        {isDefault ? (
          <p className="text-sm">{t("details.defaultPolicy")}</p>
        ) : (
          <RefundTiers tiers={cancellationTiers} />
        )}
      </div>
    </section>
  );
}

/**
 * The tiers as the API sorts them (largest daysBeforeCheckIn first): "30 days or more before
 * check-in: 100%". The last row covers the time after the smallest threshold, when nothing
 * is refunded, like the flight pages' CancellationTiers.
 */
async function RefundTiers({ tiers }: { tiers: HotelPolicyTier[] }) {
  const t = await getTranslations("Hotels.details");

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
