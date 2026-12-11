# Hotels: traveller pages (B2, Youssef)

Hotel search, hotel details with policies, reviews and available rooms, the booking page with
the room hold, "My hotel bookings", cancellation and reviews.
Requirement IDs: HTL-02, HTL-11, HTL-12, HTL-15, HTL-16, HTL-18, HTL-20, HTL-21, HTL-23,
HTL-24, GEN-06, GEN-11.

Built so far: the data layer (`lib/`, `Hotels.errors`), the search page `/hotels`, the
hotel details page `/hotels/[hotelId]` with room selection, the booking page `/hotels/book`
with the room hold, My stays `/hotels/bookings`, and the booking page
`/hotels/bookings/[bookingId]` (status, hold countdown, confirmation, cancellation, and the
traveller's review of a finished stay).

## Routes

| Route | Page | API |
| --- | --- | --- |
| `/hotels` (built) | Search form and results | `GET /api/cities`, `GET /api/countries`, `GET /api/hotels/search` |
| `/hotels/[hotelId]` (built) | Hotel details, policies, reviews, available rooms | `GET /api/hotels/:id`, `/policies`, `/reviews`, `/rooms/available` |
| `/hotels/book` (built) | Guests per room, summary, room hold | `GET /api/auth/me`, `GET /api/hotels/:id`, `/policies`, `/rooms/available`, `POST /api/hotel-bookings` |
| `/hotels/bookings` (built) | My stays: Upcoming, Past, Cancelled | `GET /api/auth/me`, `GET /api/hotel-bookings` |
| `/hotels/bookings/[bookingId]` (built) | One booking: hold, confirmation, cancellation, review | `GET /api/hotel-bookings/:id`, `/cancellation-preview`, `/cancel`, `GET` and `POST /review`; `PATCH` and `DELETE /api/reviews/:id` |

Search, hotel details, policies, reviews and available rooms are public and can load on the
server. Everything that needs the signed-in user (booking, history, cancellation, reviews)
loads in the browser with `credentials: "include"`.

## Folder

```
lib/          types (from openapi.yaml), queries, URL contract, guest rules, formatting,
              error codes, routes. The API client itself is shared: src/lib/api.ts.
components/   one file per piece (search: search-section, search-form, results-board,
              hotel-result-card; details: hotel-details-section and the files it
              imports, room-selection; book: book-section, hold-form, booking-parts;
              booking: booking-view, cancel-booking, review-section, today;
              my stays: my-stays,
              stays-query); the route pages under
              src/app/[locale]/(site)/hotels only place them in the shell
```

## Contracts with other pages

**Search from an itinerary (Abdelrahman, ITN-25).** Link to `/hotels` with the same query
names as `GET /api/hotels/search`. The form opens prefilled and the search runs at once when
the destination and dates are complete:

```
/hotels?cityId=cairo&checkInDate=2026-12-20&checkOutDate=2026-12-23&guestCount=2&roomCount=1
```

`cityId` or `countryId` (at least one), `checkInDate` and `checkOutDate` ("YYYY-MM-DD"),
`guestCount`, `roomCount` (default 1). Optional: `minPricePerNight`, `maxPricePerNight`,
`minAverageRating` (1 to 5), `sortBy` (`price`, `rating`), `sortOrder` (`asc`, `desc`),
`page`. Unknown or malformed values fall back to their defaults (`lib/search-params.ts`).

**Reporting a review (Fares, GEN-09).** Each review on the hotel page passes the shared
`ReportAction` (`features/shared/report`, target `REVIEW`, the review's `id`) to
`ReviewCard`'s `actions` through `ReviewReportSlot`: signed-in users get the shared form,
visitors a small "Report" link to sign in and back, nothing while the session loads. The
public list carries no author id, so the button shows on every review; the backend answers
`CANNOT_REPORT_OWN_CONTENT` for the author's own review (shown as a translated message).

**Hotel details query (search card, booking page).** `/hotels/<id>` takes the
stay with the search's names, `checkInDate`, `checkOutDate`, `guestCount`, `roomCount`, and
lists the rooms free for it; without a valid stay it asks for one. The reviews page is
`reviewsPage` (`components/details-query.ts`). The rooms chosen on it are `roomIds`
(comma-separated room ids), so a reload keeps them; new dates clear them.

**Booking page query.** `/hotels/book?hotelId=<id>&checkInDate=…&checkOutDate=…&guestCount=2&roomIds=<id>,<id>`
(`components/book-query.ts`). A link with something missing or malformed shows a way back to
the hotel. A chosen room that is no longer free is shown as such, and the hold stays off
until the traveller chooses again.

**Checkout (Taher, PAY-01, PAY-02).** A booking on hold links to
`/checkout?type=HOTEL&bookingId=<id>`; nothing else is passed. After payment, please send the
traveller back to `/hotels/bookings/<id>`, which shows the booking as the backend has it. The
paths live in `lib/routes.ts` (`CHECKOUT_PATH`), the same contract as the flight pages.

**Sign in (Taher, ACC-10).** Pages that need an account show a prompt linking to
`/login?returnTo=<path>` (`SIGN_IN_PATH` in `lib/routes.ts`).

## API facts the pages must respect

- **Search without stay fields.** When the destination has no active hotel at all,
  `GET /api/hotels/search` answers only `nights`, `items` and `meta`: `checkInDate`,
  `checkOutDate`, `guestCount` and `roomCount` are missing. Show the stay from the URL, not
  from the answer.
- **Rating: null vs 0.** Search and `GET /api/hotels/:id` give `ratingAverage: null` for an
  unrated hotel; the reviews list gives `0`. Decide with `hasRating(ratingCount)`
  (`lib/format.ts`), never with `ratingAverage`.
- **Bookings use `_id`.** Booking and review documents have `_id`, not `id`. The hold answer
  (`POST /api/hotel-bookings`) and the cancel answer have no `hotel`; only the list items and
  `GET /api/hotel-bookings/:id` add it (and it is missing if the hotel was deleted).
- **`bookingReference` only after payment.** It is absent on `PENDING_PAYMENT` and `EXPIRED`.
  Show the hold by its status and `holdExpiresAt` instead.
- **Booking needs a traveller.** `POST /api/hotel-bookings` needs role `USER` (`FORBIDDEN`
  otherwise) and a verified email when ACC-02 is on (`EMAIL_NOT_VERIFIED`).
- **Money is shown, never calculated.** `pricePerNight`, `totalStayPrice`, `lineTotal`,
  `totalPrice` and refund amounts are decimal strings from the backend, shown with
  `formatPrice`. The page never adds or multiplies them.
- **Stay dates are UTC midnight.** `"2026-12-20T00:00:00.000Z"` is shown as 20 Dec in every
  time zone with `formatStayDate` (`lib/format.ts`).
- **The backend is authoritative (GEN-13).** `lib/guests.ts` and `lib/search-params.ts` only
  warn early; every rule is checked again by the backend, and errors are translated by
  their `code` (`Hotels.errors`).
- **Field errors of the hold.** `createHold` reports a bad child or adult age with the fixed
  field `rooms.0.assignedGuests.0.age`, whichever room or guest it is, and the other guest
  rules with the field `rooms`. The booking page marks the room named in the field, so after
  such an answer room 1 may be marked for a guest in another room. `lib/guests.ts` catches
  these rules first, so the answer is rare.
- **Expiry comes from the backend.** `GET /api/hotel-bookings/:id` expires due holds before it
  answers, and a worker does it every 60 s. The booking page only asks again when the
  countdown reaches zero; it never marks a booking expired itself (GEN-11).
- **Cancelling (HTL-21).** Only a `CONFIRMED` booking with check-in at least one UTC day away
  can be cancelled. Otherwise both `/cancellation-preview` and `/cancel` answer
  `VALIDATION_FAILED` (field `id`), not the documented `BAD_REQUEST`; a second cancel answers
  `409 CONFLICT`. The preview carries no policy version: the dialog takes it from the
  booking's `policySnapshot`. The cancel answer is the booking without `hotel`, so the page
  loads the booking again.
- **`refundFailed`.** When the refund could not be started (Stripe failed or payments are not
  wired), `cancellation.refundFailed` is true and stays so. Never say money was returned then.
- **My stays groups.** Upcoming: `CONFIRMED` until check-out day, and holds whose time is not
  over. Past: `COMPLETED` and `EXPIRED`. Cancelled: `CANCELLED`. The list expires due holds
  before it answers.
- **Reviews (HTL-23).** A stay can be reviewed when it is `COMPLETED`, or `CONFIRMED` with
  check-out before today (UTC); otherwise `POST .../review` answers `VALIDATION_FAILED`. One
  review per booking (`409 CONFLICT` for a second one, also after a moderator removed it).
  Edit and delete only a `VISIBLE` review (else `404`). `GET /api/hotel-bookings/:id/review`
  answers `404 NOT_FOUND` both for "Review not found" and "Hotel booking not found";
  `ApiError` keeps only the code, so the booking page reads a 404 there as "no review yet"
  because it has just loaded that booking as the user's own. My stays does not ask for
  reviews per card; COMPLETED cards link to `#your-review` on the booking page.
