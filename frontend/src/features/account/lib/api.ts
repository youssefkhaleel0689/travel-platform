// Calls of the account pages (ACC-08, ACC-09, ACC-12). Every route works on the account in the
// cookie, so these run in the browser (Client Components).

import { apiFetch, toQuery, type Page } from "@/lib/api";

export type Role = "USER" | "ADMIN" | "AIRLINE_MODERATOR" | "HOTEL_MODERATOR";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

/** UserResponseDto */
export type Profile = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  preferredCurrency: string | null;
  role: Role;
  status: AccountStatus;
  mustChangePassword: boolean;
  /** Registration date. */
  createdAt: string;
};

/** UpdateProfileDto: only what changed; null clears phone or currency. */
export type ProfileChanges = {
  name?: string;
  phone?: string | null;
  preferredCurrency?: string | null;
};

/** GET /api/users/me */
export function getProfile() {
  return apiFetch<Profile>("/api/users/me");
}

/** PATCH /api/users/me (ACC-09). */
export function updateProfile(changes: ProfileChanges) {
  return apiFetch<Profile>("/api/users/me", { method: "PATCH", body: JSON.stringify(changes) });
}

/** PATCH /api/auth/change-password (ACC-08). Every other session of the account ends. */
export function changePassword(currentPassword: string, newPassword: string) {
  return apiFetch<{ message: string }>("/api/auth/change-password", {
    method: "PATCH",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

/** DELETE /api/users/me with confirm: true (ACC-12). Ends every session, this one included. */
export function deactivateAccount() {
  return apiFetch<Profile>("/api/users/me", {
    method: "DELETE",
    body: JSON.stringify({ confirm: true }),
  });
}

/** GET /api/currencies: the seeded currency codes (GEN-12), every page of them. */
export async function getCurrencies(): Promise<string[]> {
  const codes: string[] = [];
  for (let page = 1; ; page++) {
    const result = await apiFetch<Page<{ id: string }>>(`/api/currencies${toQuery({ page })}`);
    codes.push(...result.items.map((currency) => currency.id));
    if (!result.meta.hasNextPage) return codes;
  }
}
