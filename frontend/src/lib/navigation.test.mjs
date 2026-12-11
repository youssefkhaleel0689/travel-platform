// Unit tests for the role menus in navigation.ts (ACC-11). Run with `npm test` (Node's built-in
// test runner; Node strips the TypeScript types of navigation.ts itself, so no test package is needed).
// The shell still renders as GUEST until auth is wired, so these tests are where role gating is checked.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { getNavItems, isNavItemActive, mainNav } from "./navigation.ts";

const hrefs = (role, where) => getNavItems(role, where).map((item) => item.href);

const expected = {
  GUEST: {
    side: ["/", "/flights", "/hotels", "/itineraries"],
    menu: ["/", "/flights", "/hotels", "/itineraries", "/blog"],
  },
  USER: {
    side: ["/", "/flights", "/hotels", "/itineraries", "/account"],
    menu: [
      "/",
      "/flights",
      "/hotels",
      "/itineraries",
      "/flights/bookings",
      "/hotels/bookings",
      "/favourites",
      "/account",
      "/notifications",
      "/blog",
      "/blog/mine",
    ],
  },
  AIRLINE_MODERATOR: {
    side: ["/", "/account", "/airline"],
    menu: ["/", "/account", "/notifications", "/airline", "/airline/flights", "/airline/policies", "/blog"],
  },
  ADMIN: {
    side: [
      "/",
      "/account",
      "/admin/airlines/new",
      "/admin/hotels/new",
      "/admin/accounts",
      "/admin/providers",
      "/admin/bookings",
      "/admin/analytics",
      "/admin/reports",
    ],
    menu: [
      "/",
      "/account",
      "/notifications",
      "/admin/airlines/new",
      "/admin/hotels/new",
      "/admin/accounts",
      "/admin/providers",
      "/admin/bookings",
      "/admin/analytics",
      "/admin/reports",
      "/admin/audit-logs",
      "/blog",
    ],
  },
  HOTEL_MODERATOR: {
    side: ["/", "/account", "/hotels/manage"],
    menu: ["/", "/account", "/notifications", "/hotels/manage", "/blog"],
  },
};

for (const [role, lists] of Object.entries(expected)) {
  for (const where of ["side", "menu"]) {
    test(`${role} ${where} items`, () => {
      assert.deepEqual(hrefs(role, where), lists[where]);
    });
  }
}

test("moderator and admin pages are never offered to other roles", () => {
  const gated = {
    "/airline": "AIRLINE_MODERATOR",
    "/airline/flights": "AIRLINE_MODERATOR",
    "/airline/policies": "AIRLINE_MODERATOR",
    "/admin/airlines/new": "ADMIN",
    "/admin/hotels/new": "ADMIN",
    "/admin/accounts": "ADMIN",
    "/admin/providers": "ADMIN",
    "/admin/bookings": "ADMIN",
    "/admin/analytics": "ADMIN",
    "/admin/reports": "ADMIN",
    "/admin/audit-logs": "ADMIN",
    "/hotels/manage": "HOTEL_MODERATOR",
    "/blog/mine": "USER",
    "/flights/bookings": "USER",
    "/hotels/bookings": "USER",
    "/favourites": "USER",
  };
  for (const [href, owner] of Object.entries(gated)) {
    const item = mainNav.find((entry) => entry.href === href);
    assert.ok(item, `${href} is in mainNav`);
    assert.deepEqual([...item.roles], [owner], `${href} is only for ${owner}`);
  }
});

test("every nav label exists in en, ar and de", () => {
  for (const locale of ["en", "ar", "de"]) {
    const messages = JSON.parse(
      readFileSync(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8"),
    );
    for (const item of mainNav) {
      const label = messages.Nav[item.key];
      assert.equal(typeof label, "string", `${locale}: Nav.${item.key}`);
      assert.notEqual(label.trim(), "", `${locale}: Nav.${item.key} is empty`);
    }
  }
});

test("every nav href has a page", () => {
  // Every entry has a page now (/account arrived with the account pages, #107).
  const knownMissing = new Set([]);
  const site = new URL("../app/[locale]/(site)/", import.meta.url);
  for (const { href } of mainNav) {
    if (knownMissing.has(href)) continue;
    const page = new URL(`.${href === "/" ? "" : href}/page.tsx`, site);
    assert.ok(existsSync(page), `${href} has no page.tsx under (site)/`);
  }
});

test("isNavItemActive matches sub-pages but not the home page", () => {
  assert.equal(isNavItemActive("/airline/flights/new", "/airline/flights"), true);
  assert.equal(isNavItemActive("/airline/flights", "/airline"), true);
  assert.equal(isNavItemActive("/airlines", "/airline"), false);
  assert.equal(isNavItemActive("/airline", "/"), false);
});
