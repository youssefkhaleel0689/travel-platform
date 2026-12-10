// Check-in and check-out times and the cancellation refund tiers (HTL-02), as the hotel set
// them. When the hotel has no policy yet the API sends the defaults (isDefault, no tiers): the
// page says so, says a cancellation is then not refunded (pickRefundPercentage in
// backend/src/common/money.ts returns 0 when no tier applies) and shows the default times.
// The times and tiers themselves are PolicySummary, shared with the booking pages.

import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/common/state-panels";
import type { Settled } from "@/lib/api";
import { errorCodeOf } from "../lib/errors";
import type { HotelPolicy } from "../lib/types";
import { PolicySummary } from "./policy-summary";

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
      <PolicySummary
        checkInTime={checkInTime}
        checkOutTime={checkOutTime}
        tiers={cancellationTiers}
        isDefault={isDefault === true}
      />
    </section>
  );
}
