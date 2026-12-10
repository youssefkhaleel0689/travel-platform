// The hotel profile pages (Ahmed, B1) call the backend through the shared client in
// src/lib/api.ts (JSON in and out, the httpOnly auth cookie, a stable error `code` the pages
// translate). It is re-exported here so this feature's imports stay the same. Only the photo
// upload (GEN-08) and absolute photo URLs are specific to this feature.

import { API_URL, apiFetch } from "@/lib/api";

export { API_URL, ApiError, apiFetch, toQuery } from "@/lib/api";
export type { FieldError } from "@/lib/api";

/** Sends a multipart form (a photo upload) and returns its JSON answer. */
export function apiUpload<T>(path: string, body: FormData): Promise<T> {
  // The shared client sets no Content-Type for FormData: the browser adds
  // multipart/form-data with its boundary.
  return apiFetch<T>(path, { method: "POST", body });
}

/** A path from the API (such as a photo's url) as an absolute URL for <img src>. */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}
