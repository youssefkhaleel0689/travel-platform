// The analytics page keeps its range in the URL, so a view can be shared or reloaded:
// /admin/analytics?from=2026-11-01&to=2026-11-30&type=HOTEL&page=2. The backend needs both
// days; without them the page shows the last 30 days (UTC, today included). Anything malformed
// is dropped rather than sent, so an edited link still opens the page.

import { BOOKING_TYPES, type BookingType } from "./api";

export const ADMIN_ANALYTICS_PATH = "/admin/analytics";
export const DEFAULT_DAYS = 30;
/** GEN-05: lists longer than 10 rows come in pages of 10. */
export const PAGE_SIZE = 10;

export type RawSearchParams = Record<string, string | string[] | undefined>;

export type AnalyticsView = {
  from: string;
  to: string;
  type?: BookingType;
  page: number;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_PAGE = 100_000;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** A real calendar day in YYYY-MM-DD form (rejects 2026-02-30). */
export function isDay(value: string | undefined): value is string {
  if (!value || !DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** The UTC day `days` before `day` (YYYY-MM-DD). */
export function daysBefore(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The view in the URL. `today` (a UTC day) fills in a missing range: the last 30 days. A range
 * with only one valid end keeps it and fills in the other side, so it never turns backwards.
 */
export function readAnalyticsView(params: RawSearchParams, today: string): AnalyticsView {
  const rawFrom = first(params.from);
  const rawTo = first(params.to);
  const to = isDay(rawTo) ? rawTo : isDay(rawFrom) && rawFrom > today ? rawFrom : today;
  const from = isDay(rawFrom) ? rawFrom : daysBefore(to, DEFAULT_DAYS - 1);
  const rawType = first(params.type);
  const rawPage = first(params.page);
  const page = rawPage && /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  return {
    from,
    to,
    type: BOOKING_TYPES.find((value) => value === rawType),
    page: page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

/** The dashboard for this view; page 1 and "any type" stay out of the URL. */
export function analyticsHref(view: AnalyticsView) {
  const query: Record<string, string> = { from: view.from, to: view.to };
  if (view.type) query.type = view.type;
  if (view.page > 1) query.page = String(view.page);
  return { pathname: ADMIN_ANALYTICS_PATH, query };
}

/** C2's sign-in page (ACC-10), coming back to `returnTo` afterwards. */
export function signInHref(returnTo: string) {
  return { pathname: "/login", query: { returnTo } };
}
