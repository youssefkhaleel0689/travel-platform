# Itineraries, budgets and exchange rates (D1, Abdelrahman Khaled)

Frontend for Milestone 2, section D1 of the Frontend Delivery Plan v2.1.

## Pages

| Route (after the locale)          | What it does                                                           | Requirements                         |
| --------------------------------- | ---------------------------------------------------------------------- | ------------------------------------ |
| `/itineraries`                    | My itineraries, most recently updated first, 10 per page, delete       | ITN-01, GEN-03, GEN-04, GEN-05       |
| `/itineraries/new`                | Create: title (≤100), one or more countries, start date; private       | ITN-01, GEN-02                       |
| `/itineraries/[id]`               | Planner: days timeline, activities, images, costs, transport, totals, linked bookings, PDF | ITN-03 … ITN-18, ITN-20, ITN-25 … ITN-28 |
| `/itineraries/[id]/edit`          | Edit title, countries, start date                                      | ITN-01                               |
| `/itineraries/public`             | Search public itineraries by title, country, city, min/max days        | ITN-20                               |
| `/itineraries/public/[id]`        | Read-only public itinerary with totals, author, copy, report           | ITN-20, ITN-21, GEN-09               |

## Planner

- **Days (ITN-03/05/07/08):** add, edit (city and notes), delete with confirmation, move earlier or later. Dates come from the start date and the day's position. At most 60 days.
- **City groups (ITN-09):** consecutive days in one city, with day count and subtotal.
- **Activities (ITN-10):** name, description, optional time and cost.
- **Images (ITN-12, GEN-08):** JPG or PNG, 5 MB, up to 5 per activity.
- **Budget (ITN-14):** day costs in four categories: Food, Accommodation, Local transport, Activities.
- **Intercity transport (ITN-16):** listed apart from the days' costs.
- **Totals (ITN-16/18):** whole trip and per category, shown on each day and each city group, in any seeded currency.
  - The default currency is the user's preferred currency (`GET /api/auth/me`), otherwise USD.
  - Totals show the date of the rates used.
  - When the rate provider is down, a notice says the last saved rates are used.
  - Booking prices are never converted.
- **Public or private (ITN-20):** switched with a confirmation dialog.
- **Hotel links (ITN-25):** each city group links to `/hotels?cityId&countryId&checkInDate&checkOutDate&guestCount&roomCount`. Check-in is the group's first day; check-out is the day after its last day.
- **Linked bookings (ITN-27, bonus):** each day has "Add a booking". The dialog loads the owner's Upcoming flight and hotel bookings (`GET /api/flight-bookings?group=UPCOMING` and `GET /api/hotel-bookings?group=UPCOMING`, at most 5 pages of each) when it opens and offers the CONFIRMED or COMPLETED ones that no day links yet (`lib/booking-links.ts`, tested). Linking is `POST /api/itineraries/:id/days/:dayId/bookings` with `{ bookingType, bookingId, label }`; `label` is always sent (the hotel's name or the route and flight numbers), because the DTO's validator has no `@IsOptional` and an absent label fails. Unlinking is `DELETE /api/itineraries/:id/days/:dayId/bookings/:bookingType/:bookingId` (the booking stays). A link shows the backend's price snapshot, reference and label; the backend counts it in the budget (hotel as accommodation, flight as intercity transport), so the planner and totals reload after each change. The link has no dates, so the day shows none. Errors: `BOOKING_NOT_FOUND`, `BOOKING_NOT_CONFIRMED`, `BOOKING_ALREADY_LINKED`, `LINK_NOT_FOUND`, `DAY_NOT_FOUND`. The public view never shows links (the public API removes them).
- **PDF export (ITN-28, bonus):** "Download PDF" in the header calls `GET /api/itineraries/:id/pdf?currency=` with the currency chosen in the totals card (required by the endpoint) through the shared `apiFetchBlob`. The backend names every file `itinerary.pdf`, so the browser saves it as the title made safe (`pdfFileName` in `lib/booking-links.ts`: letters and digits of any script, dashes for the rest, 80 characters at most).
- **Flight search (ITN-26):** one way or round trip, from any airport to a seeded airport in the first day's city. Opens Khaled's search, prefilled: `/flights?departureAirportId&arrivalAirportId&departureDate&tripType&returnDate&adults=1&children=0&infants=0`.

## Contracts with teammates

- Activity images (ITN-12) use Fares's shared `MediaUploadField` (`features/shared/media`, target `ACTIVITY`, at most 5) in `day-timeline.tsx`; one file per pick. `components/activity-images.tsx` keeps the read-only thumbnails of the public view (the shared field has no read-only mode) and maps `ActivityImage` to the field's `UploadedMedia`.
- The public itinerary's "Report" uses Fares's shared `ReportAction` (`features/shared/report`, target `ITINERARY`) for signed-in visitors who are not the owner. Guests get a sign-in link instead, because the shared component has no guest state.
- Sign-in links go to Taher's `/login?returnTo=…` (`lib/routes.ts`).
- Youssef's `/hotels` page and Khaled's `/flights` page receive the prefilled query above; no search logic is repeated here.
- ITN-27 reads Khaled's `getMyBookings` (`features/flights/customer/lib`) and Youssef's `getMyHotelBookings` (`features/hotels/customer/lib`) and links to their booking lists from the empty dialog.
- Youssef's home dashboard can read `GET /api/itineraries` (the same list this page uses).

## Structure

- `lib/`
  - API client, error codes, types, every endpoint (`queries.ts`), routes, formatting and the public-search URL contract.
  - Reference data: countries, cities, currencies and airports, loaded once and every page of each list.
- `components/`: the UI. Every page file under `src/app/[locale]/(site)/itineraries` only places a component in the shell.
- Text: the `Itineraries` namespace in `messages/en.json`, `ar.json` and `de.json`. Errors are translated by backend `code`.
