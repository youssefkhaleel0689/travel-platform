# Hotels: traveller pages (B2, Youssef)

Hotel search, hotel details with policies, reviews and available rooms, the booking page with
the room hold, "My hotel bookings", cancellation and reviews.
Requirement IDs: HTL-02, HTL-11, HTL-12, HTL-15, HTL-16, HTL-18, HTL-20, HTL-21, HTL-23,
HTL-24, GEN-06, GEN-11.

Built so far: the data layer (`lib/`, `Hotels.errors`), the search page `/hotels` and the
hotel details page `/hotels/[hotelId]` (`components/`). The other pages follow in later PRs.

## Routes

| Route | Page | API |
| --- | --- | --- |
| `/hotels` (built) | Search form and results | `GET /api/cities`, `GET /api/countries`, `GET /api/hotels/search` |
| `/hotels/[hotelId]` (built) | Hotel details, policies, reviews, available rooms | `GET /api/hotels/:id`, `/policies`, `/reviews`, `/rooms/available` |
| `/hotels/book` | Guests per room, summary, room hold | `POST /api/hotel-bookings` |
| `/hotels/bookings` | My hotel bookings: Upcoming, Past, Cancelled | `GET /api/hotel-bookings` |
| `/hotels/bookings/[bookingId]` | One booking: hold, confirmation, cancellation, review | `GET /api/hotel-bookings/:id`, `/cancellation-preview`, `/cancel`, `/review`; `PATCH` and `DELETE /api/reviews/:id` |

Search, hotel details, policies, reviews and available rooms are public and can load on the
server. Everything that needs the signed-in user (booking, history, cancellation, reviews)
loads in the browser with `credentials: "include"`.

## Folder

```
lib/          types (from openapi.yaml), queries, URL contract, guest rules, formatting,
              error codes, routes. The API client itself is shared: src/lib/api.ts.
components/   one file per piece (search: search-section, search-form, results-board,
              hotel-result-card; details: hotel-details-section and the files it
              imports); the route pages under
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

**Hotel details query (search card, later the booking page).** `/hotels/<id>` takes the
stay with the search's names, `checkInDate`, `checkOutDate`, `guestCount`, `roomCount`, and
lists the rooms free for it; without a valid stay it asks for one. The reviews page is
`reviewsPage` (`components/details-query.ts`).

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
