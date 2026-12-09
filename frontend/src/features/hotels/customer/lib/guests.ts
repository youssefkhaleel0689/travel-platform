// Guest rules shown while the traveller fills in the booking form (HTL-16). They mirror
// HotelBookingsService.createHold (backend/src/hotel-bookings/hotel-bookings.service.ts) and
// CreateHotelBookingDto; the backend applies them again and stays authoritative (GEN-13).
// Pure functions: they return problems instead of throwing, so the page can show all of them.

import { MAX_GUESTS_PER_ROOM, MAX_ROOMS } from "./search-params";
import type { AssignedGuestInput, CreateHotelBookingRequest, GuestType } from "./types";

/** Children are 0 to 17; adults, when an age is given, 18 to 120 (AssignedGuestDto Max(120)). */
export const CHILD_MAX_AGE = 17;
export const ADULT_MIN_AGE = 18;
export const MAX_AGE = 120;

/** AssignedGuestDto.fullName: MaxLength(100). */
export const MAX_NAME_LENGTH = 100;

/** One guest as the form holds it. `age` is null while the field is empty. */
export type GuestDraft = { type: GuestType; fullName: string; age: number | null };

/** One chosen room as the form holds it; maxOccupancy comes from AvailableRoomResponseDto. */
export type RoomDraft = { roomId: string; maxOccupancy: number; guests: GuestDraft[] };

/**
 * A broken rule, as a message key plus where it is. `room` and `guest` are indexes into the
 * drafts, so the page can mark the right field.
 */
export type GuestProblem =
  | { code: "noRooms" }
  | { code: "tooManyRooms" }
  | { code: "duplicateRoom"; room: number }
  | { code: "noGuests"; room: number }
  | { code: "tooManyGuests"; room: number }
  | { code: "childAge"; room: number; guest: number }
  | { code: "adultAge"; room: number; guest: number }
  | { code: "nameTooLong"; room: number; guest: number }
  | { code: "needAdult" };

/** Every rule the drafts break, in form order; empty when the booking can be sent. */
export function guestProblems(rooms: RoomDraft[]): GuestProblem[] {
  const problems: GuestProblem[] = [];

  // CreateHotelBookingDto.rooms: @ArrayMinSize(1) @ArrayMaxSize(20)
  if (rooms.length === 0) problems.push({ code: "noRooms" });
  if (rooms.length > MAX_ROOMS) problems.push({ code: "tooManyRooms" });

  // createHold: if (new Set(roomIds.map(String)).size !== roomIds.length)
  //   throw fieldBadRequest('rooms', 'The same room cannot be selected twice');
  const seen = new Set<string>();
  rooms.forEach((room, index) => {
    if (seen.has(room.roomId)) problems.push({ code: "duplicateRoom", room: index });
    seen.add(room.roomId);
  });

  let adults = 0;
  rooms.forEach((room, roomIndex) => {
    // RoomSelectionDto.assignedGuests: @ArrayMinSize(1) @ArrayMaxSize(20)
    if (room.guests.length === 0) problems.push({ code: "noGuests", room: roomIndex });

    // createHold: if (sel.assignedGuests.length > room.maxOccupancy)
    //   throw fieldBadRequest('rooms', `Room ${room.roomNumber} allows at most ${room.maxOccupancy} guests`);
    if (
      room.guests.length > Math.min(room.maxOccupancy, MAX_GUESTS_PER_ROOM)
    ) {
      problems.push({ code: "tooManyGuests", room: roomIndex });
    }

    room.guests.forEach((guest, guestIndex) => {
      const where = { room: roomIndex, guest: guestIndex };
      if (guest.type === "CHILD") {
        // createHold: if (g.age === undefined || g.age < 0 || g.age > 17)
        //   throw fieldBadRequest(..., 'Every child guest needs an age between 0 and 17');
        if (!isAgeBetween(guest.age, 0, CHILD_MAX_AGE)) problems.push({ code: "childAge", ...where });
      } else {
        // createHold: if (g.age !== undefined && g.age < 18)
        //   throw fieldBadRequest(..., 'Adult guests must be 18 or older');
        // (and AssignedGuestDto: @IsInt() @Max(120) on any age)
        if (guest.age !== null && !isAgeBetween(guest.age, ADULT_MIN_AGE, MAX_AGE)) {
          problems.push({ code: "adultAge", ...where });
        }
        adults += 1;
      }
      // AssignedGuestDto.fullName: @MaxLength(100)
      if (guest.fullName.trim().length > MAX_NAME_LENGTH) {
        problems.push({ code: "nameTooLong", ...where });
      }
    });
  });

  // createHold: if (adultCount < 1)
  //   throw fieldBadRequest('rooms', 'At least one adult is required per reservation');
  // Per reservation, not per room: a room may hold only children.
  if (rooms.length > 0 && adults === 0) problems.push({ code: "needAdult" });

  return problems;
}

function isAgeBetween(age: number | null, min: number, max: number): boolean {
  return age !== null && Number.isInteger(age) && age >= min && age <= max;
}

/** A guest for the request body: an empty name and an empty age are left out. */
function toAssignedGuest(guest: GuestDraft): AssignedGuestInput {
  const fullName = guest.fullName.trim();
  return {
    type: guest.type,
    ...(fullName !== "" ? { fullName } : {}),
    ...(guest.age !== null ? { age: guest.age } : {}),
  };
}

/**
 * The body of POST /api/hotel-bookings (CreateHotelBookingDto) from the form. Dates are
 * "YYYY-MM-DD". Check guestProblems first: this only builds the body.
 */
export function buildBookingRequest(
  hotelId: string,
  checkInDate: string,
  checkOutDate: string,
  rooms: RoomDraft[],
): CreateHotelBookingRequest {
  return {
    hotelId,
    checkInDate,
    checkOutDate,
    rooms: rooms.map((room) => ({
      roomId: room.roomId,
      assignedGuests: room.guests.map(toAssignedGuest),
    })),
  };
}
