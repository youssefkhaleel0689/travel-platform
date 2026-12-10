// Server side of the booking page (HTL-16): reads the hotel, the stay and the chosen rooms from
// the URL and loads the public data (the hotel, its policy and the rooms still free for the
// stay), then hands over to the guest form, which runs in the browser because the hold needs
// the signed-in user's cookie. Same split as Khaled's flight booking (book-section.tsx).

import { ArrowLeftIcon, CircleAlertIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { ErrorState } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";
import { settle, type Settled } from "@/lib/api";
import { errorCodeOf, type HotelErrorCode } from "../lib/errors";
import { getAvailableRooms, getHotel, getHotelPolicy } from "../lib/queries";
import { hotelRoutes } from "../lib/routes";
import { first, stayProblem, type RawSearchParams } from "../lib/search-params";
import type { AvailableRoom } from "../lib/types";
import { bookQuery, isObjectId, readBookQuery } from "./book-query";
import { detailsQuery } from "./details-query";
import { HoldForm } from "./hold-form";

/** The answers that mean "no such hotel for you": a wrong id, a missing or inactive hotel. */
const NOT_FOUND_CODES: readonly HotelErrorCode[] = ["HOTEL_NOT_FOUND", "NOT_FOUND", "INVALID_VALUE"];

/** Today in UTC ("YYYY-MM-DD"). Call it only after `await io()`. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function BookSection({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const params = await searchParams;
  const query = readBookQuery(params);
  const t = await getTranslations("Hotels");

  // An old or edited link: back to the hotel when its id is usable, else to the search.
  if (!query) {
    const hotelId = first(params.hotelId);
    return (
      <BackPanel
        title={t("book.linkTitle")}
        description={t("book.linkDescription")}
        href={isObjectId(hotelId) ? hotelRoutes.details(hotelId) : hotelRoutes.search}
        label={isObjectId(hotelId) ? t("book.backToHotel") : t("details.backToSearch")}
      />
    );
  }

  // The rest runs per request, never in the prerender: the stay rules need today.
  await io();
  if (stayProblem(query, todayUtc()) !== null) {
    return (
      <BackPanel
        title={t("book.stayTitle")}
        description={t("book.stayDescription")}
        href={hotelRoutes.details(query.hotelId)}
        label={t("book.backToHotel")}
      />
    );
  }

  const [hotel, policy, rooms] = await Promise.all([
    settle(getHotel(query.hotelId)),
    settle(getHotelPolicy(query.hotelId)),
    settle(getAvailableRooms(query.hotelId, query.checkInDate, query.checkOutDate)),
  ]);

  if (!hotel.ok && NOT_FOUND_CODES.includes(errorCodeOf(hotel.error))) {
    return (
      <BackPanel
        title={t("details.notFoundTitle")}
        description={t("details.notFoundDescription")}
        href={hotelRoutes.search}
        label={t("details.backToSearch")}
      />
    );
  }
  if (!hotel.ok || !policy.ok || !rooms.ok) {
    return (
      <ErrorState
        title={t("states.errorTitle")}
        description={t(`errors.${errorCodeOf(firstError(hotel, policy, rooms))}`)}
        action={
          <Button asChild variant="outline">
            <Link href={{ pathname: hotelRoutes.book, query: bookQuery(query) }}>
              {t("common.tryAgain")}
            </Link>
          </Button>
        }
      />
    );
  }

  // The chosen rooms that are still free, in the order chosen; the others are no longer free
  // (booked meanwhile, or not this hotel's room at all).
  const chosen = query.roomIds
    .map((id) => rooms.value.rooms.find((room) => room.roomId === id))
    .filter((room): room is AvailableRoom => room !== undefined);
  const unavailableCount = query.roomIds.length - chosen.length;

  // Back to the hotel for the same stay, keeping the rooms that are still free.
  const chooseAgainQuery = {
    ...detailsQuery({ ...query, roomCount: 1 }),
    ...(chosen.length > 0 ? { roomIds: chosen.map((room) => room.roomId).join(",") } : {}),
  };

  return (
    <HoldForm
      hotel={{ id: hotel.value.id, name: hotel.value.name, address: hotel.value.address }}
      stay={{
        checkInDate: query.checkInDate,
        checkOutDate: query.checkOutDate,
        guestCount: query.guestCount,
      }}
      nights={rooms.value.nights}
      rooms={chosen}
      unavailableCount={unavailableCount}
      policy={policy.value}
      chooseAgainQuery={chooseAgainQuery}
      returnTo={`${hotelRoutes.book}?${new URLSearchParams(bookQuery(query)).toString()}`}
    />
  );
}

/** The error of the first failed request. */
function firstError(...results: Settled<unknown>[]): unknown {
  for (const result of results) if (!result.ok) return result.error;
  return null;
}

type BackPanelProps = {
  title: string;
  description: string;
  href: string;
  label: string;
};

/** Nothing to book from this link: a calm way back instead of an error. */
function BackPanel({ title, description, href, label }: BackPanelProps) {
  return (
    <Empty className="border border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleAlertIcon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href={href}>
            <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
            {label}
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
