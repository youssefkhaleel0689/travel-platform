# Hotels: hotel profile (B1, Ahmed)

One reusable hotel-profile form for two contexts: the admin creates a hotel, the hotel's
assigned moderator edits it. Deliberately the smallest hotel assignment: rooms,
availability, policies and reservations are Ziad's (B2, `../moderator`); search, details,
booking and reviews are Youssef's (B2, `../customer`).
Requirement IDs: HTL-01; shared: GEN-08 (photos), GEN-12 (seeded countries and cities).

## Routes

| Route | Page | API |
| --- | --- | --- |
| `/admin/hotels/new` | Admin creates a hotel (HTL-01) | `GET /api/countries`, `GET /api/cities`, `POST /api/hotels` |
| `/hotels/manage` | Hotel moderator menu entry: opens the moderator's own hotel dashboard (HTL-01, ACC-11) | `GET /api/my-hotel` |
| `/hotels/manage/[hotelId]/profile` | Moderator edits the profile and photos (HTL-01, GEN-08) | `GET /api/hotels/:id`, `PATCH /api/hotels/:id`, `POST /api/hotels/:id/photos`, `DELETE /api/hotels/:id/photos/:photoId`, `GET /api/countries`, `GET /api/cities` |

Both pages need the signed-in user's cookie, so their data loads in the browser
(`credentials: "include"`). The backend decides who may do what (ACC-11): `POST /api/hotels`
is admin only; `PATCH` and the photo endpoints answer `HOTEL_NOT_ASSIGNED` to a moderator of
another hotel. The edit page sits next to Ziad's dashboard (`/hotels/manage/[hotelId]`) and
links to it.

## The form (`components/hotel-profile-form.tsx`)

`<HotelProfileForm mode="create" onSaved />` or
`<HotelProfileForm mode="edit" hotel onSaved onPhotosChange />`.

- Fields: name, star class (1 to 5), description, street address, country and city, amenities
  and photos. Limits are the backend's (`CreateHotelDto`): name 100, address 200, description
  2000, up to 30 amenities of 50 characters, up to 5 photos.
- Country and city come from the seeded reference data (GEN-12), never from this code; the
  city list shows only the chosen country's cities, so CITY_COUNTRY_MISMATCH cannot happen
  from the form.
- Amenities are trimmed, inner spaces collapsed and case-insensitive duplicates refused, the
  same way the backend normalises them.
- Edit mode sends only the fields that changed.
- Photos (edit mode only): the backend lets only the hotel's moderator upload them, so an admin
  creates the hotel without photos and the form says so. Photos are saved as soon as they are
  added or removed; removing one is confirmed with `ConfirmDialog` (GEN-03).
- Checks in the browser are for usability only (GEN-13); backend errors are translated by
  their `code` (`HotelProfile.errors` in `messages/*.json`), never shown in English.

## Contracts with other people

**Navigation and admin entry (Taher, C2).** Please add to `src/lib/navigation.ts`: an
`ADMIN` menu entry to `/admin/hotels/new`, and a `HOTEL_MODERATOR` entry to `/hotels/manage`.
That page needs no hotel id: it asks `GET /api/my-hotel` for the moderator's own hotel
(always from the assignment, also when DEACTIVATED) and replaces itself with
`/hotels/manage/<hotelId>` (Ziad's dashboard). Signed out it shows the sign-in prompt; an
account with no hotel (`NO_HOTEL_ASSIGNED`) or another role (`FORBIDDEN`) gets a short
message. After creating a hotel the admin page shows its id for the moderator account (ACC-13).

**Photo uploader (Fares, D2, GEN-08).** `components/hotel-photos-field.tsx` is a local stub
of `MediaUploadField` (JPG/PNG, max 5 MB each, max 5 per hotel, same endpoints). Swap it for
`<MediaUploadField targetType="HOTEL" maxFiles={5} ...>` when that merges.

**Customer hotel details (Youssef, B2).** Reads the same `HotelResponseDto` fields this form
writes (name, address, cityId, countryId, description, starClass, amenities, photos).

**Moderator dashboard (Ziad, B2).** `lib/routes.ts` links to `/hotels/manage/[hotelId]`; if
that route moves, update `hotelProfileRoutes.operations`.

## States

Loading (skeleton), signed out (sign-in prompt that returns to the page, ACC-10), not found
or not allowed (translated error), backend errors under the form, field errors under each
field (GEN-02), empty photos and amenities (GEN-04), and a notice when an admin has
deactivated the hotel (ACC-15). English, Arabic (right to left) and German.
