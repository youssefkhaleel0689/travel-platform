// Routes of the admin account pages, without the locale prefix: next-intl's Link and router add
// it. The shell's own links stay in src/lib/navigation.ts.

import type { AccountStatus, ModeratorRole, Role } from "./api";

export const adminAccountRoutes = {
  /** Every account, searchable and filterable (ACC-14, ACC-16, ACC-07a). */
  accounts: "/admin/accounts",
  /** Create a moderator for one airline or hotel (ACC-13). */
  newModerator: "/admin/accounts/new-moderator",
  /** Deactivate or reactivate an airline or hotel (ACC-15). */
  providers: "/admin/providers",
} as const;

export type AccountListQuery = {
  search?: string;
  role?: Role;
  status?: AccountStatus;
  page: number;
};

/** The account list with its filters in the URL, so a filtered page can be shared or reloaded. */
export function accountsHref({ search, role, status, page }: AccountListQuery) {
  const query: Record<string, string> = {};
  if (search) query.search = search;
  if (role) query.role = role;
  if (status) query.status = status;
  if (page > 1) query.page = String(page);
  return { pathname: adminAccountRoutes.accounts, query };
}

/**
 * The moderator form, prefilled. Other pages may link here after creating an airline or a
 * hotel: /admin/accounts/new-moderator?role=HOTEL_MODERATOR&providerId=<hotel id>.
 */
export function newModeratorHref(role?: ModeratorRole, providerId?: string) {
  const query: Record<string, string> = {};
  if (role) query.role = role;
  if (providerId) query.providerId = providerId;
  return { pathname: adminAccountRoutes.newModerator, query };
}

/** C2's sign-in page (ACC-10), coming back to `returnTo` afterwards: same contract as flights. */
export function signInHref(returnTo: string) {
  return { pathname: "/login", query: { returnTo } };
}
