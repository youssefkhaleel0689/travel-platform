"use client";

// FLT-08 and FLT-09: the airline's extra-baggage rules and cancellation refund tiers. Both
// forms start from GET /api/my-airline/policy and each saves its own part. A DEACTIVATED
// airline cannot change its policy (ACC-15), so the forms are read-only then.

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMyAirline, getMyPolicy } from "../lib/queries";
import { airlineRoutes } from "../lib/routes";
import type { Airline, AirlinePolicy } from "../lib/types";
import { BaggagePolicyForm } from "./baggage-policy-form";
import { CancellationTiersForm } from "./cancellation-tiers-form";
import { DeactivatedNotice } from "./deactivated-notice";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

type PolicyData = { airline: Airline; policy: AirlinePolicy };

async function loadPolicy(): Promise<PolicyData> {
  const [airline, policy] = await Promise.all([getMyAirline(), getMyPolicy()]);
  return { airline, policy };
}

export function AirlinePolicies() {
  const t = useTranslations("Airline.policies");
  const { state, setData, reload } = useLoad("my-policy", loadPolicy);

  return (
    <LoadGate state={state} returnTo={airlineRoutes.policies} onRetry={reload}>
      {({ airline, policy }) => {
        const readOnly = airline.status === "DEACTIVATED";
        const onSaved = (saved: AirlinePolicy) => setData({ airline, policy: saved });
        return (
          <div className="flex flex-col gap-6">
            {readOnly ? <DeactivatedNotice /> : null}
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>{t("baggageTitle")}</CardTitle>
                  <CardDescription>{t("baggageDescription")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <BaggagePolicyForm
                    key={`baggage-${policy.version}`}
                    airlineId={airline.id}
                    policy={policy}
                    disabled={readOnly}
                    onSaved={onSaved}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>{t("tiersTitle")}</CardTitle>
                  <CardDescription>{t("tiersDescription")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <CancellationTiersForm
                    key={`tiers-${policy.version}`}
                    airlineId={airline.id}
                    policy={policy}
                    disabled={readOnly}
                    onSaved={onSaved}
                  />
                </CardContent>
              </Card>
            </div>
          </div>
        );
      }}
    </LoadGate>
  );
}
