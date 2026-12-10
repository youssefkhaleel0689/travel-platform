// App shell navigation: the single source for header, side nav, mobile menu and footer links.
// Taher (C2) owns the admin and moderator entries and route guards; add them here, never
// hard-code links in components.
// hrefs have no locale prefix: next-intl's Link adds it.

import type { Messages } from "next-intl";
import {
  BedDouble,
  Building2,
  Hotel,
  House,
  Map as MapIcon,
  Newspaper,
  Plane,
  PlaneTakeoff,
  ScrollText,
  UserRound,
  type LucideIcon,
} from "lucide-react";

/** Backend roles (backend/src/common/auth/auth.enums.ts) plus GUEST for signed-out visitors. */
export type Role = "USER" | "ADMIN" | "AIRLINE_MODERATOR" | "HOTEL_MODERATOR" | "GUEST";

const allRoles = [
  "GUEST",
  "USER",
  "ADMIN",
  "AIRLINE_MODERATOR",
  "HOTEL_MODERATOR",
] as const satisfies readonly Role[];

export type NavItem = {
  key: keyof Messages["Nav"];
  href: string;
  icon: LucideIcon;
  roles: readonly Role[];
  inSideNav: boolean;
};

export const mainNav: readonly NavItem[] = [
  { key: "home", href: "/", icon: House, roles: allRoles, inSideNav: true },
  { key: "flights", href: "/flights", icon: Plane, roles: ["GUEST", "USER"], inSideNav: true },
  { key: "hotels", href: "/hotels", icon: BedDouble, roles: ["GUEST", "USER"], inSideNav: true },
  { key: "itineraries", href: "/itineraries", icon: MapIcon, roles: ["GUEST", "USER"], inSideNav: true },
  { key: "account", href: "/account", icon: UserRound, roles: ["USER"], inSideNav: true },
  // Airline moderator (A2). The area has its own Profile / Flights / Policies tabs, so only
  // /airline goes on the rail; its sub-pages are in the full menu.
  { key: "airline", href: "/airline", icon: Building2, roles: ["AIRLINE_MODERATOR"], inSideNav: true },
  { key: "airlineFlights", href: "/airline/flights", icon: PlaneTakeoff, roles: ["AIRLINE_MODERATOR"], inSideNav: false },
  { key: "airlinePolicies", href: "/airline/policies", icon: ScrollText, roles: ["AIRLINE_MODERATOR"], inSideNav: false },
  // Admin: create providers (A2 airline form, B1 hotel form).
  { key: "newAirline", href: "/admin/airlines/new", icon: Building2, roles: ["ADMIN"], inSideNav: true },
  { key: "newHotel", href: "/admin/hotels/new", icon: Hotel, roles: ["ADMIN"], inSideNav: true },
  // No HOTEL_MODERATOR entry yet: /hotels/manage/[hotelId] needs the moderator's own hotel id,
  // and no endpoint returns it yet (not even /auth/me).
  { key: "blog", href: "/blog", icon: Newspaper, roles: allRoles, inSideNav: false },
];

/** Nav items for a role: "side" keeps only side-nav items, "menu" keeps all of them. */
export function getNavItems(role: Role, where: "side" | "menu"): NavItem[] {
  return mainNav.filter(
    (item) => item.roles.includes(role) && (where === "menu" || item.inSideNav),
  );
}

/** Whether a nav href is the current page: "/" matches exactly, other hrefs also match their sub-paths. */
export function isNavItemActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

type FooterKey = keyof Messages["Footer"];

export type FooterGroup = {
  key: FooterKey;
  links: readonly { key: FooterKey; href: string }[];
};

export const footerNav: readonly FooterGroup[] = [
  {
    key: "explore",
    links: [
      { key: "flights", href: "/flights" },
      { key: "hotels", href: "/hotels" },
      { key: "itineraries", href: "/itineraries" },
      { key: "blog", href: "/blog" },
    ],
  },
  {
    key: "account",
    links: [
      { key: "myBookings", href: "/account/bookings" },
      { key: "notifications", href: "/notifications" },
      { key: "settings", href: "/account/settings" },
      { key: "help", href: "/help" },
    ],
  },
  {
    key: "company",
    links: [
      { key: "about", href: "/about" },
      { key: "contact", href: "/contact" },
    ],
  },
  {
    key: "legal",
    links: [
      { key: "terms", href: "/terms" },
      { key: "privacy", href: "/privacy" },
      { key: "cancellationPolicy", href: "/cancellation-policy" },
    ],
  },
];
