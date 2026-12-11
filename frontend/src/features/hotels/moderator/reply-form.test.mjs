// Unit tests for the review reply rules (HTL-26). Run with `npm test` (Node's built-in test
// runner strips the TypeScript types of reply-form.ts itself).

import { test } from "node:test"
import assert from "node:assert/strict"
import { MAX_REPLY_LENGTH, replyBody, replyProblem, replyUnchanged } from "./reply-form.ts"

test("an empty or blank reply is required", () => {
  assert.equal(replyProblem(""), "required")
  assert.equal(replyProblem("   \n  "), "required")
})

test("the limit is the DTO's 1000 characters, counted after trimming", () => {
  assert.equal(MAX_REPLY_LENGTH, 1000)
  assert.equal(replyProblem("a".repeat(1000)), null)
  assert.equal(replyProblem(`  ${"a".repeat(1000)}  `), null)
  assert.equal(replyProblem("a".repeat(1001)), "tooLong")
})

test("the body sent is trimmed", () => {
  assert.equal(replyBody("  Thank you!\n"), "Thank you!")
})

test("a draft equal to the current reply changes nothing", () => {
  assert.equal(replyUnchanged(" Thanks ", "Thanks"), true)
  assert.equal(replyUnchanged("Thanks a lot", "Thanks"), false)
  assert.equal(replyUnchanged("Thanks", undefined), false)
})
