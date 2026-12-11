// App shell navigation: the single source for header, side nav, mobile menu and footer links.
// Taher (C2) owns the admin and moderator entries and route guards; add them here, never
// hard-code links in components.
// hrefs have no locale prefix: next-intl's Link adds it.

import type { Messages } from "next-intl";
import {
  BedDouble,
  Bell,
  Building2,
  CalendarCheck,
  ChartColumn,
  ClipboardList,
  Flag,
  Heart,
  Hotel,
  House,
  Map as MapIcon,
  Newspaper,
  NotebookPen,
  Plane,
  PlaneTakeoff,
  ScrollText,
  Shield,
  ShieldCheck,
  Ticket,
  UserRound,
  Users,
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

const signedInRoles = allRoles.filter((role) => role !== "GUEST");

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
  // Signed-in traveller: their bookings (Khaled's and Youssef's lists) are in the full menu.
  { key: "myFlights", href: "/flights/bookings", icon: Ticket, roles: ["USER"], inSideNav: false },
  { key: "myStays", href: "/hotels/bookings", icon: CalendarCheck, roles: ["USER"], inSideNav: false },
  // Saved hotels and public itineraries (bonus BON-02).
  { key: "favourites", href: "/favourites", icon: Heart, roles: ["USER"], inSideNav: false },
  // Every signed-in role has a profile, password and notifications (C2: ACC-08, ACC-09, GEN-01).
  { key: "account", href: "/account", icon: UserRound, roles: signedInRoles, inSideNav: true },
  { key: "notifications", href: "/notifications", icon: Bell, roles: signedInRoles, inSideNav: false },
  // Airline moderator (A2). The area has its own Profile / Flights / Policies tabs, so only
  // /airline goes on the rail; its sub-pages are in the full menu.
  { key: "airline", href: "/airline", icon: Building2, roles: ["AIRLINE_MODERATOR"], inSideNav: true },
  { key: "airlineFlights", href: "/airline/flights", icon: PlaneTakeoff, roles: ["AIRLINE_MODERATOR"], inSideNav: false },
  { key: "airlinePolicies", href: "/airline/policies", icon: ScrollText, roles: ["AIRLINE_MODERATOR"], inSideNav: false },
  // Admin: create providers (A2 airline form, B1 hotel form).
  { key: "newAirline", href: "/admin/airlines/new", icon: Building2, roles: ["ADMIN"], inSideNav: true },
  { key: "newHotel", href: "/admin/hotels/new", icon: Hotel, roles: ["ADMIN"], inSideNav: true },
  // Admin: accounts and moderators (ACC-07a, ACC-13, ACC-14, ACC-16) and providers (ACC-15).
  { key: "adminAccounts", href: "/admin/accounts", icon: Users, roles: ["ADMIN"], inSideNav: true },
  { key: "adminProviders", href: "/admin/providers", icon: Shield, roles: ["ADMIN"], inSideNav: true },
  // Admin: every flight booking and hotel reservation, read-only (ACC-17).
  { key: "adminBookings", href: "/admin/bookings", icon: ClipboardList, roles: ["ADMIN"], inSideNav: true },
  // Admin: bookings and revenue per provider (bonus BON-01).
  { key: "adminAnalytics", href: "/admin/analytics", icon: ChartColumn, roles: ["ADMIN"], inSideNav: true },
  // Admin: the report queue (GEN-09, GEN-10) and the read-only audit log (GEN-07), D2's pages.
  { key: "adminReports", href: "/admin/reports", icon: Flag, roles: ["ADMIN"], inSideNav: true },
  { key: "adminAuditLogs", href: "/admin/audit-logs", icon: ShieldCheck, roles: ["ADMIN"], inSideNav: false },
  // Hotel moderator (B1/B2): /hotels/manage looks up the moderator's own hotel through
  // GET /api/my-hotel and opens its dashboard (HTL-01, ACC-11).
  { key: "myHotel", href: "/hotels/manage", icon: Hotel, roles: ["HOTEL_MODERATOR"], inSideNav: true },
  { key: "blog", href: "/blog", icon: Newspaper, roles: allRoles, inSideNav: false },
  // A traveller's own posts, drafts included (BLG-03, BLG-04).
  { key: "myPosts", href: "/blog/mine", icon: NotebookPen, roles: ["USER"], inSideNav: false },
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
    // The traveller's two booking lists (the same pages as myFlights and myStays in mainNav).
    // The footer is rendered on the server without the session, so every visitor sees these;
    // a guest who follows one gets the page's own sign-in prompt.
    links: [
      { key: "myFlights", href: "/flights/bookings" },
      { key: "myStays", href: "/hotels/bookings" },
      { key: "notifications", href: "/notifications" },
      { key: "settings", href: "/account/settings" },
    ],
  },
  // Help, About, Contact and the legal pages come back here once those pages exist: the
  // footer links only to pages that are built.
];
