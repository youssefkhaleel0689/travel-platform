// ACC-02: the email verification endpoints. The status and resend routes need the signed-in
// user's cookie; the verify route is public (the token is the proof).

import { apiFetch } from "@/lib/api";

/** EmailVerificationStatusDto */
export type EmailVerificationStatus = {
  emailVerified: boolean;
  email: string;
  /** EMAIL_VERIFICATION_REQUIRED on the backend: booking waits for verification. */
  verificationRequired: boolean;
};

/** GET /api/auth/email-verification: the signed-in account's own status. */
export function getEmailVerification(): Promise<EmailVerificationStatus> {
  return apiFetch<EmailVerificationStatus>("/api/auth/email-verification");
}

/** POST /api/auth/resend-verification: a new link, at most once a minute (429). */
export function resendVerification(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/api/auth/resend-verification", {
    method: "POST",
  });
}

// One request per token, even when React runs the effect twice in development: a second
// call would find the single-use token already used and show a false failure.
const verifications = new Map<string, Promise<{ message: string }>>();

/** GET /api/auth/verify-email?token=: the existing, unchanged verify endpoint. */
export function verifyEmail(token: string): Promise<{ message: string }> {
  let pending = verifications.get(token);
  if (!pending) {
    pending = apiFetch<{ message: string }>(
      `/api/auth/verify-email?${new URLSearchParams({ token }).toString()}`,
    );
    verifications.set(token, pending);
  }
  return pending;
}

/** The banner listens for this, so it disappears as soon as the page verified the email. */
export const EMAIL_VERIFIED_EVENT = "travel-platform:email-verified";

/** Only a 64-character hex token can be valid; anything else is refused without asking. */
export function readToken(value: string | string[] | undefined): string | null {
  const token = Array.isArray(value) ? value[0] : value;
  return token && /^[0-9a-f]{64}$/i.test(token) ? token : null;
}

export const VERIFY_EMAIL_PATH = "/verify-email";
