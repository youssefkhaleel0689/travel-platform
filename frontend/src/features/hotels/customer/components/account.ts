// Who is signed in, for the pages that need a traveller account (HTL-16). The same call as the
// flight pages make (GET /api/auth/me): the session cookie is httpOnly, so only the backend
// can say. It belongs in lib/queries.ts; it is here because this PR may not change lib/.

import { apiFetch } from "@/lib/api";

/** UserResponseDto, the fields the hotel pages read. */
export type CurrentUser = { id: string; name: string; role: string };

/** GET /api/auth/me: resolves when someone is signed in, throws UNAUTHENTICATED otherwise. */
export function getCurrentUser(): Promise<CurrentUser> {
  return apiFetch<CurrentUser>("/api/auth/me");
}
