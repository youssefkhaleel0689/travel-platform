// The airline pages call the backend through the flight pages' client (same base URL,
// cookie, error codes). Only the logo upload needs its own request: it is multipart, and the
// browser must set the Content-Type with its boundary itself.

import { API_URL, ApiError, type FieldError } from "@/features/flights/customer/lib/api";

export { API_URL, ApiError, apiFetch, toQuery } from "@/features/flights/customer/lib/api";

/** Throws the same ApiError as apiFetch for a failed response. */
async function toApiError(response: Response, path: string): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    code?: unknown;
    message?: unknown;
    errors?: unknown;
  } | null;
  const code = typeof body?.code === "string" ? body.code : "UNKNOWN_ERROR";
  const fieldErrors = Array.isArray(body?.errors) ? (body.errors as FieldError[]) : [];
  const message = typeof body?.message === "string" ? body.message : "no JSON error body";
  return new ApiError(response.status, code, fieldErrors, `${path}: ${message}`);
}

/** A request whose answer is not JSON (multipart upload, 204, CSV). */
export async function apiSend(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, credentials: "include" });
  } catch (cause) {
    throw new ApiError(0, "NETWORK_ERROR", [], `${init.method ?? "GET"} ${API_URL}${path}`, {
      cause,
    });
  }
  if (!response.ok) throw await toApiError(response, path);
  return response;
}

/** A path from the API (such as airline.logo) as an absolute URL for <img src>. */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}
