"use client"

// HTL-26 (bonus): the hotel's visible reviews (GET /api/hotels/:id/reviews, newest first, 10 per
// page) with a reply form under each. One reply per review: saving again replaces it
// (POST /api/reviews/:id/reply). The backend checks that this moderator manages the hotel.
// The reply shows with the same block as on the traveller's hotel page (HotelReplyBlock).

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { LoaderCircleIcon, MessageSquareIcon, MessageSquareReplyIcon } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { formatReviewDate, HotelReplyBlock } from "@/features/hotels/customer/components/review-card"
import { StarRow } from "@/features/hotels/customer/components/star-row"
import { createHotelApi, errorMessage } from "./"
import { MAX_REPLY_LENGTH, replyBody, replyProblem, replyUnchanged } from "./reply-form"
import type { ModeratorReview, ModeratorReviewsPage } from "./types"

type Translate = (key: string, opts?: Record<string, string | number>) => string

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; data: ModeratorReviewsPage }

export function ReviewsPanel({ hotelId }: { hotelId: string }) {
  // One client per hotel, as in the other panels (a new object per render re-runs the effect).
  const api = useMemo(() => createHotelApi(hotelId), [hotelId])
  const t = useTranslations("HotelModerator")
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; state: LoadState } | null>(null)
  const key = `${page}:${attempt}`
  const state: LoadState = result?.key === key ? result.state : { kind: "loading" }

  // setState runs in the promise callbacks, never in the effect body itself.
  useEffect(() => {
    let active = true
    api
      .listReviews(page)
      .then((data) => active && setResult({ key, state: { kind: "loaded", data } }))
      .catch(
        (error: unknown) =>
          active &&
          setResult({ key, state: { kind: "error", message: errorMessage(t as Translate, error) } }),
      )
    return () => {
      active = false
    }
  }, [api, page, key, t])

  function onSaved(reviewId: string, reply: { body: string; repliedAt: string }) {
    setResult((current) =>
      current && current.state.kind === "loaded"
        ? {
            key: current.key,
            state: {
              kind: "loaded",
              data: {
                ...current.state.data,
                items: current.state.data.items.map((item) =>
                  item.id === reviewId ? { ...item, reply } : item,
                ),
              },
            },
          }
        : current,
    )
  }

  return (
    <Card className="flex flex-col gap-4">
      <CardHeader>
        <CardTitle>{t("reviews.heading")}</CardTitle>
        <CardDescription>{t("reviews.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {state.kind === "loading" ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : state.kind === "error" ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-border p-4">
            <p className="text-sm text-destructive">{state.message}</p>
            <Button variant="outline" size="sm" onClick={() => setAttempt((value) => value + 1)}>
              {t("reviews.tryAgain")}
            </Button>
          </div>
        ) : state.data.items.length === 0 ? (
          <Empty className="border border-border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareIcon />
              </EmptyMedia>
              <EmptyTitle>{t("reviews.empty.title")}</EmptyTitle>
              <EmptyDescription>{t("reviews.empty.description")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ol className="flex flex-col gap-3">
              {state.data.items.map((review) => (
                <li key={review.id}>
                  <ReviewItem review={review} api={api} onSaved={onSaved} />
                </li>
              ))}
            </ol>
            {state.data.meta.totalPages > 1 ? (
              <nav aria-label={t("reviews.pagesLabel")} className="flex items-center justify-between gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!state.data.meta.hasPreviousPage}
                  aria-label={t("pagination.previousAria")}
                  onClick={() => setPage((value) => value - 1)}
                >
                  {t("pagination.previous")}
                </Button>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {t("reviews.pageOf", { page: state.data.meta.page, total: state.data.meta.totalPages })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!state.data.meta.hasNextPage}
                  aria-label={t("pagination.nextAria")}
                  onClick={() => setPage((value) => value + 1)}
                >
                  {t("pagination.next")}
                </Button>
              </nav>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}

type ReviewItemProps = {
  review: ModeratorReview
  api: ReturnType<typeof createHotelApi>
  onSaved: (reviewId: string, reply: { body: string; repliedAt: string }) => void
}

function ReviewItem({ review, api, onSaved }: ReviewItemProps) {
  const t = useTranslations("HotelModerator")
  const tHotels = useTranslations("Hotels")
  const locale = useLocale()
  const [editing, setEditing] = useState(false)

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            <bdi>{review.author.name}</bdi>
          </p>
          <StarRow
            count={review.rating}
            label={tHotels("results.ratingValue", { rating: String(review.rating) })}
          />
        </div>
        <time dateTime={review.createdAt} className="text-sm text-muted-foreground">
          {formatReviewDate(review.createdAt, locale)}
        </time>
      </div>

      {review.comment ? (
        <p className="text-sm whitespace-pre-line">
          <bdi>{review.comment}</bdi>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t("reviews.noComment")}</p>
      )}

      {review.reply && !editing ? <HotelReplyBlock reply={review.reply} /> : null}

      {editing ? (
        <ReplyForm
          reviewId={review.id}
          current={review.reply?.body}
          api={api}
          onCancel={() => setEditing(false)}
          onSaved={(reply) => {
            onSaved(review.id, reply)
            setEditing(false)
          }}
        />
      ) : (
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setEditing(true)}>
          <MessageSquareReplyIcon className="rtl:-scale-x-100" />
          {review.reply ? t("reviews.editReply") : t("reviews.reply")}
        </Button>
      )}
    </article>
  )
}

type ReplyFormProps = {
  reviewId: string
  current: string | undefined
  api: ReturnType<typeof createHotelApi>
  onCancel: () => void
  onSaved: (reply: { body: string; repliedAt: string }) => void
}

function ReplyForm({ reviewId, current, api, onCancel, onSaved }: ReplyFormProps) {
  const t = useTranslations("HotelModerator")
  const [draft, setDraft] = useState(current ?? "")
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const problem = replyProblem(draft)
  const fieldId = `reply-${reviewId}`
  const showProblem = submitted && problem !== null

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setServerError(null)
    if (problem) return
    if (replyUnchanged(draft, current)) {
      onCancel()
      return
    }
    setPending(true)
    try {
      const body = replyBody(draft)
      const saved = await api.replyToReview(reviewId, body)
      // The answer is the saved review; fall back to what was sent if its reply is missing.
      onSaved(saved.reply ?? { body, repliedAt: new Date().toISOString() })
      toast.success(t("reviews.saved"))
    } catch (error) {
      setServerError(errorMessage(t as Translate, error))
      setPending(false)
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-3">
      <Field data-invalid={showProblem || undefined}>
        <FieldLabel htmlFor={fieldId}>{t("reviews.replyLabel")}</FieldLabel>
        <Textarea
          id={fieldId}
          rows={4}
          maxLength={MAX_REPLY_LENGTH}
          value={draft}
          aria-invalid={showProblem || undefined}
          disabled={pending}
          onChange={(event) => setDraft(event.target.value)}
        />
        <FieldDescription>
          {current !== undefined ? `${t("reviews.replaces")} ` : null}
          <span dir="ltr" className="font-mono tabular-nums">
            {draft.length}/{MAX_REPLY_LENGTH}
          </span>
        </FieldDescription>
        {showProblem ? (
          <FieldError>
            {problem === "required"
              ? t("reviews.required")
              : t("reviews.tooLong", { max: MAX_REPLY_LENGTH })}
          </FieldError>
        ) : null}
      </Field>
      {serverError ? <FieldError>{serverError}</FieldError> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" /> : null}
          {t("buttons.save")}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onCancel}>
          {t("buttons.cancel")}
        </Button>
      </div>
    </form>
  )
}
