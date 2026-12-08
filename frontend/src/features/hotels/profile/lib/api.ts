// The one way the hotel profile pages call the backend (Ahmed, B1). Same contract as the
// flight pages' helper: JSON in and out, the httpOnly auth cookie sent by the browser, and a
// stable error `code` that the pages translate. Also sends the multipart photo upload
// (GEN-08), where the browser must set the Content-Type with its boundary itself.

/** Backend origin. Set NEXT_PUBLIC_API_URL to override; every route is under /api. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

/** One field of a VALIDATION_FAILED answer, e.g. { field: "name", messages: [...] }. */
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

/** Calls a path under API_URL with a JSON body (if any) and returns its JSON answer. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await send(path, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  return (await response.json()) as T;
}

/** Sends a multipart form (a photo upload) and returns its JSON answer. */
export async function apiUpload<T>(path: string, body: FormData): Promise<T> {
  // No Content-Type here: the browser adds multipart/form-data with its boundary.
  const response = await send(path, {
    method: "POST",
    body,
    headers: { Accept: "application/json" },
  });
  return (await response.json()) as T;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    // The auth cookie is httpOnly: the browser attaches it, page scripts never see it.
    response = await fetch(`${API_URL}${path}`, { ...init, credentials: "include" });
  } catch (cause) {
    throw new ApiError(0, "NETWORK_ERROR", [], `${init.method ?? "GET"} ${API_URL}${path}`, {
      cause,
    });
  }

  if (!response.ok) {
    // Error bodies are ErrorResponseDto; anything else (a proxy page) still gets a code.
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

/** A path from the API (such as a photo's url) as an absolute URL for <img src>. */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}
