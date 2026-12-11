// The API client moved to shared code (src/lib/api.ts) so the hotel pages can use it too.
// Re-exported here under exactly the names this file had, so every "./api" and "../lib/api"
// import in the flight pages keeps working unchanged. PageMeta and Page are not re-exported:
// the flight pages have their own PageMeta in ./types.

export { API_URL, ApiError, apiFetch, apiFetchBlob, settle, toQuery } from "@/lib/api";
export type { FieldError, Settled } from "@/lib/api";
