// Year shown in the footer copyright. Not `new Date().getFullYear()`: with Cache Components,
// reading the current time in a prerendered Server Component is dynamic data, so the build
// fails the prerender (or the shell would need Suspense + io() just for a year).
// Update it once a year.
export const COPYRIGHT_YEAR = 2026;
