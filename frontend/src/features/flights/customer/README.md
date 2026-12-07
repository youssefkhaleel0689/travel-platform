# Flights: traveller pages (A1, Khaled)

Flight search, flight details, passengers and seat hold, the booking page and "My flights".
Requirement IDs: FLT-02, FLT-11, FLT-12, FLT-15, FLT-17, FLT-19, FLT-21, FLT-22, FLT-23,
FLT-25, FLT-26, FLT-30, GEN-06, GEN-11.

## Routes

| Route | Page | API |
| --- | --- | --- |
| `/flights` | Search form and results | `GET /api/airports`, `GET /api/flights/search` |
| `/flights/[flightId]` | Flight details and cabin choice | `GET /api/flights/:id` |
| `/flights/book` | Passengers, price summary, seat hold | `GET /api/auth/me`, `POST /api/flight-bookings`, `POST /api/flight-bookings/hold` |
| `/flights/bookings` | My flights: Upcoming, Past, Cancelled | `GET /api/flight-bookings` |
| `/flights/bookings/[bookingId]` | One booking: hold countdown, confirmation, e-ticket, cancellation | `GET /api/flight-bookings/:id`, `/e-ticket`, `/cancellation-quote`, `/cancel` |

Search and flight details are public and load on the server. Everything that needs the
signed-in user (booking, history) loads in the browser with `credentials: "include"`.

## Folder

```
lib/          types (from openapi.yaml), api client, queries, URL contract, passenger rules,
              formatting, error codes, routes
components/   one file per piece; the route pages under src/app/[locale]/(site)/flights only
              place them in the shell
```

## Contracts with other pages

**Search from an itinerary (Abdelrahman, ITN-26).** Link to `/flights` with the same query
names as `GET /api/flights/search`. The form opens prefilled and the search runs at once when
the airports and dates are complete:

```
/flights?departureAirportId=CAI&arrivalAirportId=DXB&departureDate=2026-12-20
        &tripType=ROUND_TRIP&returnDate=2026-12-27&adults=2&children=0&infants=0
```

Optional: `cabin` (ECONOMY, PREMIUM_ECONOMY, BUSINESS, FIRST), `minPrice`, `maxPrice`,
`sortBy`, `sortOrder`. Unknown or malformed values fall back to their defaults.

**Checkout (Taher, PAY-01, PAY-02).** A booking on hold links to
`/checkout?type=FLIGHT&bookingId=<id>`; nothing else is passed. After payment, please send the
traveller back to `/flights/bookings/<id>`: that page asks the backend again every 5 seconds
while the booking is `PENDING_PAYMENT` and shows the confirmation once it is `CONFIRMED`.
The paths live in `lib/routes.ts` (`CHECKOUT_PATH`), so changing them is one line.

**Sign in (Taher, ACC-10).** Pages that need an account show a prompt linking to
`/login?returnTo=<path>` (`SIGN_IN_PATH` in `lib/routes.ts`).

**3D cabin view (Youssef).** `components/cabin-picker.tsx` owns the cabin choice. The
`CabinExplorer` goes where the comment says and calls the same `onCabinChange`; it only
chooses a cabin, never a seat number.

## Rules the pages follow

- Times come from the API already in each airport's time zone (`departureLocalTime`) and are
  shown as written; "My flights" gets UTC times only, so it formats them in the departure
  airport's IANA zone from `GET /api/airports` (GEN-06).
- The passenger type follows from the date of birth on the outbound departure date (the
  backend's own rule), so it cannot disagree with what the backend checks.
- The browser never holds, confirms or cancels anything on its own: every state shown comes
  from the backend (GEN-11, GEN-13). Errors are translated by their `code`.
- Money is shown, never calculated: the price summary is the backend's.
