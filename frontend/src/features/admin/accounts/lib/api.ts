// Calls of the admin account pages (ACC-07a, ACC-13, ACC-14, ACC-15, ACC-16). Admin only, on the
// account in the cookie, so these run in the browser (Client Components).

import { apiFetch, toQuery, type Page } from "@/lib/api";

export const ROLES = ["USER", "ADMIN", "AIRLINE_MODERATOR", "HOTEL_MODERATOR"] as const;
export type Role = (typeof ROLES)[number];

export const STATUSES = ["ACTIVE", "SUSPENDED", "DEACTIVATED"] as const;
export type AccountStatus = (typeof STATUSES)[number];

export const MODERATOR_ROLES = ["AIRLINE_MODERATOR", "HOTEL_MODERATOR"] as const;
export type ModeratorRole = (typeof MODERATOR_ROLES)[number];

export const PROVIDER_TYPES = ["airline", "hotel"] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number];

/** AdminAccountDto */
export type AdminAccount = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  createdAt: string;
  mustChangePassword: boolean;
  suspendedAt?: string | null;
  deactivatedAt?: string | null;
};

export type AccountFilters = {
  search?: string;
  role?: Role;
  status?: AccountStatus;
  page: number;
};

/** GET /api/admin/accounts (ACC-14): search by name or email, filter by role and status. */
export function getAccounts(filters: AccountFilters) {
  return apiFetch<Page<AdminAccount>>(`/api/admin/accounts${toQuery(filters)}`);
}

/** PATCH /api/admin/accounts/:id/suspend (ACC-16): ends the account's sessions, notifies it. */
export function suspendAccount(id: string) {
  return apiFetch<AdminAccount>(`/api/admin/accounts/${encodeURIComponent(id)}/suspend`, {
    method: "PATCH",
  });
}

/** PATCH /api/admin/accounts/:id/reactivate (ACC-16): also clears a login lockout. */
export function reactivateAccount(id: string) {
  return apiFetch<AdminAccount>(`/api/admin/accounts/${encodeURIComponent(id)}/reactivate`, {
    method: "PATCH",
  });
}

/** TemporaryPasswordDto: the password is in this answer once and nowhere else. */
export type TemporaryPassword = {
  userId: string;
  email: string;
  temporaryPassword: string;
  message: string;
};

/** POST /api/admin/users/:id/reset-password (ACC-07a). */
export function resetPassword(id: string) {
  return apiFetch<TemporaryPassword>(`/api/admin/users/${encodeURIComponent(id)}/reset-password`, {
    method: "POST",
  });
}

export type NewModerator = {
  name: string;
  email: string;
  role: ModeratorRole;
  /** The airline or hotel id; sent as airlineId or hotelId to match the role. */
  providerId: string;
  /** Optional: leave it out and the backend generates one. */
  password?: string;
};

/** ModeratorCreatedDto */
export type ModeratorCreated = {
  account: AdminAccount;
  providerId: string;
  temporaryPassword: string;
  message: string;
};

/** POST /api/admin/moderators (ACC-13): a moderator linked to exactly one airline or hotel. */
export function createModerator({ providerId, password, ...rest }: NewModerator) {
  const body = {
    ...rest,
    ...(rest.role === "AIRLINE_MODERATOR" ? { airlineId: providerId } : { hotelId: providerId }),
    ...(password ? { password } : {}),
  };
  return apiFetch<ModeratorCreated>("/api/admin/moderators", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** AdminProviderStatusDto */
export type ProviderStatus = {
  type: ProviderType;
  id: string;
  name: string;
  status: "ACTIVE" | "DEACTIVATED";
  deactivatedAt: string | null;
  /** How many moderators and travellers with upcoming bookings were notified. */
  notifiedUsers: number;
};

/** PATCH /api/admin/providers/:type/:id/deactivate or /reactivate (ACC-15). */
export function setProviderActive(type: ProviderType, id: string, active: boolean) {
  const action = active ? "reactivate" : "deactivate";
  return apiFetch<ProviderStatus>(
    `/api/admin/providers/${type}/${encodeURIComponent(id)}/${action}`,
    { method: "PATCH" },
  );
}

/** GET /api/auth/me: the signed-in admin's own id, whose row gets no actions. */
export async function getOwnAccountId(): Promise<string> {
  const me = await apiFetch<{ id: string }>("/api/auth/me");
  return me.id;
}
