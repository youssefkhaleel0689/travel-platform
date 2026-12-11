// Routes of the auth pages (C2), without the locale prefix: next-intl's Link and router add it.
// Teammates link to the sign-in page with `/login?returnTo=<path>` (their own `signInHref`).

export const authRoutes = {
  /** Sign in (ACC-04, ACC-10). Takes `returnTo`. */
  login: "/login",
  /** Create a traveller account (ACC-01). Takes `returnTo`. */
  register: "/register",
  /** Ask for a password reset code by email (bonus ACC-07). */
  forgotPassword: "/forgot-password",
} as const;

/** A link to an auth page that comes back to `returnTo` afterwards ("/" needs no query). */
export function withReturnTo(pathname: string, returnTo: string) {
  return returnTo === "/" ? pathname : { pathname, query: { returnTo } };
}
