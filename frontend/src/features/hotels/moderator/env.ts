// Safe reads of NEXT_PUBLIC_* env vars. Next.js inlines these into client bundles at build
// time; in dev they are read at runtime. Direct property access is required so Next.js can
// inline the values (dynamic property access defeats inlining).

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api"
export const MODERATOR_HOTEL_ID = process.env.NEXT_PUBLIC_MODERATOR_HOTEL_ID ?? "6afce923b5911939b2c0094d"
export const HOTEL_MODERATOR_MOCKS = process.env.NEXT_PUBLIC_HOTEL_MODERATOR_MOCKS === "true"
