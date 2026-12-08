// The one way the itinerary pages call the backend (Abdelrahman, D1). Same contract as the
// flight pages' helper: JSON in and out, the httpOnly auth cookie sent by the browser, and a
// stable error `code` that the pages translate. Also sends multipart uploads (activity
// images, ITN-12) and empty 204 answers (deletes).

/** Backend origin. Set NEXT_PUBLIC_API_URL to override; every route is under /api. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

/** One field of a VALIDATION_FAILED answer, e.g. { field: "title", messages: [...] }. */
export type FieldError = { field: string; messages: string[] };

/**
 * A failed call. `code` is the backend's ErrorResponseDto.code, which the pages translate;
 * the backend's English `message` is never shown. NETWORK_ERROR: the backend was unreachable.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fieldErrors: FieldError[] = [],
    /** For developers' logs only. */
    detail?: string,
    options?: ErrorOptions,
  ) {
    super(`${code} (HTTP ${status})${detail ? `: ${detail}` : ""}`, options);
    this.name = "ApiError";
  }
}

/** Calls a path under API_URL and returns its JSON body, or throws an ApiError. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await send(path, init);
  return (await response.json()) as T;
}

/** For answers without a body (204 No Content), such as every DELETE. */
export async function apiSend(path: string, init: RequestInit = {}): Promise<void> {
  await send(path, init);
}

/** JSON body helper: apiFetch(path, jsonBody("POST", { ... })). */
export function jsonBody(method: "POST" | "PATCH" | "PUT", body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  // A FormData body sets its own multipart Content-Type (with the boundary): never override it.
  const isJson = init.body !== undefined && !(init.body instanceof FormData);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      // The auth cookie is httpOnly: the browser attaches it, page scripts never see it.
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(isJson ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (cause) {
    throw new ApiError(0, "NETWORK_ERROR", [], `${init.method ?? "GET"} ${API_URL}${path}`, {
      cause,
    });
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      code?: unknown;
      message?: unknown;
      errors?: unknown;
    } | null;
    const code = typeof body?.code === "string" ? body.code : "UNKNOWN_ERROR";
    const fieldErrors = Array.isArray(body?.errors) ? (body.errors as FieldError[]) : [];
    const message = typeof body?.message === "string" ? body.message : "no JSON error body";
    throw new ApiError(response.status, code, fieldErrors, `${path}: ${message}`);
  }
  return response;
}

/** Builds "?a=1&b=2" from the defined values, or "" when there are none. */
export function toQuery(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** The image URLs in the API are relative ("/api/activities/…"): served by the backend. */
export function apiUrl(path: string): string {
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}
