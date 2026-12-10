"use client";

// "Your review" on the booking page of a finished stay (HTL-23): the form to rate the stay
// when there is no review yet, the review with Edit and Delete while it is VISIBLE, or a note
// when a moderator removed it (GEN-10). Whether a review may be posted, edited or deleted is
// decided by the backend; this only shows its answers (GEN-13).

import { useEffect, useId, useRef, useState } from "react";
import { Loader2Icon, PencilIcon, ShieldAlertIcon, StarIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { errorCodeOf, type HotelErrorCode } from "../lib/errors";
import {
  createHotelReview,
  deleteHotelReview,
  getMyHotelReview,
  updateHotelReview,
} from "../lib/queries";
import type { HotelReview, UpdateHotelReviewRequest } from "../lib/types";
import { InlineAlert } from "./booking-parts";
import { formatReviewDate, HotelReplyBlock } from "./review-card";
import { StarRow } from "./star-row";

/** CreateHotelReviewDto / UpdateHotelReviewDto: rating 1 to 5, comment MaxLength(1000). */
const RATINGS = [1, 2, 3, 4, 5] as const;
const MAX_COMMENT_LENGTH = 1000;

/** The id the My stays link points to ("#your-review"). */
export const REVIEW_SECTION_ID = "your-review";

/** An answer, tagged with the load it answers, so a reload shows the skeleton again. */
type Loaded = { load: number } & (
  | { kind: "none" }
  | { kind: "review"; review: HotelReview }
  | { kind: "error"; code: HotelErrorCode }
);

export function ReviewSection({ bookingId }: { bookingId: string }) {
  const t = useTranslations("Hotels");
  const [load, setLoad] = useState(0);
  const [result, setResult] = useState<Loaded | null>(null);
  const [editing, setEditing] = useState(false);
  const scrolled = useRef(false);

  useEffect(() => {
    let active = true;
    getMyHotelReview(bookingId)
      .then((review) => {
        if (active) setResult({ load, kind: "review", review });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const code = errorCodeOf(error);
        // Both "Review not found" and "Hotel booking not found" are 404 NOT_FOUND, and ApiError
        // keeps only the code. This page has just loaded this booking as the user's own
        // (GET /api/hotel-bookings/{id}), so here a 404 means the booking has no review yet.
        setResult(code === "NOT_FOUND" ? { load, kind: "none" } : { load, kind: "error", code });
      });
    return () => {
      active = false;
    };
  }, [bookingId, load]);

  const state = result?.load === load ? result : null;

  // Opened from My stays ("Review your stay"): bring the section into view once it is ready.
  useEffect(() => {
    if (state === null || scrolled.current) return;
    scrolled.current = true;
    if (window.location.hash === `#${REVIEW_SECTION_ID}`) {
      document.getElementById(REVIEW_SECTION_ID)?.scrollIntoView({ block: "start" });
    }
  }, [state]);

  function reload() {
    setEditing(false);
    setLoad((current) => current + 1);
  }

  async function create(rating: number, comment: string) {
    try {
      const review = await createHotelReview(bookingId, {
        rating,
        ...(comment ? { comment } : {}),
      });
      setResult({ load, kind: "review", review });
      toast.success(t("review.posted"));
    } catch (error) {
      // Already reviewed (another tab): show the review the backend has.
      if (errorCodeOf(error) === "CONFLICT") {
        toast.info(t("review.alreadyReviewed"));
        reload();
        return;
      }
      throw error;
    }
  }

  async function save(review: HotelReview, rating: number, comment: string) {
    // Only what changed; the form keeps Save disabled while nothing did.
    const changes: UpdateHotelReviewRequest = {
      ...(rating !== review.rating ? { rating } : {}),
      ...(comment !== (review.comment ?? "") ? { comment } : {}),
    };
    try {
      const updated = await updateHotelReview(review._id, changes);
      setResult({ load, kind: "review", review: updated });
      setEditing(false);
      toast.success(t("review.updated"));
    } catch (error) {
      // No longer VISIBLE (a moderator acted) or gone: show the backend's state.
      if (errorCodeOf(error) === "NOT_FOUND") {
        toast.error(t("review.gone"));
        reload();
        return;
      }
      throw error;
    }
  }

  async function remove(review: HotelReview) {
    try {
      await deleteHotelReview(review._id);
      setResult({ load, kind: "none" });
      toast.success(t("review.deleted"));
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === "NOT_FOUND") {
        toast.error(t("review.gone"));
        reload();
        return;
      }
      // ConfirmDialog stays open so the traveller can try again (DESIGN.md).
      toast.error(t(`errors.${code}`));
      throw error;
    }
  }

  return (
    <section
      id={REVIEW_SECTION_ID}
      aria-labelledby="hotel-review-title"
      className="flex scroll-mt-24 flex-col gap-5 rounded-xl border border-border bg-card p-5 md:p-6"
    >
      <h2 id="hotel-review-title" className="text-lg font-semibold tracking-tight">
        {t("review.title")}
      </h2>

      {state === null ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : null}

      {state?.kind === "error" ? (
        <InlineAlert>
          <p>{t(`errors.${state.code}`)}</p>
          <Button variant="outline" className="w-fit" onClick={reload}>
            {t("common.tryAgain")}
          </Button>
        </InlineAlert>
      ) : null}

      {state?.kind === "none" ? (
        <>
          <p className="text-sm text-muted-foreground">{t("review.intro")}</p>
          <ReviewForm
            submitLabel={t("review.post")}
            pendingLabel={t("review.posting")}
            onSubmit={create}
          />
        </>
      ) : null}

      {state?.kind === "review" && state.review.moderationState !== "VISIBLE" ? (
        <>
          <p className="flex items-start gap-2 text-sm">
            <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            <span>{t("review.moderated")}</span>
          </p>
          <MyReview review={state.review} muted />
        </>
      ) : null}

      {state?.kind === "review" && state.review.moderationState === "VISIBLE" && editing ? (
        <ReviewForm
          initial={{ rating: state.review.rating, comment: state.review.comment ?? "" }}
          submitLabel={t("review.save")}
          pendingLabel={t("review.saving")}
          onSubmit={(rating, comment) => save(state.review, rating, comment)}
          onCancel={() => setEditing(false)}
        />
      ) : null}

      {state?.kind === "review" && state.review.moderationState === "VISIBLE" && !editing ? (
        <>
          <MyReview review={state.review} />
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => setEditing(true)}>
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              {t("review.edit")}
            </Button>
            <ConfirmDialog
              trigger={
                <Button variant="outline">
                  <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                  {t("review.delete")}
                </Button>
              }
              title={t("review.deleteTitle")}
              description={t("review.deleteDescription")}
              confirmLabel={t("review.deleteConfirm")}
              cancelLabel={t("review.keep")}
              onConfirm={() => remove(state.review)}
            />
          </div>
        </>
      ) : null}
    </section>
  );
}

