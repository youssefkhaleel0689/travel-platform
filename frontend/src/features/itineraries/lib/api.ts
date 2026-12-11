// The itinerary pages call the backend through the shared client (src/lib/api.ts): JSON in
// and out, the httpOnly auth cookie sent by the browser, multipart uploads for activity
// images (ITN-12) and empty 204 answers (deletes). Only the two small helpers below are
// specific to these pages.

import { API_URL } from "@/lib/api";

export { API_URL, ApiError, apiFetch, apiFetchBlob, apiSend, toQuery } from "@/lib/api";
export type { FieldError } from "@/lib/api";

/** JSON body helper: apiFetch(path, jsonBody("POST", { ... })). */
export function jsonBody(method: "POST" | "PATCH" | "PUT", body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

/** The image URLs in the API are relative ("/api/activities/…"): served by the backend. */
export function apiUrl(path: string): string {
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}
