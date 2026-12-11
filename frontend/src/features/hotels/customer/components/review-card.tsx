"use client";

// One visible review (HTL-24): the author, the rating as stars, the date, the comment when
// there is one, and the hotel's reply when there is one. A client module because of the report
// slot below, which reads the session.

import { FlagIcon, MessageSquareReplyIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/components/session-provider";
import { ReportAction } from "@/features/shared/report/report-action";
import { Link } from "@/i18n/navigation";
import { hotelRoutes, signInHref } from "../lib/routes";
import type { HotelReviewItem } from "../lib/types";
import { StarRow } from "./star-row";

type ReviewCardProps = {
  review: HotelReviewItem;
  /**
   * Actions on this review. GEN-09: the hotel page passes the shared ReportAction.
   */
  actions?: React.ReactNode;
};

export function ReviewCard({ review, actions }: ReviewCardProps) {
  const t = useTranslations("Hotels");
  const locale = useLocale();

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            <bdi>{review.author.name}</bdi>
          </p>
          <StarRow
            count={review.rating}
            label={t("results.ratingValue", { rating: String(review.rating) })}
          />
        </div>
        <div className="flex items-center gap-2">
          <time dateTime={review.createdAt} className="text-sm text-muted-foreground">
            {formatReviewDate(review.createdAt, locale)}
          </time>
          {actions}
        </div>
      </div>

      {review.comment ? (
        <p className="text-sm whitespace-pre-line">
          <bdi>{review.comment}</bdi>
        </p>
      ) : null}

      {review.reply ? <HotelReplyBlock reply={review.reply} /> : null}
    </article>
  );
}

/**
 * GEN-09: "Report" on a review. Signed-in users get the shared ReportAction; visitors get a
 * sign-in link back to this hotel page instead (as on a public itinerary), so they are not
 * sent through the form first. Nothing while the session loads. An unreachable session
 * ("error") counts as a visitor, as in the shell.
 */
export function ReviewReportSlot({ reviewId, hotelId }: { reviewId: string; hotelId: string }) {
  const t = useTranslations("Community.report");
  const { state } = useSession();

  if (state.status === "loading") return null;
  if (state.status === "user") return <ReportAction targetType="REVIEW" targetId={reviewId} />;
  return (
    <Button asChild variant="ghost" size="sm">
      <Link href={signInHref(hotelRoutes.details(hotelId))}>
        <FlagIcon />
        {t("open")}
      </Link>
    </Button>
  );
}

/** The hotel's reply under a review: on the hotel page and under the traveller's own review. */
export function HotelReplyBlock({ reply }: { reply: { body: string; repliedAt: string } }) {
  const t = useTranslations("Hotels");
  const locale = useLocale();

  return (
    <div className="flex flex-col gap-1.5 border-s-2 border-border ps-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        <MessageSquareReplyIcon aria-hidden="true" className="size-3.5 rtl:-scale-x-100" />
        {t("details.hotelReply")}
        <span aria-hidden="true">·</span>
        <time dateTime={reply.repliedAt} className="font-normal tracking-normal normal-case">
          {formatReviewDate(reply.repliedAt, locale)}
        </time>
      </p>
      <p className="text-sm whitespace-pre-line">
        <bdi>{reply.body}</bdi>
      </p>
    </div>
  );
}

/**
 * "12 Nov 2026" in the page's language, read in UTC so the server and every browser show the
 * same day. Latin digits, like the rest of the hotel pages.
 */
export function formatReviewDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(iso));
}