/** The traveller's own review as the hotel page shows it, with the hotel's reply. */
function MyReview({ review, muted = false }: { review: HotelReview; muted?: boolean }) {
  const t = useTranslations("Hotels");
  const locale = useLocale();

  return (
    <div className={cn("flex flex-col gap-3", muted && "text-muted-foreground")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StarRow
          count={review.rating}
          label={t("results.ratingValue", { rating: String(review.rating) })}
          className="[&_svg]:size-4"
        />
        <time dateTime={review.createdAt} className="text-sm text-muted-foreground">
          {formatReviewDate(review.createdAt, locale)}
        </time>
      </div>
      {review.comment ? (
        <p className="text-sm whitespace-pre-line">
          <bdi>{review.comment}</bdi>
        </p>
      ) : null}
      {review.reply ? <HotelReplyBlock reply={review.reply} /> : null}
    </div>
  );
}

type ReviewFormProps = {
  /** The review being edited; absent for a new review. */
  initial?: { rating: number; comment: string };
  submitLabel: string;
  pendingLabel: string;
  /** Sends the review; rejects with the ApiError to show. The comment is trimmed. */
  onSubmit: (rating: number, comment: string) => Promise<void>;
  onCancel?: () => void;
};

type FormProblems = { rating?: boolean; comment?: boolean; general?: string };

/** The rating (an accessible radio group of stars) and the optional comment. */
function ReviewForm({ initial, submitLabel, pendingLabel, onSubmit, onCancel }: ReviewFormProps) {
  const t = useTranslations("Hotels");
  const id = useId();
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [busy, setBusy] = useState(false);
  // A ref as well as state: a second click in the same frame must not send twice.
  const sending = useRef(false);
  const [problems, setProblems] = useState<FormProblems>({});

  const trimmed = comment.trim();
  const changed =
    !initial || rating !== initial.rating || trimmed !== initial.comment.trim();
  const canSend = rating !== null && changed && !busy;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || rating === null || !changed) return;
    sending.current = true;
    setBusy(true);
    setProblems({});
    try {
      await onSubmit(rating, trimmed);
    } catch (error) {
      const code = errorCodeOf(error);
      const fields =
        code === "VALIDATION_FAILED" && error instanceof ApiError
          ? error.fieldErrors.map((fieldError) => fieldError.field)
          : [];
      const ratingField = fields.includes("rating");
      const commentField = fields.includes("comment");
      setProblems({
        rating: ratingField,
        comment: commentField,
        // A VALIDATION_FAILED about the booking itself (not finished): say why.
        general:
          ratingField || commentField
            ? undefined
            : code === "VALIDATION_FAILED"
              ? t("review.notReviewable")
              : t(`errors.${code}`),
      });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={problems.rating ? `${id}-rating-error` : undefined}
        disabled={busy}
      >
        <legend className="mb-2 text-sm font-medium">{t("review.ratingLabel")}</legend>
        {/* Native radios: arrow keys move the choice; the row runs from the start side. */}
        <div className="flex items-center gap-1">
          {RATINGS.map((value) => {
            const filled = rating !== null && value <= rating;
            return (
              <label
                key={value}
                className="relative cursor-pointer rounded-md p-1 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:disabled]:cursor-not-allowed"
              >
                <input
                  type="radio"
                  name={`${id}-rating`}
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="sr-only"
                />
                <StarIcon
                  aria-hidden="true"
                  className={cn(
                    "size-7 transition-colors motion-reduce:transition-none",
                    filled ? "fill-current text-foreground" : "text-muted-foreground",
                  )}
                />
                <span className="sr-only">
                  {t("results.ratingValue", { rating: String(value) })}
                </span>
              </label>
            );
          })}
          <span aria-hidden="true" className="ms-2 text-sm text-muted-foreground">
            {rating !== null ? (
              <span dir="ltr" className="font-mono tabular-nums">
                {rating}/5
              </span>
            ) : (
              t("review.chooseRating")
            )}
          </span>
        </div>
        {problems.rating ? (
          <FieldError id={`${id}-rating-error`}>{t("review.ratingInvalid")}</FieldError>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-comment`} className="text-sm font-medium">
          {t("review.commentLabel")}
        </label>
        <Textarea
          id={`${id}-comment`}
          value={comment}
          maxLength={MAX_COMMENT_LENGTH}
          rows={4}
          disabled={busy}
          aria-invalid={problems.comment ? true : undefined}
          aria-describedby={`${id}-comment-count${problems.comment ? ` ${id}-comment-error` : ""}`}
          onChange={(event) => setComment(event.target.value)}
        />
        <p id={`${id}-comment-count`} className="text-xs text-muted-foreground">
          {t("review.commentCount", { count: comment.length, max: MAX_COMMENT_LENGTH })}
        </p>
        {problems.comment ? (
          <FieldError id={`${id}-comment-error`}>
            {t("review.commentInvalid", { max: MAX_COMMENT_LENGTH })}
          </FieldError>
        ) : null}
      </div>

      {problems.general ? <InlineAlert>{problems.general}</InlineAlert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!canSend}>
          {busy ? (
            <Loader2Icon
              data-icon="inline-start"
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : null}
          {busy ? pendingLabel : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            {t("review.cancelEdit")}
          </Button>
        ) : null}
        {initial && !changed ? (
          <p className="text-sm text-muted-foreground">{t("review.nothingChanged")}</p>
        ) : null}
      </div>
    </form>
  );
}
