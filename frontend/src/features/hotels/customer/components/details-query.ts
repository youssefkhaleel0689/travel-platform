// The query of the hotel details page (/hotels/[hotelId]): the stay, with the same names as the
// search (the search card links here with them), and the reviews page as `reviewsPage` so it
// never clashes with the search's own `page`. Shared by the server sections and the client
// stay form, so it has no React and no clock.

import {
  first,
  stayProblem,
  type RawSearchParams,
  type SearchCriteria,
} from "../lib/search-params";

export type DetailsStay = Pick<
  SearchCriteria,
  "checkInDate" | "checkOutDate" | "guestCount" | "roomCount"
>;

/** A date field of the stay form and the message key (Hotels.search.errors) it shows. */
export type StayDateErrors = Partial<
  Record<"checkInDate" | "checkOutDate", "chooseDate" | "checkInInPast" | "checkOutBeforeCheckIn">
>;

/**
 * stayProblem placed on the field it concerns. With `markMissing` false, empty dates are not
 * an error: the page has simply not been given a stay yet.
 */
export function stayDateErrors(
  stay: Pick<DetailsStay, "checkInDate" | "checkOutDate">,
  today: string,
  markMissing = true,
): StayDateErrors {
  const problem = stayProblem(stay, today);
  if (problem === "chooseDates") {
    if (!markMissing) return {};
    return {
      ...(stay.checkInDate ? {} : { checkInDate: "chooseDate" }),
      ...(stay.checkOutDate ? {} : { checkOutDate: "chooseDate" }),
    };
  }
  if (problem === "checkInInPast") return { checkInDate: "checkInInPast" };
  if (problem === "checkOutBeforeCheckIn") return { checkOutDate: "checkOutBeforeCheckIn" };
  return {};
}

/** reviewsPage from the URL: a whole number from 1, else 1. */
export function readReviewsPage(params: RawSearchParams): number {
  const value = first(params.reviewsPage);
  const page = Number(value);
  return /^\d+$/.test(value) && page >= 1 && page <= 100_000 ? page : 1;
}

/** The details page's query values: the stay when there is one, and reviewsPage when not 1. */
export function detailsQuery(stay: DetailsStay, reviewsPage = 1): Record<string, string> {
  const query: Record<string, string> = {};
  if (stay.checkInDate) query.checkInDate = stay.checkInDate;
  if (stay.checkOutDate) query.checkOutDate = stay.checkOutDate;
  if (stay.checkInDate || stay.checkOutDate) {
    query.guestCount = String(stay.guestCount);
    if (stay.roomCount !== 1) query.roomCount = String(stay.roomCount);
  }
  if (reviewsPage !== 1) query.reviewsPage = String(reviewsPage);
  return query;
}
