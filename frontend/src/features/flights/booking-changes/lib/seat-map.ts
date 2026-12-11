// FLT-28 seat numbering, the same as the backend (seat-selection.service.ts): row + letter
// A-F, six seats a row from 1A, so a cabin of N seats ends at the N-th seat and its last row
// may be short. Every cabin is numbered from row 1. No imports: `npm test` runs this file.

export const SEAT_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

const SEAT_PATTERN = /^([1-9]\d*)([A-F])$/;

/** The rows of a cabin, each with the seat numbers it has ("1A" ... "1F"). */
export function seatRows(totalSeats: number): string[][] {
  const rows: string[][] = [];
  const count = Math.max(0, Math.floor(totalSeats));
  for (let index = 0; index < count; index++) {
    const row = Math.floor(index / SEAT_LETTERS.length);
    if (!rows[row]) rows[row] = [];
    rows[row].push(`${row + 1}${SEAT_LETTERS[index % SEAT_LETTERS.length]}`);
  }
  return rows;
}

/** True for a seat label that exists in a cabin of this size. */
export function isSeatInCabin(seat: string, totalSeats: number): boolean {
  const match = SEAT_PATTERN.exec(seat);
  if (!match) return false;
  const index = (Number(match[1]) - 1) * SEAT_LETTERS.length + "ABCDEF".indexOf(match[2]);
  return index < totalSeats;
}

/** Window seats are A and F; aisle seats C and D (shown as a hint, never enforced). */
export function seatKind(seat: string): "window" | "aisle" | "middle" {
  const letter = seat.slice(-1);
  if (letter === "A" || letter === "F") return "window";
  if (letter === "C" || letter === "D") return "aisle";
  return "middle";
}
