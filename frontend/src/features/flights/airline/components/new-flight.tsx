"use client";

// FLT-03: create a flight, then go to it to add its cabins (FLT-04).

import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAllAirports } from "@/features/flights/customer/lib/queries";
import { useRouter } from "@/i18n/navigation";
import { getMyAirline } from "../lib/queries";
import { airlineRoutes } from "../lib/routes";
import type { Airline, Airport } from "../lib/types";
import { DeactivatedNotice } from "./deactivated-notice";
import { FlightForm } from "./flight-form";
import { LoadGate } from "./states";
import { useLoad } from "./use-load";

async function load(): Promise<{ airline: Airline; airports: Airport[] }> {
  const [airline, airports] = await Promise.all([getMyAirline(), getAllAirports()]);
  return { airline, airports };
}

export function NewFlight() {
  const t = useTranslations("Airline.newFlight");
  const router = useRouter();
  const { state, reload } = useLoad("new-flight", load);

  return (
    <LoadGate state={state} returnTo={airlineRoutes.newFlight} onRetry={reload}>
      {({ airline, airports }) =>
        airline.status === "DEACTIVATED" ? (
          <DeactivatedNotice />
        ) : (
          <Card className="max-w-3xl">
            <CardHeader>
              <CardTitle>{t("formTitle")}</CardTitle>
              <CardDescription>{t("formDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <FlightForm
                mode="create"
                airports={airports}
                onSaved={(flight) => router.push(airlineRoutes.flight(flight.id))}
              />
            </CardContent>
          </Card>
        )
      }
    </LoadGate>
  );
}
