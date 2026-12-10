// Reads the admin pages' URL queries. Anything malformed falls back to no filter or page 1, so
// an edited link still opens the page.

import { MODERATOR_ROLES, ROLES, STATUSES, type ModeratorRole } from "./api";
import type { AccountListQuery } from "./routes";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const MAX_PAGE = 100_000; // the backend's own limit for ?page
const SEARCH_MAX = 100;
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | undefined {
  return list.find((item) => item === value);
}

export function readAccountListQuery(params: RawSearchParams): AccountListQuery {
  const search = first(params.search)?.trim().slice(0, SEARCH_MAX) || undefined;
  const raw = first(params.page);
  const page = raw && /^\d+$/.test(raw) ? Number(raw) : 1;
  return {
    search,
    role: oneOf(ROLES, first(params.role)),
    status: oneOf(STATUSES, first(params.status)),
    page: page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

export function readNewModeratorQuery(params: RawSearchParams): {
  role?: ModeratorRole;
  providerId?: string;
} {
  const providerId = first(params.providerId);
  return {
    role: oneOf(MODERATOR_ROLES, first(params.role)),
    providerId: providerId && OBJECT_ID.test(providerId) ? providerId : undefined,
  };
}

/** A MongoDB ObjectId: 24 hexadecimal characters, the shape of every airline and hotel id. */
export function isObjectId(value: string): boolean {
  return OBJECT_ID.test(value);
}
