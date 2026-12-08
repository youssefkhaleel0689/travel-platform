// Safe reads of NEXT_PUBLIC_* env vars. Next.js inlines these into client bundles at build
// time; in dev they are read at runtime. Direct property access is required so Next.js can
// inline the values (dynamic property access defeats inlining).

/** Backend origin. Every route is under /api (see features/flights/customer/lib/api.ts). */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
