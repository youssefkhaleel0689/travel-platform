"use client";

// One flight of the airline: its schedule (FLT-05 edit), its cabins (FLT-04 add and edit),
// a link to its bookings (FLT-29) and the cancellation (FLT-06). Only a SCHEDULED flight can
// be changed (FLT-30); a cancelled or departed one is shown read-only.

import { useState } from "react";
import { PencilIcon, PlusIcon, UsersIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FlightStatusBadge } from "@/features/flights/customer/components/flight-status-badge";
import { DataLabel } from "@/features/flights/customer/components/page-shell";
import { formatPrice } from "@/features/flights/customer/lib/format";
import { getAllAirports } from "@/features/flights/customer/lib/queries";
import { Link } from "@/i18n/navigation";
import { hasSeatsInUse, remainingSeats } from "../lib/format";
import { getMyAirline, getMyFlight } from "../lib/queries";
import { airlineRoutes } from "../lib/routes";
import {
  CABIN_CATEGORIES,
  type Airline,
  type Airport,
  type CabinInventory,
  type Flight,
} from "../lib/types";
import { CabinDialog } from "./cabin-dialog";
import { CancelFlightCard } from "./cancel-flight-card";
import { DeactivatedNotice } from "./deactivated-notice";
import { FlightForm } from "./flight-form";
import { LocalTime } from "./local-time";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

type ManageData = { flight: Flight; airline: Airline; airports: Airport[] };

export function FlightManage({ flightId }: { flightId: string }) {
  const { state, setData, reload } = useLoad(`flight-${flightId}`, async () => {
    const [flight, airline, airports] = await Promise.all([
      getMyFlight(flightId),
      getMyAirline(),
      getAllAirports(),
    ]);
    return { flight, airline, airports } satisfies ManageData;
  });

  return (
    <LoadGate state={state} returnTo={airlineRoutes.flight(flightId)} onRetry={reload}>
      {(data) => (
        <FlightManageView data={data} onFlight={(flight) => setData({ ...data, flight })} />
      )}
    </LoadGate>
  );
}

function FlightManageView({
  data: { flight, airline, airports },
  onFlight,
}: {
  data: ManageData;
  onFlight: (flight: Flight) => void;
}) {
  const t = useTranslations("Airline.manage");
  const tCabins = useTranslations("Flights.cabins");
  const tCommon = useTranslations("Flights.common");
  const locale = useLocale();
  const [dialog, setDialog] = useState<{ open: boolean; cabin?: CabinInventory }>({
    open: false,
  });

  const zoneOf = (id: string) => airports.find((airport) => airport.id === id)?.timeZone;
  const editable = flight.status === "SCHEDULED" && airline.status === "ACTIVE";
  const freeCategories = CABIN_CATEGORIES.filter(
    (category) => !flight.cabinInventory.some((cabin) => cabin.category === category),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 dir="ltr" className="font-mono text-2xl font-semibold">
              {flight.flightNumber}
            </h2>
            <FlightStatusBadge status={flight.status} />
          </div>
          <div className="flex flex-wrap gap-8">
            <div>
              <DataLabel>{t("departure")}</DataLabel>
              <LocalTime
                localInput={flight.departureLocalInput}
                airportId={flight.departureAirportId}
                timeZone={zoneOf(flight.departureAirportId)}
                showZone
              />
            </div>
            <div>
              <DataLabel>{t("arrival")}</DataLabel>
              <LocalTime
                localInput={flight.arrivalLocalInput}
                airportId={flight.arrivalAirportId}
                timeZone={zoneOf(flight.arrivalAirportId)}
                showZone
              />
            </div>
            <div>
              <DataLabel>{t("duration")}</DataLabel>
              <p className="font-mono tabular-nums" dir="ltr">
                {tCommon("duration", {
                  hours: Math.floor(flight.durationMinutes / 60),
                  minutes: flight.durationMinutes % 60,
                })}
              </p>
            </div>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href={airlineRoutes.flightBookings(flight.id)}>
            <UsersIcon data-icon="inline-start" />
            {t("viewBookings")}
          </Link>
        </Button>
      </div>

      {airline.status === "DEACTIVATED" ? <DeactivatedNotice /> : null}
      {flight.status !== "SCHEDULED" ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t(flight.status === "CANCELLED" ? "readOnlyCancelled" : "readOnlyDeparted")}
        </p>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <CardTitle>{t("cabinsTitle")}</CardTitle>
            <CardDescription>{t("cabinsDescription")}</CardDescription>
          </div>
          {editable && freeCategories.length > 0 ? (
            <Button variant="outline" onClick={() => setDialog({ open: true })}>
              <PlusIcon data-icon="inline-start" />
              {t("addCabin")}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {flight.cabinInventory.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {editable ? t("noCabinsYet") : t("noCabins")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <caption className="sr-only">{t("cabinsTitle")}</caption>
                <thead className="border-b border-border text-xs tracking-[0.08em] text-muted-foreground uppercase">
                  <tr>
                    {(["cabin", "price", "seats", "booked", "held", "remaining", "baggage"] as const).map(
                      (column) => (
                        <th key={column} scope="col" className="px-3 py-2 text-start font-semibold">
                          {t(`columns.${column}`)}
                        </th>
                      ),
                    )}
                    <th scope="col" className="px-3 py-2">
                      <span className="sr-only">{t("columns.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {flight.cabinInventory.map((cabin) => (
                    <tr key={cabin.category} className="border-b border-border last:border-b-0">
                      <th scope="row" className="px-3 py-3 text-start font-medium">
                        {tCabins(cabin.category)}
                      </th>
                      <td dir="ltr" className="px-3 py-3 text-start font-mono tabular-nums">
                        {formatPrice(cabin.price, "USD", locale)}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums">{cabin.totalSeats}</td>
                      <td className="px-3 py-3 font-mono tabular-nums">{cabin.bookedSeats}</td>
                      <td className="px-3 py-3 font-mono tabular-nums">{cabin.heldSeats}</td>
                      <td className="px-3 py-3 font-mono tabular-nums">{remainingSeats(cabin)}</td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {tCommon("freeBags", {
                          count: cabin.freeBaggageCount,
                          kg: cabin.maxBagWeightKg,
                        })}
                      </td>
                      <td className="px-3 py-3 text-end">
                        {editable ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDialog({ open: true, cabin })}
                            aria-label={t("editCabin", { cabin: tCabins(cabin.category) })}
                          >
                            <PencilIcon data-icon="inline-start" />
                            {t("edit")}
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {editable ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("scheduleTitle")}</CardTitle>
            <CardDescription>{t("scheduleDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <FlightForm
              key={flight.updatedAt}
              mode="edit"
              flight={flight}
              airports={airports}
              airportsLocked={hasSeatsInUse(flight.cabinInventory)}
              onSaved={onFlight}
            />
          </CardContent>
        </Card>
      ) : null}

      {editable ? (
        <CancelFlightCard flight={flight} onCancelled={(result) => onFlight(result.flight)} />
      ) : null}

      <CabinDialog
        flight={flight}
        cabin={dialog.cabin}
        freeCategories={freeCategories}
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        onSaved={onFlight}
      />
    </div>
  );
}
