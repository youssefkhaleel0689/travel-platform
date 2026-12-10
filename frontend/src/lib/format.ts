// Shared display helpers (GEN-06). Pure functions of their arguments: no clock, so they are
// safe in prerendered Server Components. Digits stay Latin ("latn") in every locale because
// prices are set in the mono font with dir="ltr".

/** "223.00" in USD -> "$223.00" (en), "223,00 $" (de). */
export function formatPrice(amount: string, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    numberingSystem: "latn",
  }).format(Number(amount));
}
