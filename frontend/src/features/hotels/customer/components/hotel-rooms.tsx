// Rooms free for the whole stay (HTL-15): name, room number, type (free text set by the
// hotel), beds, maximum guests, the nightly price and the total for the stay, both as the API
// sends them, and a Select toggle on each (HTL-16, room-selection.tsx). Without a valid stay in
// the URL, a small form asks for one.

import { BedDoubleIcon, BedIcon, UsersIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DataLabel } from "@/components/common/page-shell";
import { ErrorState } from "@/components/common/state-panels";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Settled } from "@/lib/api";
import { errorCodeOf } from "../lib/errors";
import { formatPrice, formatStayDates } from "../lib/format";
import type { AvailableRoom, AvailableRooms } from "../lib/types";
import type { DetailsStay, StayDateErrors } from "./details-query";
import { RoomSelectButton, RoomSelectionProvider } from "./room-selection";
import { StayForm } from "./stay-form";
import { StayToggle } from "./stay-toggle";

type HotelRoomsProps = {
  hotelId: string;
  stay: DetailsStay;
  /**
   * The rooms request, started by the page when the stay is valid; null when it is missing or
   * invalid, and the form is shown instead.
   */
  rooms: Promise<Settled<AvailableRooms>> | null;
  /** What is wrong with the URL's stay, for the form. */
  stayErrors: StayDateErrors;
  reviewsPage: number;
  /** roomIds from the URL: the rooms chosen before a reload. */
  selectedRoomIds: string[];
};

export async function HotelRooms({
  hotelId,
  stay,
  rooms,
  stayErrors,
  reviewsPage,
  selectedRoomIds,
}: HotelRoomsProps) {
  const t = await getTranslations("Hotels");

  return (
    <section aria-labelledby="hotel-rooms-title" className="flex flex-col gap-5">
      <h2 id="hotel-rooms-title" className="text-2xl font-semibold tracking-tight">
        {t("details.roomsTitle")}
      </h2>
      {rooms === null ? (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-5">
          <p className="text-sm text-muted-foreground">{t("details.chooseStay")}</p>
          <StayForm
            hotelId={hotelId}
            stay={stay}
            initialErrors={stayErrors}
            reviewsPage={reviewsPage}
          />
        </div>
      ) : (
        <RoomList
          hotelId={hotelId}
          rooms={rooms}
          stay={stay}
          reviewsPage={reviewsPage}
          selectedRoomIds={selectedRoomIds}
        />
      )}
    </section>
  );
}

type RoomListProps = {
  hotelId: string;
  rooms: Promise<Settled<AvailableRooms>>;
  stay: DetailsStay;
  reviewsPage: number;
  selectedRoomIds: string[];
};

async function RoomList({ hotelId, rooms, stay, reviewsPage, selectedRoomIds }: RoomListProps) {
  const [result, t, locale] = await Promise.all([
    rooms,
    getTranslations("Hotels"),
    getLocale(),
  ]);

  if (!result.ok) {
    return (
      <ErrorState
        title={t("states.errorTitle")}
        description={t(`errors.${errorCodeOf(result.error)}`)}
      />
    );
  }

  // The stay as asked in the URL; the answer's own dates are the same days at UTC midnight.
  const dates = formatStayDates(stay.checkInDate, stay.checkOutDate, locale);

  return (
    <div className="flex flex-col gap-4">
      <StayToggle
        hotelId={hotelId}
        stay={stay}
        reviewsPage={reviewsPage}
        stayLine={
          <>
            {dates.checkIn} – {dates.checkOut}
            <span aria-hidden="true"> · </span>
            {t("results.nights", { count: result.value.nights })}
            <span aria-hidden="true"> · </span>
            {t("results.guests", { count: stay.guestCount })}
          </>
        }
      />

      {result.value.rooms.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BedDoubleIcon />
            </EmptyMedia>
            <EmptyTitle>{t("details.roomsEmptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("details.roomsEmptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <RoomSelectionProvider
          hotelId={hotelId}
          stay={stay}
          // A room chosen before but no longer free drops out of the choice.
          initialIds={selectedRoomIds.filter((id) =>
            result.value.rooms.some((room) => room.roomId === id),
          )}
        >
          {/* The API sends the cheapest room first. */}
          <ul className="flex flex-col gap-3">
            {result.value.rooms.map((room) => (
              <li key={room.roomId}>
                <RoomCard room={room} />
              </li>
            ))}
          </ul>
        </RoomSelectionProvider>
      )}
    </div>
  );
}

async function RoomCard({ room }: { room: AvailableRoom }) {
  const [t, locale] = await Promise.all([getTranslations("Hotels"), getLocale()]);
  const titleId = `room-${room.roomId}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 transition-colors has-[[aria-pressed=true]]:border-foreground/40 motion-reduce:transition-none sm:flex-row sm:items-center sm:justify-between md:p-5"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 id={titleId} className="font-semibold">
            <bdi>{room.name}</bdi>
          </h3>
          <span className="text-sm text-muted-foreground">
            {t("details.roomNumber", { number: room.roomNumber })}
          </span>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <li>
            <bdi>{room.type}</bdi>
          </li>
          <li className="flex items-center gap-1.5">
            <BedIcon aria-hidden="true" className="size-4" />
            {t("details.beds", { count: room.beds })}
          </li>
          <li className="flex items-center gap-1.5">
            <UsersIcon aria-hidden="true" className="size-4" />
            {t("details.sleeps", { count: room.maxOccupancy })}
          </li>
        </ul>
      </div>

      <div className="flex flex-col gap-4 border-t border-border pt-4 sm:items-end sm:border-t-0 sm:border-s sm:ps-6 sm:pt-0">
        <div className="flex items-end justify-between gap-6">
          <div className="flex flex-col sm:items-end">
            <span className="font-mono text-xl font-semibold tabular-nums">
              <span dir="ltr">{formatPrice(room.pricePerNight, "USD", locale)}</span>
            </span>
            <span className="text-xs text-muted-foreground">{t("results.perNight")}</span>
          </div>
          <div className="flex flex-col items-end">
            <DataLabel>{t("details.totalFor", { count: room.nights })}</DataLabel>
            <span className="font-mono font-medium tabular-nums">
              <span dir="ltr">{formatPrice(room.totalStayPrice, "USD", locale)}</span>
            </span>
          </div>
        </div>
        <RoomSelectButton roomId={room.roomId} describedBy={titleId} />
      </div>
    </article>
  );
}

/** Placeholder of the rooms list while it loads. */
export function HotelRoomsSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-72 max-w-full" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  );
}
