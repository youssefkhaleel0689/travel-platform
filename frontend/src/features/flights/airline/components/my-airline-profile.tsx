"use client";

// FLT-01: the moderator's airline profile and logo. A DEACTIVATED airline (ACC-15) is
// shown with its state; the backend still lets its moderator edit the profile and logo.

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataLabel } from "@/features/flights/customer/components/page-shell";
import { getMyAirline } from "../lib/queries";
import { airlineRoutes } from "../lib/routes";
import { AirlineLogoField } from "./airline-logo-field";
import { AirlineProfileForm } from "./airline-profile-form";
import { AirlineStatusBadge } from "./airline-status-badge";
import { DeactivatedNotice } from "./deactivated-notice";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

export function MyAirlineProfile() {
  const t = useTranslations("Airline.profile");
  const { state, setData, reload } = useLoad("my-airline", getMyAirline);

  return (
    <LoadGate state={state} returnTo={airlineRoutes.profile} onRetry={reload}>
      {(airline) => (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">
              <bdi>{airline.name}</bdi>
            </h2>
            <span dir="ltr" className="font-mono text-muted-foreground">
              {airline.iataCode}
              {airline.icaoCode ? ` · ${airline.icaoCode}` : ""}
            </span>
            <AirlineStatusBadge status={airline.status} />
          </div>

          {airline.status === "DEACTIVATED" ? <DeactivatedNotice /> : null}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>{t("detailsTitle")}</CardTitle>
                <CardDescription>{t("detailsDescription")}</CardDescription>
              </CardHeader>
              <CardContent>
                {/* key: the form starts again from the saved values after a save. */}
                <AirlineProfileForm
                  key={airline.updatedAt}
                  mode="edit"
                  airline={airline}
                  onSaved={setData}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("logoTitle")}</CardTitle>
                <CardDescription>{t("logoDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <AirlineLogoField
                  airline={airline}
                  onChange={(logo) => setData({ ...airline, logo })}
                />
                <div>
                  <DataLabel>{t("airlineId")}</DataLabel>
                  <p dir="ltr" className="font-mono text-sm text-muted-foreground">
                    {airline.id}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </LoadGate>
  );
}
