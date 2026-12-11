// Visible reviews of the hotel, newest first (HTL-24), ten per page with the shared Pager. The
// page number is `reviewsPage` in the URL, so it never clashes with the stay or the search.

import { MessageSquareIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Pager } from "@/components/common/pager";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "@/components/common/page-shell";
import { ErrorState } from "@/components/common/state-panels";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Settled } from "@/lib/api";
import { errorCodeOf } from "../lib/errors";
import { hotelRoutes } from "../lib/routes";
import type { HotelReviewList } from "../lib/types";
import { detailsQuery, type DetailsStay } from "./details-query";
import { ReviewCard, ReviewReportSlot } from "./review-card";

type HotelReviewsProps = {
  hotelId: string;
  reviews: Promise<Settled<HotelReviewList>>;
  /** Kept in the pager's links, so paging the reviews keeps the rooms for the same stay. */
  stay: DetailsStay;
};

export async function HotelReviews({ hotelId, reviews, stay }: HotelReviewsProps) {
  const [result, t] = await Promise.all([reviews, getTranslations("Hotels")]);

  return (
    <section aria-labelledby="hotel-reviews-title" className="flex flex-col gap-5">
      <SectionHeading
        title={<span id="hotel-reviews-title">{t("details.reviewsTitle")}</span>}
        aside={
          result.ok ? (
            <p className="text-sm text-muted-foreground tabular-nums">
              {/* ratingCount, not ratingAverage: the list sends 0, not null, when unrated. */}
              {t("results.reviews", { count: result.value.ratingCount })}
            </p>
          ) : null
        }
      />

      {!result.ok ? (
        <ErrorState
          title={t("states.errorTitle")}
          description={t(`errors.${errorCodeOf(result.error)}`)}
        />
      ) : result.value.meta.totalItems === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MessageSquareIcon />
            </EmptyMedia>
            <EmptyTitle>{t("details.reviewsEmptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("details.reviewsEmptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : result.value.items.length === 0 ? (
        // A reviewsPage past the last page (an old link): the API answers an empty page.
        <Button asChild variant="outline" className="w-fit">
          <Link href={{ pathname: hotelRoutes.details(hotelId), query: detailsQuery(stay) }}>
            {t("details.firstReviewsPage")}
          </Link>
        </Button>
      ) : (
        <>
          <ol className="flex flex-col gap-3">
            {result.value.items.map((review) => (
              <li key={review.id}>
                {/*
                  GEN-09: Fares's shared ReportAction (#114) for signed-in users, a sign-in link
                  for visitors. The list does not say who wrote a review, so it shows on every
                  review; the backend refuses a report of one's own review
                  (CANNOT_REPORT_OWN_CONTENT), which the shared component translates.
                */}
                <ReviewCard
                  review={review}
                  actions={<ReviewReportSlot reviewId={review.id} hotelId={hotelId} />}
                />
              </li>
            ))}
          </ol>
          <Pager
            meta={result.value.meta}
            label={t("details.reviewsPages")}
            previousLabel={t("common.previous")}
            nextLabel={t("common.next")}
            pageLabel={t("common.pageOf", {
              page: result.value.meta.page,
              total: result.value.meta.totalPages,
            })}
            hrefFor={(page) => ({
              pathname: hotelRoutes.details(hotelId),
              query: detailsQuery(stay, page),
            })}
          />
        </>
      )}
    </section>
  );
}

/** Placeholder of the reviews while they load. */
export function HotelReviewsSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      <Skeleton className="h-8 w-48" />
      {Array.from({ length: 2 }, (_, index) => (
        <Skeleton key={index} className="h-28 w-full rounded-xl" />
      ))}
    </div>
  );
}
