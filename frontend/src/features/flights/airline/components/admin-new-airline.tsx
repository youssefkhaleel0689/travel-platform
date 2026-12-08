"use client";

// FLT-01: an admin creates an airline profile with the shared form, then can add its logo
// (GEN-08). The moderator is linked to the airline later by the admin (ACC-13, Taher).

import { useState } from "react";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataLabel } from "@/features/flights/customer/components/page-shell";
import type { Airline } from "../lib/types";
import { AirlineLogoField } from "./airline-logo-field";
import { AirlineProfileForm } from "./airline-profile-form";

export function AdminNewAirline() {
  const t = useTranslations("Airline.adminNew");
  const [created, setCreated] = useState<Airline | null>(null);
  // A new key empties the form for the next airline.
  const [formKey, setFormKey] = useState(0);

  if (!created) {
    return (
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t("formTitle")}</CardTitle>
          <CardDescription>{t("formDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <AirlineProfileForm key={formKey} mode="create" onSaved={setCreated} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckIcon aria-hidden="true" className="size-5 text-success" />
          {t("createdTitle", { name: created.name })}
        </CardTitle>
        <CardDescription>{t("createdDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <DataLabel>{t("iataCode")}</DataLabel>
            <p dir="ltr" className="font-mono">
              {created.iataCode}
            </p>
          </div>
          <div>
            <DataLabel>{t("icaoCode")}</DataLabel>
            <p dir="ltr" className="font-mono">
              {created.icaoCode ?? "—"}
            </p>
          </div>
          <div>
            <DataLabel>{t("airlineId")}</DataLabel>
            <p dir="ltr" className="font-mono text-sm break-all">
              {created.id}
            </p>
          </div>
        </div>
        <AirlineLogoField
          airline={created}
          onChange={(logo) => setCreated({ ...created, logo })}
        />
        <div>
          <Button
            variant="outline"
            onClick={() => {
              setCreated(null);
              setFormKey((value) => value + 1);
            }}
          >
            <PlusIcon data-icon="inline-start" />
            {t("another")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
