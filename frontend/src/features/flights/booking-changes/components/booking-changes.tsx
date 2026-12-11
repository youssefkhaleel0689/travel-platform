"use client";

// The two changes a traveller can make to a CONFIRMED flight booking (bonus):
// - FLT-28 seats: a seat for each passenger on each flight;
// - FLT-27 change flight: another flight on the same route and in the same cabin.
// Rendered by Khaled's booking page (customer/components/booking-view.tsx) under the status
// panel. The passengers' ids, the chosen and taken seats and a change waiting for payment
// come from GET /api/flight-bookings/:id/seats; the flights themselves from the booking.

import { useCallback, useEffect, useState } from "react";
import { ClockIcon, Loader2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/format";
import { BookingCard, InlineAlert } from "../../customer/components/booking-parts";
import { SegmentedControl } from "../../customer/components/segmented-control";
import type { FlightBooking } from "../../customer/lib/types";
import { applyPaidChange, getBookingSeats } from "../lib/api";
import { changeErrorCode, type ChangeErrorCode } from "../lib/errors";
import type { BookingSeats, PendingChange } from "../lib/types";
import { ChangeFlight } from "./change-flight";
import { SeatPicker } from "./seat-picker";

type SeatsState =
  | { kind: "loading" }
  | { kind: "error"; code: ChangeErrorCode }
  | { kind: "loaded"; seats: BookingSeats };

export function BookingChanges({
  booking,
  onChanged,
}: {
  booking: FlightBooking;
  /** The booking itself changed (another flight): Khaled's page loads it again. */
  onChanged: () => void;
}) {
  const t = useTranslations("FlightChanges");
  const tErrors = useTranslations("FlightChanges.errors");
  const [state, setState] = useState<SeatsState>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const [segmentIndex, setSegmentIndex] = useState(0);

  // Reloaded when the booking's flights change, after a seat save, and on "Try again".
  const flightsKey = booking.segments.map((segment) => segment.flightId).join(",");
  useEffect(() => {
    let active = true;
    getBookingSeats(booking.id)
      .then((seats) => {
        if (active) setState({ kind: "loaded", seats });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", code: changeErrorCode(error) });
      });
    return () => {
      active = false;
    };
  }, [booking.id, flightsKey, version]);

  const reloadSeats = useCallback(() => setVersion((value) => value + 1), []);
  const bookingChanged = useCallback(() => {
    onChanged();
    reloadSeats();
  }, [onChanged, reloadSeats]);

  if (state.kind === "loading") {
    return (
      <div className="grid gap-6 lg:grid-cols-2" aria-busy="true">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <InlineAlert>
        <div className="flex flex-col gap-3">
          <p>
            {t("loadError")} {tErrors(state.code)}
          </p>
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={reloadSeats}>
            {t("retry")}
          </Button>
        </div>
      </InlineAlert>
    );
  }

  const { seats } = state;
  const index = Math.min(segmentIndex, seats.segments.length - 1);
  const seatSegment = seats.segments[index];
  const passengerTypes = seats.passengers.map((passenger) => passenger.passengerType);

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <BookingCard title={t("seats.title")} className="min-w-0">
        <p className="-mt-2 text-sm text-muted-foreground">{t("seats.description")}</p>
        {seats.segments.length > 1 ? (
          <SegmentedControl
            aria-label={t("seats.whichFlight")}
            value={String(index)}
            onValueChange={(value) => setSegmentIndex(Number(value))}
            options={seats.segments.map((segment) => ({
              value: String(segment.segmentIndex),
              label: (
                <span dir="ltr" className="font-mono">
                  {segment.departureAirportId} → {segment.arrivalAirportId}
                </span>
              ),
            }))}
          />
        ) : null}
        {seatSegment ? (
          <SeatPicker
            // A fresh picker whenever the stored seats change (after a save or a reload).
            key={`${seatSegment.segmentIndex}:${seatSegment.flightId}:${seatSegment.assignedSeats
              .map((seat) => seat.seatNumber)
              .join(",")}:${seatSegment.takenSeats.join(",")}`}
            bookingId={booking.id}
            segment={seatSegment}
            passengers={seats.passengers}
            onSaved={reloadSeats}
          />
        ) : null}
      </BookingCard>

      <BookingCard title={t("change.title")} className="min-w-0">
        <p className="-mt-2 text-sm text-muted-foreground">{t("change.description")}</p>
        {seats.pendingChange ? (
          <PendingNotice
            bookingId={booking.id}
            pending={seats.pendingChange}
            onSettled={bookingChanged}
          />
        ) : null}
        <div className="flex flex-col gap-3">
          {booking.segments.map((segment, i) => (
            <ChangeFlight
              key={i}
              bookingId={booking.id}
              segmentIndex={i}
              segment={segment}
              otherSegment={booking.segments.length > 1 ? booking.segments[1 - i] : null}
              passengerTypes={passengerTypes}
              currency={booking.price.currency}
              departed={seats.segments[i]?.departed ?? false}
              blocked={seats.pendingChange !== null}
              onChanged={bookingChanged}
            />
          ))}
        </div>
      </BookingCard>
    </div>
  );
}

/**
 * A change whose fare difference was not paid in this tab (the page was reloaded). The
 * payment cannot be resumed here, so the traveller can ask whether it went through; an
 * unpaid change is released by the backend when its hold ends.
 */
function PendingNotice({
  bookingId,
  pending,
  onSettled,
}: {
  bookingId: string;
  pending: PendingChange;
  onSettled: () => void;
}) {
  const t = useTranslations("FlightChanges.change.pending");
  const tErrors = useTranslations("FlightChanges.errors");
  const locale = useLocale();
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState<ChangeErrorCode | null>(null);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    numberingSystem: "latn",
  }).format(new Date(pending.holdExpiresAt));

  async function check() {
    setChecking(true);
    setFailure(null);
    try {
      await applyPaidChange(bookingId);
      onSettled();
    } catch (error) {
      const code = changeErrorCode(error);
      setFailure(code);
      if (code !== "PAYMENT_NOT_SUCCEEDED") onSettled();
    } finally {
      setChecking(false);
    }
  }

  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm"
    >
      <p className="flex items-start gap-3">
        <ClockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
        <span>
          {t.rich("text", {
            flight: pending.newFlightNumber ?? "",
            amount: formatPrice(pending.amountDifference, pending.currency, locale),
            time,
            mono: (chunks) => (
              <span dir="ltr" className="font-mono">
                {chunks}
              </span>
            ),
          })}
        </span>
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={checking}
        onClick={() => void check()}
      >
        {checking ? (
          <Loader2Icon
            data-icon="inline-start"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : null}
        {t("check")}
      </Button>
      {failure ? (
        <p>{failure === "PAYMENT_NOT_SUCCEEDED" ? t("notPaid", { time }) : tErrors(failure)}</p>
      ) : null}
    </div>
  );
}
