"use client";

// ITN-27 (bonus): the owner's confirmed flight and hotel bookings linked to a day. Each link
// shows the price snapshot the backend took when it was linked, which counts in the budget
// (hotel as accommodation, flight as intercity transport). "Add a booking" lists the owner's
// upcoming bookings from both lists (loaded when the dialog opens) that can still be linked;
// after a link or an unlink the planner and its totals load again.

import { useEffect, useState } from "react";
import { BedDoubleIcon, Link2OffIcon, Loader2Icon, PlaneIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { getMyBookings } from "@/features/flights/customer/lib/queries";
import { flightRoutes } from "@/features/flights/customer/lib/routes";
import type { MyFlightBooking } from "@/features/flights/customer/lib/types";
import { getMyHotelBookings } from "@/features/hotels/customer/lib/queries";
import { hotelRoutes } from "@/features/hotels/customer/lib/routes";
import type { HotelBookingWithHotel } from "@/features/hotels/customer/lib/types";
import { Link } from "@/i18n/navigation";
import { allLinks, linkableBookings, type LinkableBooking } from "../lib/booking-links";
import { errorCodeOf, type ItineraryErrorCode } from "../lib/errors";
import { linkBooking, unlinkBooking } from "../lib/queries";
import type { BookingLink, BookingType, ItineraryDay } from "../lib/types";
import { DateText, FormDialog, Money } from "./bits";
import { DataLabel } from "./page-shell";
import { useFailureToast, usePlanner } from "./planner-context";

/** Upcoming bookings come 10 per page; at most this many pages of each list are read. */
const MAX_PAGES = 5;

async function upcomingFlights(): Promise<MyFlightBooking[]> {
  const found: MyFlightBooking[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await getMyBookings("UPCOMING", page);
    found.push(...result.bookings.items);
    if (!result.bookings.meta.hasNextPage) break;
  }
  return found;
}

async function upcomingStays(): Promise<HotelBookingWithHotel[]> {
  const found: HotelBookingWithHotel[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await getMyHotelBookings("UPCOMING", page);
    found.push(...result.items);
    if (!result.meta.hasNextPage) break;
  }
  return found;
}

function TypeIcon({ type, className }: { type: BookingType; className?: string }) {
  return type === "FLIGHT" ? (
    <PlaneIcon aria-hidden="true" className={className} />
  ) : (
    <BedDoubleIcon aria-hidden="true" className={className} />
  );
}

/** The "Bookings" part of a day card in the planner (owner only). */
export function DayBookings({ day }: { day: ItineraryDay }) {
  const t = useTranslations("Itineraries.bookings");
  const links = day.bookingLinks ?? [];

  return (
    <section aria-label={t("title")} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <DataLabel>{t("title")}</DataLabel>
        <FormDialog
          trigger={
            <Button variant="ghost" size="sm">
              <PlusIcon data-icon="inline-start" />
              {t("add")}
            </Button>
          }
          title={t("dialogTitle", { number: day.dayNumber })}
          description={t("dialogDescription")}
        >
          {(close) => <LinkBookingPicker dayId={day.id} onDone={close} />}
        </FormDialog>
      </div>
      {links.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {links.map((link) => (
            <LinkedBookingRow key={`${link.bookingType}:${link.bookingId}`} link={link} dayId={day.id} />
          ))}
        </ul>
      )}
    </section>
  );
}

function LinkedBookingRow({ link, dayId }: { link: BookingLink; dayId: string }) {
  const t = useTranslations("Itineraries.bookings");
  const { itinerary, reload } = usePlanner();
  const fail = useFailureToast();
  const typeLabel = t(`types.${link.bookingType}`);

  async function unlink() {
    try {
      await unlinkBooking(itinerary.id, dayId, link.bookingType, link.bookingId);
      toast.success(t("unlinked"));
      await reload();
    } catch (error) {
      fail(t("unlinkFailed"), error);
      throw error;
    }
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2.5 text-sm">
      <TypeIcon type={link.bookingType} className="size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">
          {link.label ? <bdi>{link.label}</bdi> : typeLabel}
        </span>
        <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
          <span>{typeLabel}</span>
          {link.reference ? (
            <span dir="ltr" className="font-mono">
              {link.reference}
            </span>
          ) : null}
        </span>
      </div>
      <Money amount={link.amount} currency={link.currency} />
      <ConfirmDialog
        title={t("unlinkTitle")}
        description={t("unlinkDescription")}
        confirmLabel={t("unlink")}
        onConfirm={unlink}
        trigger={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("unlinkLabel", { name: link.label || link.reference || typeLabel })}
          >
            <Link2OffIcon />
          </Button>
        }
      />
    </li>
  );
}

