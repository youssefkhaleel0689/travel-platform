// next-intl type augmentation: locales come from the routing config and message keys from
// messages/en.json, so a misspelled key or locale is a compile error.
import type { routing } from "@/i18n/routing";
import type messages from "../messages/en.json";

declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
