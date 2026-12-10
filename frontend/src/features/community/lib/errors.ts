import { ApiError } from "@/lib/api";

export function communityErrorCode(error: unknown) {
  return error instanceof ApiError ? error.code : "UNKNOWN_ERROR";
}

export function isUnauthenticated(error: unknown) {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}
