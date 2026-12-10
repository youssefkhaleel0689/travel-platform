// Display helpers for the airline pages (GEN-06). A flight's *LocalInput fields are already
// on each airport's own clock, so they are shown as written; converting them in the
// browser's time zone would show the wrong local time.

/** "2026-12-20T08:30" -> { date: "2026-12-20", time: "08:30" } */
export function splitLocalInput(localInput: string): { date: string; time: string } {
  return { date: localInput.slice(0, 10), time: localInput.slice(11, 16) };
}

/** Seats a cabin still has: total minus booked minus held (the backend's own formula). */
export function remainingSeats(cabin: { totalSeats: number; bookedSeats: number; heldSeats: number }) {
  return cabin.totalSeats - cabin.bookedSeats - cabin.heldSeats;
}

/** True once any seat of the flight is booked or held: then the airports are locked (FLT-05). */
export function hasSeatsInUse(cabins: { bookedSeats: number; heldSeats: number }[]): boolean {
  return cabins.some((cabin) => cabin.bookedSeats > 0 || cabin.heldSeats > 0);
}
