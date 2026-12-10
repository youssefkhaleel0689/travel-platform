// Reads the center's URL query: ?filter=unread&page=2. Anything malformed falls back to the
// first page of everything, so an edited link still opens the center.

import type { NotificationFilter } from "../lib/types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const MAX_PAGE = 100_000; // the backend's own limit for ?page

export function readNotificationsQuery(params: RawSearchParams): {
  filter: NotificationFilter;
  page: number;
} {
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;
  const filter: NotificationFilter = first(params.filter) === "unread" ? "unread" : "all";
  const raw = first(params.page);
  const page = raw && /^\d+$/.test(raw) ? Number(raw) : 1;
  return { filter, page: page >= 1 && page <= MAX_PAGE ? page : 1 };
}
