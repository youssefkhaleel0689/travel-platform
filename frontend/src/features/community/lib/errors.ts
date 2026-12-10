import type { Messages } from "next-intl";
import { ApiError } from "@/lib/api";

/** Every backend code the community pages translate (Community.errors in messages/*.json). */
export type CommunityErrorCode = keyof Messages["Community"]["errors"];

/** The translated code for an error; codes with no text of their own become UNKNOWN_ERROR. */
export function communityErrorCode(error: unknown): CommunityErrorCode {
  if (!(error instanceof ApiError)) return "UNKNOWN_ERROR";
  return isCommunityErrorCode(error.code) ? error.code : "UNKNOWN_ERROR";
}

const KNOWN: readonly string[] = [
  "ACTIVITY_NOT_FOUND", "ALREADY_REPORTED", "AUTHOR_NOT_FOUND", "CANNOT_REPORT_OWN_CONTENT",
  "COMMENT_NOT_FOUND", "CONTENT_GONE", "CONTENT_NOT_FOUND", "FILE_REQUIRED", "FILE_TOO_LARGE",
  "FORBIDDEN", "IMAGE_LIMIT_REACHED", "IMAGE_NOT_FOUND", "INVALID_FILE_TYPE",
  "INVALID_MODERATION_CHANGE", "INVALID_UPLOAD", "ITINERARY_NOT_FOUND", "LOGO_NOT_FOUND",
  "MODERATION_CONFLICT", "NETWORK_ERROR", "NOTHING_TO_UPDATE", "PASSWORD_CHANGE_REQUIRED",
  "PHOTO_LIMIT_REACHED", "PHOTO_NOT_FOUND", "POST_NOT_FOUND", "REPORT_ALREADY_RESOLVED",
  "REPORT_NOT_FOUND", "UNAUTHENTICATED", "UNKNOWN_ERROR", "UNSUPPORTED_CURRENCY",
  "VALIDATION_FAILED",
] satisfies readonly CommunityErrorCode[];

function isCommunityErrorCode(code: string): code is CommunityErrorCode {
  return KNOWN.includes(code);
}

export function isUnauthenticated(error: unknown) {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}
