// The URL contract of the public search page (ITN-20): the same names as
// GET /api/itineraries/public/search, so a search can be bookmarked and shared.
// Anything malformed is dropped; the backend still validates.

import type { PublicSearch } from "./queries";

/** What Next.js passes to a page as `searchParams` once awaited. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function pageOf(raw: RawSearchParams): number {
  return Math.max(1, Math.floor(Number(first(raw.page))) || 1);
}

function days(value: string): number | undefined {
  const number = Number(value);
  return value && Number.isInteger(number) && number >= 1 && number <= 60 ? number : undefined;
}

const SLUG = /^[a-z0-9_-]{1,40}$/i;

export function parsePublicSearch(raw: RawSearchParams): PublicSearch {
  const q = first(raw.q).trim().slice(0, 100);
  const country = first(raw.country).trim().toUpperCase();
  const city = first(raw.city).trim().toLowerCase();
  return {
    page: pageOf(raw),
    q: q || undefined,
    country: /^[A-Z]{2}$/.test(country) ? country : undefined,
    city: SLUG.test(city) ? city : undefined,
    minDays: days(first(raw.minDays)),
    maxDays: days(first(raw.maxDays)),
  };
}

/** The query of a search, without empty values (page 1 is the default). */
export function searchQuery(search: PublicSearch): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined || value === "" || (key === "page" && value === 1)) continue;
    query[key] = String(value);
  }
  return query;
}
