"use client";

// The seeded countries and cities (GEN-12) the hotel form offers: loaded once per browser
// tab and shared by both modes of the form. Ids come from the backend, never from this code.

import { useEffect, useState } from "react";
import { getAllCities, getAllCountries } from "./queries";
import type { ReferenceData } from "./types";

let cache: Promise<ReferenceData> | null = null;

export function loadReferenceData(): Promise<ReferenceData> {
  cache ??= Promise.all([getAllCountries(), getAllCities()])
    .then(([countries, cities]) => ({
      countries: [...countries].sort((a, b) => a.name.localeCompare(b.name)),
      cities: [...cities].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .catch((error: unknown) => {
      // Do not keep a failure: the next form that asks tries again.
      cache = null;
      throw error;
    });
  return cache;
}

export type ReferenceState =
  { kind: "loading" } | { kind: "error"; error: unknown } | { kind: "loaded"; data: ReferenceData };

/** The reference data, with `retry` to ask again after a failure. */
export function useReferenceData(): { state: ReferenceState; retry: () => void } {
  const [state, setState] = useState<ReferenceState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadReferenceData()
      .then((data) => active && setState({ kind: "loaded", data }))
      .catch((error: unknown) => active && setState({ kind: "error", error }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: "loading" });
    setAttempt((value) => value + 1);
  }

  return { state, retry };
}

/** Name lookups that fall back to the id, so a removed city still shows something. */
export function namesOf(data: ReferenceData | null) {
  const country = new Map(data?.countries.map((item) => [item.id, item.name]));
  const city = new Map(data?.cities.map((item) => [item.id, item.name]));
  return {
    country: (id: string) => country.get(id) ?? id,
    city: (id: string) => city.get(id) ?? id,
  };
}
