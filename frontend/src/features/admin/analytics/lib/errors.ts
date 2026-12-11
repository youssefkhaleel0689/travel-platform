import { ApiError } from "@/lib/api";

// Backend error codes the analytics page translates (AdminAnalytics.errors in messages/*.json),
// from the 4xx answers of GET /api/admin/analytics. Any other code falls back to UNKNOWN_ERROR,
// so the backend's English message is never shown.
export const ANALYTICS_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "INVALID_DATE_RANGE",
  "PASSWORD_CHANGE_REQUIRED",
] as const;

export type AnalyticsErrorCode = (typeof ANALYTICS_ERROR_CODES)[number];

const LOGGED: readonly AnalyticsErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): AnalyticsErrorCode {
  const code =
    error instanceof ApiError && (ANALYTICS_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as AnalyticsErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[admin analytics]", error);
  return code;
}

/** Codes that trying the same range again cannot fix: the range form is the way out. */
export function isFilterError(code: AnalyticsErrorCode): boolean {
  return code === "INVALID_DATE_RANGE" || code === "VALIDATION_FAILED";
}

/** Why the dashboard cannot be shown to whoever is signed in, if that is the reason. */
export function accessProblem(error: unknown): "signedOut" | "forbidden" | null {
  if (!(error instanceof ApiError)) return null;
  if (error.code === "UNAUTHENTICATED") return "signedOut";
  if (error.code === "FORBIDDEN") return "forbidden";
  return null;
}
