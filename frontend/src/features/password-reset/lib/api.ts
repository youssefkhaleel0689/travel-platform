// Password reset by email (ACC-07). Both calls are public: the person is signed out.
// The backend emails a 64-character code that is valid for 30 minutes and works once; a newer
// request replaces it. Asking for a code answers the same way whether or not the email has an
// account, so this page can never tell who is registered.

import { apiSend } from "@/lib/api";

/** POST /api/auth/forgot-password: always 202, account or not. */
export function requestResetCode(email: string): Promise<void> {
  return apiSend("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

/** POST /api/auth/reset-password: on success every session of the account ends. */
export function resetPassword(token: string, newPassword: string): Promise<void> {
  return apiSend("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });
}
