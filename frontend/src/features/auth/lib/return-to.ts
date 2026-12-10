// Where the sign-in page sends the user back to (ACC-10). Teammates link to
// `/login?returnTo=<path without the locale>`, for example `/flights/book?flightId=...`.
//
// `returnTo` comes from the URL, so anyone can craft it: only a same-site relative path is
// accepted, never another origin (no open redirect). Anything else falls back to the home page.
// Kept free of `@/` imports and React so `npm test` can run it with Node alone.

/** Where to go when `returnTo` is missing or rejected. */
export const DEFAULT_RETURN_TO = "/";

/** Long enough for a booking query string, short enough to refuse junk. */
const MAX_LENGTH = 2048;

/** Pages that must never be the destination after signing in: going there again would loop. */
const AUTH_PAGES = ["/login", "/register"];

// A base that never matches a real origin: if parsing ends on another origin, the value was
// not a relative path.
const BASE = "http://return-to.invalid";

// Control characters and backslashes: browsers drop or rewrite them in URLs ("/\evil.com" is
// read as "//evil.com"), so they never belong in a path we hand to the router.
const UNSAFE = /[\u0000-\u001f\u007f\\]/;

/**
 * Returns a safe path without the locale prefix (e.g. "/flights/book?flightId=1"), or
 * DEFAULT_RETURN_TO. `value` is the raw search param: a string, several strings or nothing.
 */
export function safeReturnTo(
  value: string | readonly string[] | null | undefined,
  locales: readonly string[],
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) {
    return DEFAULT_RETURN_TO;
  }
  // One leading slash only: "//evil.com" is a protocol-relative URL to another site.
  if (!raw.startsWith("/") || raw.startsWith("//") || UNSAFE.test(raw)) {
    return DEFAULT_RETURN_TO;
  }

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return DEFAULT_RETURN_TO;
  }
  if (url.origin !== BASE) return DEFAULT_RETURN_TO;

  // next-intl's router adds the locale itself, so "/en/flights" becomes "/flights".
  const segments = url.pathname.split("/");
  if (segments.length > 1 && locales.includes(segments[1])) {
    segments.splice(1, 1);
  }
  const pathname = segments.join("/") || "/";
  // Dropping the locale can leave two leading slashes ("/en//evil.com" -> "//evil.com"),
  // which is a protocol-relative URL again: refuse it like the raw value above.
  if (pathname.startsWith("//")) return DEFAULT_RETURN_TO;

  if (AUTH_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`))) {
    return DEFAULT_RETURN_TO;
  }
  return `${pathname}${url.search}${url.hash}`;
}

/**
 * The current page as a `returnTo` value, read from the browser at the moment it is needed
 * (a click, an effect), so no component has to subscribe to the pathname.
 */
export function currentReturnTo(
  location: { pathname: string; search: string },
  locales: readonly string[],
): string {
  return safeReturnTo(`${location.pathname}${location.search}`, locales);
}
