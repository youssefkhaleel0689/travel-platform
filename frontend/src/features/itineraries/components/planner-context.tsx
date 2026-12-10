"use client";

// What every editing control of the planner needs: the itinerary, the seeded reference
// data, the default currency, and two ways to refresh after a change (`apply` when the
// answer is the whole itinerary, `reload` when it is only the changed item).

import { createContext, useContext } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { errorCodeOf } from "../lib/errors";
import type { Itinerary, ReferenceData } from "../lib/types";

export type PlannerContextValue = {
  itinerary: Itinerary;
  reference: ReferenceData;
  /** Preselected in new costs: the traveller's preferred currency, else the first country's. */
  defaultCurrency: string;
  apply: (next: Itinerary) => void;
  reload: () => Promise<void>;
};

const PlannerContext = createContext<PlannerContextValue | null>(null);

export const PlannerProvider = PlannerContext.Provider;

export function usePlanner(): PlannerContextValue {
  const value = useContext(PlannerContext);
  if (!value) throw new Error("usePlanner() is only available inside the itinerary planner");
  return value;
}

/** Cities a day can be in: the seeded cities of the itinerary's countries (all if none match). */
export function useTripCities() {
  const { itinerary, reference } = usePlanner();
  const inTrip = reference.cities.filter((city) => itinerary.countries.includes(city.countryId));
  return inTrip.length > 0 ? inTrip : reference.cities;
}

/** Shows a failed action as a toast: what failed, and why in the visitor's language. */
export function useFailureToast() {
  const tErrors = useTranslations("Itineraries.errors");
  return (title: string, error: unknown) => {
    toast.error(title, { description: tErrors(errorCodeOf(error)) });
  };
}
