"use client";

// The tabs of the airline moderator area: Profile, Flights, Policies. Routes come from
// lib/routes.ts; the shell's own links stay in src/lib/navigation.ts (Taher).

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { airlineRoutes } from "../lib/routes";

const TABS = [
  { key: "profile", href: airlineRoutes.profile },
  { key: "flights", href: airlineRoutes.flights },
  { key: "policies", href: airlineRoutes.policies },
] as const;

function isActive(pathname: string, href: string): boolean {
  // The profile is the area's root, so it is only active on exactly /airline.
  return href === airlineRoutes.profile
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function AirlineAreaNav() {
  const t = useTranslations("Airline.nav");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("label")}
      className="flex w-fit max-w-full overflow-x-auto rounded-full border border-border bg-background p-1"
    >
      {TABS.map((tab) => {
        const current = isActive(pathname, tab.href);
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex h-8 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
              "focus-visible:ring-3 focus-visible:ring-ring/50",
              current
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(tab.key)}
          </Link>
        );
      })}
    </nav>
  );
}
