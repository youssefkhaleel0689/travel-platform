// Date helpers for the moderator dashboard. Half-open intervals [startDate, endDate).
// Avoids `new Date()` in prerendered server components; safe to use in client components.

/** Capitalise the first character of a translated label so success toasts read "Rooms created". */
export function capitalizeFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function toDateKey(date: Date | string): string {
  return (typeof date === "string" ? new Date(date) : date).toISOString().split("T")[0]
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime())
  result.setUTCDate(result.getUTCDate() + days)
  return result
}

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function isSameDay(a: Date, b: Date): boolean {
  return toDateKey(a) === toDateKey(b)
}

export function formatDateDisplay(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00Z")
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export function formatPrice(price: string): string {
  return `${price}`
}

export function nightsBetween(startDate: string, endDate: string): number {
  const from = parseDate(startDate)
  const to = parseDate(endDate)
  return Math.round((to.getTime() - from.getTime()) / 86_400_000)
}
