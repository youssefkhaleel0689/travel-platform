"use client";

// HTL-01: an admin creates a hotel profile with the shared form. The hotel starts ACTIVE and
// without photos: the backend lets only the hotel's moderator upload them (GEN-08). The
// moderator is linked to the hotel afterwards by the admin (ACC-13, Taher).

import { useState } from "react";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { namesOf, useReferenceData } from "../lib/reference-data";
import type { Hotel } from "../lib/types";
import { HotelProfileForm } from "./hotel-profile-form";
import { DataLabel } from "@/components/common/page-shell";

export function AdminNewHotel() {
  const t = useTranslations("HotelProfile.adminNew");
  const tForm = useTranslations("HotelProfile.form");
  const reference = useReferenceData();
  const names = namesOf(reference.state.kind === "loaded" ? reference.state.data : null);
  const [created, setCreated] = useState<Hotel | null>(null);
  // A new key empties the form for the next hotel.
  const [formKey, setFormKey] = useState(0);

  if (!created) {
    return (
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("formTitle")}</CardTitle>
          <CardDescription>{t("formDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <HotelProfileForm key={formKey} mode="create" onSaved={setCreated} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckIcon aria-hidden="true" className="size-5 text-success" />
          <span>
            {t.rich("createdTitle", { name: created.name, bdi: (chunks) => <bdi>{chunks}</bdi> })}
          </span>
        </CardTitle>
        <CardDescription>{t("createdDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <DataLabel>{t("location")}</DataLabel>
            <p>
              {tForm.rich("place", {
                cityName: names.city(created.cityId),
                countryName: names.country(created.countryId),
                city: (chunks) => <bdi>{chunks}</bdi>,
                country: (chunks) => <bdi>{chunks}</bdi>,
              })}
            </p>
          </div>
          <div>
            <DataLabel>{t("starClass")}</DataLabel>
            <p>{tForm("stars", { count: created.starClass })}</p>
          </div>
          <div>
            <DataLabel>{t("hotelId")}</DataLabel>
            <p dir="ltr" className="font-mono text-sm break-all">
              {created.id}
            </p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{t("nextStep")}</p>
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
