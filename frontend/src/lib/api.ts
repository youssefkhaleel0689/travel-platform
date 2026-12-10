// The shared client every feature page uses to call the backend. Works in Server Components
// (public data, such as searches and details) and in Client Components (anything that needs
// the signed-in user's cookie).

/** Backend origin. Set NEXT_PUBLIC_API_URL to override; every route is under /api. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

/** One field of a VALIDATION_FAILED answer, e.g. { field: "passengers.0.documentNumber" }. */
export type FieldError = { field: string; messages: string[] };

/**
 * A failed call. `code` is the backend's stable error code (ErrorResponseDto.code), which
 * the pages translate; the backend's English `message` is never shown. NETWORK_ERROR means
 * the backend could not be reached at all.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fieldErrors: FieldError[] = [],
    /** For developers' logs only, e.g. the backend's message or why fetch failed. */
    detail?: string,
    options?: ErrorOptions,
  ) {
    super(`${code} (HTTP ${status})${detail ? `: ${detail}` : ""}`, options);
    this.name = "ApiError";
  }
}

/** Fetch a path under API_URL and return its JSON body, or throw an ApiError. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await send(path, init);
  return (await response.json()) as T;
}

/** For answers without a body (204 No Content), such as a DELETE. */
export async function apiSend(path: string, init: RequestInit = {}): Promise<void> {
  await send(path, init);
}

/** Same as apiFetch, for a file such as the e-ticket PDF. */
export async function apiFetchBlob(path: string): Promise<Blob> {
  const response = await send(path, {});
  return response.blob();
}

async function send(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      // The auth cookie is httpOnly: the browser attaches it, page scripts never see it.
      credentials: "include",
      headers: {
        Accept: "application/json",
        // A FormData body (a photo upload, GEN-08) gets no Content-Type here: the browser
        // sets multipart/form-data with its boundary itself.
        ...(init.body && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...init.headers,
      },
    });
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

export type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

/**
 * Waits for a call and reports how it ended instead of throwing, so a Server Component can
 * choose between the data and an error state without building JSX inside try/catch.
 */
export async function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await promise };
  } catch (error) {
    return { ok: false, error };
  }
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

/** PageMetaDto: every list comes in pages of 10 (fixed by the backend). */
export type PageMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  /** 0 when there are no items. */
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

/** One page of a paginated list: the shape of every paginated answer. */
export type Page<T> = { items: T[]; meta: PageMeta };
