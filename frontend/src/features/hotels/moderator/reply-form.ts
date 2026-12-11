// HTL-26: rules of the moderator's reply to a review, the same as ReplyReviewDto (backend/src/
// reviews/dto/review.dto.ts): a non-empty string of at most 1000 characters, stored trimmed.
// Pure, so reply-form.test.mjs runs it with Node's test runner.

/** @MaxLength(1000) on ReplyReviewDto.body. */
export const MAX_REPLY_LENGTH = 1000

export type ReplyProblem = "required" | "tooLong"

/** What is wrong with a draft, or null when it can be sent. */
export function replyProblem(draft: string): ReplyProblem | null {
  const body = draft.trim()
  if (body.length === 0) return "required"
  if (body.length > MAX_REPLY_LENGTH) return "tooLong"
  return null
}

/** The body to send: trimmed, as the backend stores it. */
export function replyBody(draft: string): string {
  return draft.trim()
}

/** Saving would change nothing: the draft is the reply already shown. */
export function replyUnchanged(draft: string, current: string | undefined): boolean {
  return current !== undefined && replyBody(draft) === current
}