type PickerState =
  | { kind: "loading" }
  | { kind: "error"; code: ItineraryErrorCode }
  | { kind: "loaded"; items: LinkableBooking[] };

function LinkBookingPicker({ dayId, onDone }: { dayId: string; onDone: () => void }) {
  const t = useTranslations("Itineraries.bookings");
  const tErrors = useTranslations("Itineraries.errors");
  const { itinerary, reload } = usePlanner();
  const [state, setState] = useState<PickerState>({ kind: "loading" });
  const [linking, setLinking] = useState<string | null>(null);
  const [problem, setProblem] = useState<ItineraryErrorCode | null>(null);
  // The links when the dialog opened: a booking linked meanwhile is refused by the backend.
  const [links] = useState(() => allLinks(itinerary.days));

  // Loaded once per opening: the dialog mounts this only while it is open.
  useEffect(() => {
    let active = true;
    Promise.all([upcomingFlights(), upcomingStays()])
      .then(([flights, stays]) => active && setState({ kind: "loaded", items: linkableBookings(flights, stays, links) }))
      .catch((error: unknown) => active && setState({ kind: "error", code: errorCodeOf(error) }));
    return () => {
      active = false;
    };
  }, [links]);

  async function choose(booking: LinkableBooking) {
    setLinking(`${booking.type}:${booking.id}`);
    setProblem(null);
    try {
      await linkBooking(itinerary.id, dayId, {
        bookingType: booking.type,
        bookingId: booking.id,
        label: booking.label,
      });
      toast.success(t("linked"));
      onDone();
      await reload();
    } catch (error) {
      setProblem(errorCodeOf(error));
      setLinking(null);
    }
  }

  if (state.kind === "loading") {
    return (
      <p role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2Icon aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t("loading")}
      </p>
    );
  }
  if (state.kind === "error") {
    return (
      <p role="alert" className="py-6 text-sm text-destructive">
        {t("loadFailed")} {tErrors(state.code)}
      </p>
    );
  }
  if (state.items.length === 0) {
    return (
      <div className="flex flex-col gap-3 py-4 text-sm text-muted-foreground">
        <p>{t("empty")}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href={flightRoutes.myBookings} className="underline underline-offset-4 hover:text-foreground">
            {t("myFlights")}
          </Link>
          <Link href={hotelRoutes.myBookings} className="underline underline-offset-4 hover:text-foreground">
            {t("myStays")}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {problem ? (
        <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
          {tErrors(problem)}
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {state.items.map((booking) => {
          const key = `${booking.type}:${booking.id}`;
          const busy = linking === key;
          const typeLabel = t(`types.${booking.type}`);
          return (
            <li key={key} className="flex items-center gap-3 rounded-lg border border-border p-3">
              <TypeIcon type={booking.type} className="size-4 shrink-0 text-muted-foreground" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
                <span className="truncate font-medium">
                  {booking.label ? <bdi>{booking.label}</bdi> : typeLabel}
                </span>
                <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                  <span>{typeLabel}</span>
                  {booking.reference ? (
                    <span dir="ltr" className="font-mono">
                      {booking.reference}
                    </span>
                  ) : null}
                  {booking.startDate ? (
                    <span>
                      <DateText date={booking.startDate} />
                      {booking.endDate && booking.endDate !== booking.startDate ? (
                        <>
                          {" – "}
                          <DateText date={booking.endDate} />
                        </>
                      ) : null}
                    </span>
                  ) : null}
                </span>
                <Money amount={booking.amount} currency={booking.currency} className="text-sm" />
              </div>
              <Button
                type="button"
                size="sm"
                disabled={linking !== null}
                aria-busy={busy || undefined}
                aria-label={t("linkLabel", { name: booking.label || booking.reference || typeLabel })}
                onClick={() => void choose(booking)}
              >
                {busy ? (
                  <Loader2Icon data-icon="inline-start" className="animate-spin motion-reduce:animate-none" />
                ) : null}
                {t("link")}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
