import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ar", "de"],
  defaultLocale: "en",
});

export type Locale = (typeof routing.locales)[number];

/** Arabic is written right to left; English and German left to right. */
export function getDirection(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}
