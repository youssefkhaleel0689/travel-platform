"use client";

// Seeded reference data (countries, cities, currencies, airports): loaded once per browser
// tab, every page of each list (the API pages at 10), and shared by every itinerary page.

import { useEffect, useState } from "react";
import { apiFetch, toQuery } from "./api";
import type { Airport, City, Country, Currency, Page, ReferenceData } from "./types";

async function getAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page += 1) {
    const answer = await apiFetch<Page<T>>(`${path}${toQuery({ page })}`);
    items.push(...answer.items);
    if (!answer.meta.hasNextPage) return items;
  }
}

let cache: Promise<ReferenceData> | null = null;

export function loadReferenceData(): Promise<ReferenceData> {
  cache ??= Promise.all([
    getAll<Country>("/api/countries"),
    getAll<City>("/api/cities"),
    getAll<Currency>("/api/currencies"),
    getAll<Airport>("/api/airports"),
  ])
    .then(([countries, cities, currencies, airports]) => ({
      countries: [...countries].sort((a, b) => a.name.localeCompare(b.name)),
      cities: [...cities].sort((a, b) => a.name.localeCompare(b.name)),
      currencies,
      airports,
    }))
    .catch((error: unknown) => {
      // Do not keep a failure: the next page that asks tries again.
      cache = null;
      throw error;
    });
  return cache;
}

export type ReferenceState =
  | { kind: "loading" }
  | { kind: "error"; error: unknown }
  | { kind: "loaded"; data: ReferenceData };

export function useReferenceData(): ReferenceState {
  const [state, setState] = useState<ReferenceState>({ kind: "loading" });
  useEffect(() => {
    let active = true;
    loadReferenceData()
      .then((data) => active && setState({ kind: "loaded", data }))
      .catch((error: unknown) => active && setState({ kind: "error", error }));
    return () => {
      active = false;
    };
  }, []);
  return state;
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
