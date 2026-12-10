// Calls to the auth endpoints (ACC-01, ACC-04, ACC-06, ACC-08). The backend keeps the tokens
// in httpOnly cookies (`credentials: "include"` in the shared client): page scripts never see
// them, and nothing is stored in localStorage or sessionStorage.

import { ApiError, apiFetch, apiSend } from "@/lib/api";
import type { Role } from "@/lib/navigation";

/** UserResponseDto. */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  preferredCurrency: string | null;
  role: Exclude<Role, "GUEST">;
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  /** Set by an admin password reset or a new moderator account (ACC-07a). */
  mustChangePassword: boolean;
  createdAt: string;
};

export type LoginInput = { email: string; password: string };
export type RegisterInput = LoginInput & { name: string; acceptTerms: true };
export type ChangePasswordInput = { currentPassword: string; newPassword: string };

const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

/** POST /api/auth/login: sets the session cookies and returns the user. */
export function login(input: LoginInput): Promise<SessionUser> {
  return apiFetch<SessionUser>("/api/auth/login", { method: "POST", ...json(input) });
}

/** POST /api/auth/register: creates a USER account and signs it in. */
export function register(input: RegisterInput): Promise<SessionUser> {
  return apiFetch<SessionUser>("/api/auth/register", { method: "POST", ...json(input) });
}

/** POST /api/auth/logout: always 204, clears both cookies. */
export function logout(): Promise<void> {
  return apiSend("/api/auth/logout", { method: "POST" });
}

/** PATCH /api/auth/change-password: also clears mustChangePassword. */
export function changePassword(input: ChangePasswordInput): Promise<void> {
  return apiSend("/api/auth/change-password", { method: "PATCH", ...json(input) });
}

// One lookup at a time: the refresh token rotates, so two refreshes racing (React's dev double
// effects, two components mounting together) would make the second one fail.
let pending: Promise<SessionUser | null> | null = null;

/**
 * Who is signed in, or null for a visitor. The access cookie lives 30 minutes; when it has
 * expired, the refresh cookie gets a new one once before giving up (ACC-06). Other failures
 * (the backend is down) are thrown as ApiError.
 */
export function fetchSessionUser(): Promise<SessionUser | null> {
  pending ??= lookUp().finally(() => {
    pending = null;
  });
  return pending;
}

async function lookUp(): Promise<SessionUser | null> {
  try {
    return await apiFetch<SessionUser>("/api/auth/me");
  } catch (error) {
    if (!isUnauthenticated(error)) throw error;
  }
  try {
    return await apiFetch<SessionUser>("/api/auth/refresh", { method: "POST" });
  } catch (error) {
    if (isUnauthenticated(error)) return null;
    throw error;
  }
}

function isUnauthenticated(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
