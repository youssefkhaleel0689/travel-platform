"use client";

// HTL-01: the assigned hotel moderator edits their hotel's profile and photos. The page reads
// the hotel by the id in the URL; the backend checks on every save that the signed-in
// moderator is assigned to it (ACC-11) and answers HOTEL_NOT_ASSIGNED otherwise. A
// DEACTIVATED hotel (ACC-15) is shown with its state; its moderator can still edit it.

import { useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { getHotel } from "../lib/queries";
import { namesOf, useReferenceData } from "../lib/reference-data";
import { hotelProfileRoutes } from "../lib/routes";
import { DeactivatedNotice } from "./deactivated-notice";
import { HotelProfileForm } from "./hotel-profile-form";
import { HotelStatusBadge } from "./hotel-status-badge";
import { DataLabel } from "@/components/common/page-shell";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

export function HotelProfileEditor({ hotelId }: { hotelId: string }) {
  const t = useTranslations("HotelProfile.edit");
  const tForm = useTranslations("HotelProfile.form");
  const { state, setData, reload } = useLoad(hotelId, () => getHotel(hotelId));
  const reference = useReferenceData();
  const names = namesOf(reference.state.kind === "loaded" ? reference.state.data : null);
  // Changes only after "Save changes", so the form starts again from the saved values. A
  // photo upload must not reset it: the moderator may be in the middle of editing a field.
  const [formKey, setFormKey] = useState(0);

  return (
    <LoadGate state={state} returnTo={hotelProfileRoutes.edit(hotelId)} onRetry={reload}>
      {(hotel) => (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight">
                <bdi>{hotel.name}</bdi>
              </h2>
              <span className="text-muted-foreground">
                {tForm("stars", { count: hotel.starClass })} ·{" "}
                {tForm.rich("place", {
                  cityName: names.city(hotel.cityId),
                  countryName: names.country(hotel.countryId),
                  city: (chunks) => <bdi>{chunks}</bdi>,
                  country: (chunks) => <bdi>{chunks}</bdi>,
                })}
              </span>
              <HotelStatusBadge status={hotel.status} />
            </div>
            <Button asChild variant="ghost">
              <Link href={hotelProfileRoutes.operations(hotel.id)}>
                {t("operations")}
                <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>

          {hotel.status === "DEACTIVATED" ? <DeactivatedNotice /> : null}

          <Card>
            <CardHeader>
              <CardTitle>{t("detailsTitle")}</CardTitle>
              <CardDescription>{t("detailsDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <HotelProfileForm
                key={formKey}
                mode="edit"
                hotel={hotel}
                onSaved={(saved) => {
                  setData(saved);
                  setFormKey((value) => value + 1);
                }}
                onPhotosChange={setData}
              />
            </CardContent>
          </Card>

          <div>
            <DataLabel>{t("hotelId")}</DataLabel>
            <p dir="ltr" className="font-mono text-sm text-muted-foreground">
              {hotel.id}
            </p>
          </div>
        </div>
      )}
    </LoadGate>
  );
}
