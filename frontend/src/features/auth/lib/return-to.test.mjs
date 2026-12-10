// Unit tests for the sign-in page's returnTo check (ACC-10): only same-site relative paths, no
// open redirect. Run with `npm test` (Node's built-in test runner strips the TypeScript types).

import { test } from "node:test";
import assert from "node:assert/strict";
import { currentReturnTo, DEFAULT_RETURN_TO, safeReturnTo } from "./return-to.ts";
import { passwordProblem } from "./password.ts";

const locales = ["en", "ar", "de"];
const check = (value) => safeReturnTo(value, locales);

test("keeps same-site paths with their query and hash", () => {
  assert.equal(check("/flights"), "/flights");
  assert.equal(check("/flights/book?flightId=abc&cabin=ECONOMY"), "/flights/book?flightId=abc&cabin=ECONOMY");
  assert.equal(check("/hotels/bookings/123#details"), "/hotels/bookings/123#details");
  assert.equal(check("/"), "/");
});

test("drops a locale prefix, which the router adds itself", () => {
  assert.equal(check("/en/flights"), "/flights");
  assert.equal(check("/ar/airline/flights?page=2"), "/airline/flights?page=2");
  assert.equal(check("/de"), "/");
  // Only a whole first segment is a locale.
  assert.equal(check("/english/page"), "/english/page");
});

test("takes the first value when the param is repeated", () => {
  assert.equal(check(["/flights", "https://evil.example"]), "/flights");
});

test("rejects other origins and anything that is not a relative path", () => {
  const rejected = [
    undefined,
    null,
    "",
    "flights",
    "https://evil.example/flights",
    "//evil.example/flights",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/%0a/evil",
    "javascript:alert(1)",
    "/" + "a".repeat(2048),
    [],
  ];
  for (const value of rejected) {
    const result = check(value);
    assert.ok(
      result === DEFAULT_RETURN_TO || (typeof value === "string" && result.startsWith("/") && !result.startsWith("//")),
      `${JSON.stringify(value)} gave ${result}`,
    );
  }
  assert.equal(check("https://evil.example/flights"), DEFAULT_RETURN_TO);
  assert.equal(check("//evil.example/flights"), DEFAULT_RETURN_TO);
  assert.equal(check("/\\evil.example"), DEFAULT_RETURN_TO);
  assert.equal(check("/\t/evil.example"), DEFAULT_RETURN_TO);
  assert.equal(check("javascript:alert(1)"), DEFAULT_RETURN_TO);
});

test("never leads back to the sign-in or registration page", () => {
  assert.equal(check("/login"), DEFAULT_RETURN_TO);
  assert.equal(check("/en/login?returnTo=/flights"), DEFAULT_RETURN_TO);
  assert.equal(check("/register"), DEFAULT_RETURN_TO);
  assert.equal(check("/loginhelp"), "/loginhelp");
});

test("currentReturnTo reads the browser location", () => {
  assert.equal(
    currentReturnTo({ pathname: "/ar/admin/airlines/new", search: "?x=1" }, locales),
    "/admin/airlines/new?x=1",
  );
});

test("password rules mirror the backend", () => {
  assert.equal(passwordProblem("short1"), "tooShort");
  assert.equal(passwordProblem("12345678"), "needsLetter");
  assert.equal(passwordProblem("abcdefgh"), "needsDigit");
  assert.equal(passwordProblem("Travel2026"), null);
  assert.equal(passwordProblem("كلمةسر2026"), null);
  assert.equal(passwordProblem("a1" + "é".repeat(40)), "tooLong");
});

test("rejects a second slash left behind by the locale prefix", () => {
  assert.equal(check("/en//evil.example/steal"), DEFAULT_RETURN_TO);
  assert.equal(check("/ar/..//evil.example"), DEFAULT_RETURN_TO);
  assert.equal(check("/de//"), DEFAULT_RETURN_TO);
});
