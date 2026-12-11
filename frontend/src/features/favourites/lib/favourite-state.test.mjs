// Unit tests for the favourites helpers (BON-02). Run with `npm test` (Node's built-in test
// runner strips the TypeScript types of favourite-state.ts itself).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  favouriteKey,
  savedKeys,
  splitFavourites,
  startToggle,
  withSaved,
} from "./favourite-state.ts";

const hotel = { id: "f1", type: "HOTEL", targetId: "h1", label: "Nile View" };
const itinerary = { id: "f2", type: "ITINERARY", targetId: "i1", label: "Cairo in 3 days" };

test("keys separate hotels from itineraries with the same id", () => {
  assert.notEqual(favouriteKey("HOTEL", "x"), favouriteKey("ITINERARY", "x"));
  assert.deepEqual([...savedKeys([hotel, itinerary])], ["HOTEL:h1", "ITINERARY:i1"]);
});

test("withSaved returns a new set and leaves the input alone", () => {
  const keys = new Set(["HOTEL:h1"]);
  const added = withSaved(keys, "HOTEL:h2", true);
  const removed = withSaved(keys, "HOTEL:h1", false);
  assert.deepEqual([...keys], ["HOTEL:h1"]);
  assert.deepEqual([...added], ["HOTEL:h1", "HOTEL:h2"]);
  assert.deepEqual([...removed], []);
});

test("a click on an unsaved item saves it, and the rollback unsaves it", () => {
  const step = startToggle(new Set(), new Set(), "HOTEL:h1");
  assert.ok(step);
  assert.equal(step.saving, true);
  assert.deepEqual([...step.optimistic], ["HOTEL:h1"]);
  assert.deepEqual([...step.rollback(step.optimistic)], []);
});

test("a click on a saved item removes it, and the rollback restores it", () => {
  const step = startToggle(new Set(["HOTEL:h1"]), new Set(), "HOTEL:h1");
  assert.ok(step);
  assert.equal(step.saving, false);
  assert.deepEqual([...step.optimistic], []);
  assert.deepEqual([...step.rollback(new Set())], ["HOTEL:h1"]);
});

test("the rollback keeps changes made to other items meanwhile", () => {
  const step = startToggle(new Set(), new Set(), "HOTEL:h1");
  assert.ok(step);
  const later = withSaved(step.optimistic, "ITINERARY:i1", true);
  assert.deepEqual([...step.rollback(later)], ["ITINERARY:i1"]);
});

test("no second request while one for the same item is running", () => {
  assert.equal(startToggle(new Set(), new Set(["HOTEL:h1"]), "HOTEL:h1"), null);
  assert.ok(startToggle(new Set(), new Set(["HOTEL:h1"]), "HOTEL:h2"));
});

test("the page splits hotels and itineraries and keeps the API's order", () => {
  const second = { ...hotel, id: "f3", targetId: "h2" };
  const { hotels, itineraries } = splitFavourites([hotel, itinerary, second]);
  assert.deepEqual(hotels.map((item) => item.id), ["f1", "f3"]);
  assert.deepEqual(itineraries.map((item) => item.id), ["f2"]);
});
