"use client";

// FLT-28: choose a seat for each passenger on one flight of a confirmed booking. A plain seat
// map of the booked cabin (rows of A-F, numbered from 1A like the backend), with the seats
// other bookings hold disabled. Saving sends every chosen seat of this flight at once
// (PATCH .../seat replaces the flight's seats). Infants sit on a lap and get no seat.

import { useMemo, useState } from "react";
import { BabyIcon, CircleCheckIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { InlineAlert } from "../../customer/components/booking-parts";
import { selectSeats } from "../lib/api";
import { changeErrorCode, type ChangeErrorCode } from "../lib/errors";
import { SEAT_LETTERS, seatKind, seatRows } from "../lib/seat-map";
import type { SeatPassenger, SeatSegment } from "../lib/types";

type SeatPickerProps = {
  bookingId: string;
  segment: SeatSegment;
  passengers: SeatPassenger[];
  /** After a save, or when a seat turned out to be taken: load the seats again. */
  onSaved: () => void;
};

export function SeatPicker({ bookingId, segment, passengers, onSaved }: SeatPickerProps) {
  const t = useTranslations("FlightChanges.seats");
  const tErrors = useTranslations("FlightChanges.errors");

  const seated = useMemo(() => passengers.filter((p) => p.seatRequired), [passengers]);
  const saved = useMemo(
    () => new Map(segment.assignedSeats.map((seat) => [seat.passengerId, seat.seatNumber])),
    [segment.assignedSeats],
  );
  // passengerId -> seat, starting from what is stored.
  const [draft, setDraft] = useState<Map<string, string>>(() => new Map(saved));
  const [activeId, setActiveId] = useState<string | null>(
    () => seated.find((p) => !saved.has(p.id))?.id ?? seated[0]?.id ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<ChangeErrorCode | null>(null);

  const taken = useMemo(() => new Set(segment.takenSeats), [segment.takenSeats]);
  const ownerOf = useMemo(() => {
    const owners = new Map<string, string>();
    for (const [passengerId, seat] of draft) owners.set(seat, passengerId);
    return owners;
  }, [draft]);
  const numberOf = (passengerId: string) => seated.findIndex((p) => p.id === passengerId) + 1;
  const nameOf = (passengerId: string) => seated.find((p) => p.id === passengerId)?.fullName ?? "";

  const changed =
    draft.size !== saved.size || [...draft].some(([id, seat]) => saved.get(id) !== seat);

  if (segment.departed) {
    return <p className="text-sm text-muted-foreground">{t("departed")}</p>;
  }
  if (segment.totalSeats === null) {
    return <p className="text-sm text-muted-foreground">{t("noCabin")}</p>;
  }

  function choose(seat: string) {
    setFailure(null);
    const holder = ownerOf.get(seat);
    if (holder) {
      // One of this booking's seats: select its passenger, or free it if already selected.
      if (holder === activeId) {
        const next = new Map(draft);
        next.delete(holder);
        setDraft(next);
      } else {
        setActiveId(holder);
      }
      return;
    }
    if (!activeId) return;
    const next = new Map(draft);
    next.set(activeId, seat);
    setDraft(next);
    // Move on to the next passenger still without a seat.
    const waiting = seated.find((p) => p.id !== activeId && !next.has(p.id));
    if (waiting) setActiveId(waiting.id);
  }

  async function save() {
    if (saving || draft.size === 0) return;
    setSaving(true);
    setFailure(null);
    try {
      await selectSeats(
        bookingId,
        segment.segmentIndex,
        [...draft].map(([passengerId, seatNumber]) => ({
          passengerId,
          seatNumber,
        })),
      );
      toast.success(t("saved"));
      onSaved();
    } catch (error) {
      const code = changeErrorCode(error);
      setFailure(code);
      // Someone else took a seat meanwhile: show the seat map as it is now.
      if (code === "SEAT_ALREADY_TAKEN") onSaved();
    } finally {
      setSaving(false);
    }
  }

  const rows = seatRows(segment.totalSeats);

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("passengersLabel")}</legend>
        <ul className="flex flex-col gap-2">
          {seated.map((passenger, index) => {
            const seat = draft.get(passenger.id);
            const active = passenger.id === activeId;
            return (
              <li key={passenger.id}>
                <button
                  type="button"
                  onClick={() => setActiveId(passenger.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-start text-sm transition-colors",
                    active ? "border-foreground bg-accent" : "border-border hover:bg-accent/60",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs"
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 truncate">
                      <bdi>{passenger.fullName}</bdi>
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-sm" dir="ltr">
                    {seat ?? <span className="font-sans text-muted-foreground">{t("noSeat")}</span>}
                  </span>
                </button>
              </li>
            );
          })}
          {passengers
            .filter((p) => !p.seatRequired)
            .map((infant) => (
              <li
                key={infant.id}
                className="flex items-center gap-3 px-3 py-1 text-sm text-muted-foreground"
              >
                <BabyIcon aria-hidden="true" className="size-4" />
                <span>
                  <bdi>{infant.fullName}</bdi>: {t("infant")}
                </span>
              </li>
            ))}
        </ul>
        {activeId ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("choosingFor", { name: nameOf(activeId) })}
          </p>
        ) : null}
      </fieldset>

      <Legend />

      {/* The cabin is drawn as it is built, A on the left, in every language. */}
      <div
        dir="ltr"
        role="group"
        aria-label={t("mapLabel", { flight: segment.flightNumber })}
        className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-background p-2 sm:p-3"
      >
        <div className="mx-auto flex w-fit flex-col gap-1 sm:gap-1.5">
          <div
            className="flex items-center gap-1 font-mono text-xs text-muted-foreground sm:gap-1.5"
            aria-hidden="true"
          >
            <span className="w-6 sm:w-7" />
            {SEAT_LETTERS.map((letter, i) => (
              <span
                key={letter}
                className={cn("w-8 text-center sm:w-9", i === 3 && "ms-4 sm:ms-5")}
              >
                {letter}
              </span>
            ))}
          </div>
          {rows.map((row, rowIndex) => (
            <div key={rowIndex} className="flex items-center gap-1 sm:gap-1.5">
              <span
                className="w-6 text-end font-mono text-xs text-muted-foreground sm:w-7"
                aria-hidden="true"
              >
                {rowIndex + 1}
              </span>
              {row.map((seat, i) => {
                const holder = ownerOf.get(seat);
                const isTaken = !holder && taken.has(seat);
                const label = holder
                  ? t("seatYours", { seat, name: nameOf(holder) })
                  : isTaken
                    ? t("seatTaken", { seat })
                    : t("seatFree", { seat, kind: seatKind(seat) });
                return (
                  <button
                    key={seat}
                    type="button"
                    disabled={isTaken}
                    aria-pressed={Boolean(holder)}
                    aria-label={label}
                    title={label}
                    onClick={() => choose(seat)}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md border font-mono text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-9",
                      i === 3 && "ms-4 sm:ms-5",
                      holder
                        ? "border-seat-selected bg-seat-selected font-semibold text-brand-foreground"
                        : isTaken
                          ? "cursor-not-allowed border-transparent bg-seat-taken text-muted-foreground line-through"
                          : "border-border bg-seat-available hover:border-foreground",
                    )}
                  >
                    {holder ? numberOf(holder) : isTaken ? "×" : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {failure ? (
        <InlineAlert>
          <p>{tErrors(failure)}</p>
        </InlineAlert>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="button" onClick={save} disabled={saving || !changed || draft.size === 0}>
          {saving ? (
            <Loader2Icon
              data-icon="inline-start"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <CircleCheckIcon data-icon="inline-start" />
          )}
          {saving ? t("saving") : t("save")}
        </Button>
        <p className="text-xs text-muted-foreground">{t("replaceNote")}</p>
      </div>
    </div>
  );
}

function Legend() {
  const t = useTranslations("FlightChanges.seats");
  const items = [
    { key: "legendFree", className: "border-border bg-seat-available" },
    { key: "legendTaken", className: "border-transparent bg-seat-taken" },
    { key: "legendYours", className: "border-seat-selected bg-seat-selected" },
  ] as const;
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn("size-4 rounded border", item.className)} />
          {t(item.key)}
        </li>
      ))}
    </ul>
  );
}
