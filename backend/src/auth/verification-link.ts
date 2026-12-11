/**
 * ACC-02: the link in a verification email.
 *
 * By default it is the same link as before: the API's own GET /api/auth/verify-email, at
 * APP_PUBLIC_URL (or http://localhost:<PORT>). When the optional EMAIL_VERIFICATION_LINK_BASE
 * is set to a page of the frontend (for example http://localhost:3001/verify-email), the
 * link opens that page with ?token=..., and the page calls the same verify endpoint.
 * Nothing changes unless the variable is set. A value that is not an http(s) URL is
 * ignored, so a typo can never produce a broken link.
 */
export function verificationLink(token: string): string {
  const base = process.env.EMAIL_VERIFICATION_LINK_BASE?.trim() ?? '';
  if (/^https?:\/\/\S+$/i.test(base)) {
    const separator = base.includes('?') ? '&' : '?';
    return `${base}${separator}token=${encodeURIComponent(token)}`;
  }
  const api =
    process.env.APP_PUBLIC_URL?.replace(/\/+$/, '') ||
    `http://localhost:${process.env.PORT ?? 3000}`;
  return `${api}/api/auth/verify-email?token=${token}`;
}
