# Flights: airline moderator pages (A2, Marawan)

The dashboard of an airline moderator for their single assigned airline, plus the reusable
airline profile form the admin uses to create airlines.
Requirement IDs: FLT-01, FLT-03, FLT-04, FLT-05, FLT-06, FLT-08, FLT-09, FLT-29, FLT-30,
GEN-06, GEN-08, GEN-12.

## Routes

| Route | Page | API |
| --- | --- | --- |
| `/airline` | Airline profile and logo (FLT-01, GEN-08) | `GET /api/my-airline`, `PATCH /api/airlines/:id`, `PUT/DELETE /api/airlines/:id/logo` |
| `/airline/policies` | Extra baggage, cancellation tiers (FLT-08, FLT-09) | `GET /api/my-airline/policy`, `PUT /api/airlines/:id/baggage-policy`, `PUT /api/airlines/:id/cancellation-policy` |
| `/airline/flights` | Flights, filter by state, 10 per page (FLT-03, FLT-30) | `GET /api/my-airline/flights` |
| `/airline/flights/new` | Create a flight (FLT-03, GEN-06) | `GET /api/airports`, `POST /api/flights` |
| `/airline/flights/[flightId]` | Schedule, cabins, cancel (FLT-04, FLT-05, FLT-06) | `GET /api/my-airline/flights/:id`, `PATCH /api/flights/:id`, `POST/PATCH /api/flights/:id/cabins[/:category]`, `POST /api/flights/:id/cancel` |
| `/airline/flights/[flightId]/bookings` | Bookings, seats left, passenger CSV (FLT-29) | `GET /api/flights/:id/bookings`, `GET /api/flights/:id/passengers/export` |
| `/admin/airlines/new` | Admin creates an airline (FLT-01) | `POST /api/airlines`, `PUT /api/airlines/:id/logo` |

Every page needs the signed-in user's cookie, so the data loads in the browser
(`credentials: "include"`). The moderator never sends which airline they act for: the
backend reads it from their assignment (ACC-11).

## Contracts with other people

**Navigation (Taher, C2).** Please add to `src/lib/navigation.ts`:
an `AIRLINE_MODERATOR` entry to `/airline` (side nav), and an `ADMIN` menu entry to
`/admin/airlines/new`. The area's own tabs (Profile, Flights, Policies) are in
`components/area-nav.tsx`.

**Logo uploader (Fares, D2, GEN-08).** `components/airline-logo-field.tsx` is a local stub of
`MediaUploadField` (one JPG/PNG, max 5 MB, same endpoints). Swap it for the shared component
when it merges.

**Shared with the traveller pages (Khaled, A1).** The API client, page shell, pager, flight
state badge, date formatting and airport list are imported from `../customer` and are not
copied, so both sides of the flight module look and behave the same (GEN-06, GEN-17).

## Rules the pages follow

- Flight times are entered and shown on each airport's own clock (`*LocalInput`), with the
  airport's IANA time zone next to the field; the backend converts to UTC (GEN-06).
- Only SCHEDULED flights can be edited, get cabins or be cancelled; airports lock once a
  seat is booked or held; seats cannot go below booked + held (FLT-05, FLT-30). The backend
  is authoritative (GEN-13); the forms show its answer by error code.
- Cancelling a flight is confirmed with `ConfirmDialog` (GEN-03).
- A DEACTIVATED airline (ACC-15) is shown with a notice; flight, cabin and policy changes
  are disabled.
