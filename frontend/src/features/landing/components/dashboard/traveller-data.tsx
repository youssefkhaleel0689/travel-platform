"use client";

// The traveller dashboard's data (PR 14), loaded once for the whole home page: the hero's
// summary line and the dashboard read the same lists from this provider, so nothing is
// fetched twice. Only for a signed-in USER; nothing loads for guests or other roles.
//
// Every list is its own part with its own state, loaded in parallel (Promise.allSettled): a
// failed notifications call never hides the flights. A part shows as soon as it arrives. When
// the tab comes back into focus the lists load again, at most once a minute, keeping what is
// on screen meanwhile. On unmount (or another user) answers still on the way are dropped: the
// shared query functions take no AbortSignal.
//
// Cache Components: nothing here runs on the server. The session is "loading" during the
// prerender, so the provider renders its children and fetches nothing.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSession } from "@/features/auth/components/session-provider";
import { getBooking, getFlight, getMyBookings } from "@/features/flights/customer/lib/queries";
import type { FlightBooking, MyFlightBookings } from "@/features/flights/customer/lib/types";
import {
  getAllCities,
  getHotel,
  getMyHotelBookings,
} from "@/features/hotels/customer/lib/queries";
import type { Hotel, HotelBookingList } from "@/features/hotels/customer/lib/types";
import { getItinerary, getMyItineraries } from "@/features/itineraries/lib/queries";
import type { Itinerary, ItinerarySummary } from "@/features/itineraries/lib/types";
import { getNotifications, getUnreadCount } from "@/features/notifications/lib/api";
import type { NotificationPage } from "@/features/notifications/lib/types";
import { pickNextFlight, shelfItems, stayRows, tripSummary } from "./dashboard-model";

/** Shelf cards and list rows: the hotel details are loaded for these only. */
export const SHELF_LIMIT = 8;
export const LIST_LIMIT = 5;

/** Focus reloads at most this often. */
const RELOAD_AFTER_MS = 60_000;

export type Part<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

export type NextFlightDetail = {
  booking: FlightBooking;
  /** The airline's name, from GET /api/flights/:id; null when that call failed. */
  airline: string | null;
};

export type ItineraryPart = {
  /** meta.totalItems of GET /api/itineraries. */
  total: number;
  /** The most recently updated one (the API sorts by updatedAt, newest first). */
  latest: ItinerarySummary | null;
};

export type TravellerData = {
  flights: Part<MyFlightBookings>;
  /** The next flight's stored booking (local times, airline), when there is one. */
  nextFlight: Part<NextFlightDetail | null>;
  staysUpcoming: Part<HotelBookingList>;
  staysPast: Part<HotelBookingList>;
  itineraries: Part<ItineraryPart>;
  /** The latest itinerary with its days. */
  itinerary: Part<Itinerary | null>;
  notifications: Part<NotificationPage>;
  unread: Part<number>;
  /** Details of the hotels on the shelf and in the list (photos, city), by hotel id. */
  hotels: Record<string, Hotel>;
  /** City names by id, for hotels and itinerary days; empty until loaded. */
  cityNames: Record<string, string>;
};

/** The keys of TravellerData that are parts (not the hotel and city lookups). */
type PartKey = Exclude<keyof TravellerData, "hotels" | "cityNames">;

const LOADING = { status: "loading" } as const;
const ERROR = { status: "error" } as const;

const INITIAL: TravellerData = {
  flights: LOADING,
  nextFlight: LOADING,
  staysUpcoming: LOADING,
  staysPast: LOADING,
  itineraries: LOADING,
  itinerary: LOADING,
  notifications: LOADING,
  unread: LOADING,
  hotels: {},
  cityNames: {},
};

type TravellerContextValue = {
  /**
   * "loading": the session is not known yet; "guest": signed out; "off": another role, or the
   * backend could not say who is signed in.
   */
  access: "loading" | "guest" | "off" | "user";
  data: TravellerData;
};

const TravellerContext = createContext<TravellerContextValue | null>(null);

function ready<T>(data: T): Part<T> {
  return { status: "ready", data };
}

export function TravellerDataProvider({ children }: { children: React.ReactNode }) {
  const { state } = useSession();
  const userId = state.status === "user" && state.user.role === "USER" ? state.user.id : null;
  const access: TravellerContextValue["access"] =
    state.status === "loading"
      ? "loading"
      : state.status === "guest"
        ? "guest"
        : userId
          ? "user"
          : "off";

  // The data belongs to one user: another user (or none) reads INITIAL until theirs loads.
  const [stored, setStored] = useState<{ userId: string; data: TravellerData } | null>(null);
  /** Bumped by every load and on unmount: answers of an older load are dropped. */
  const generation = useRef(0);
  const lastLoad = useRef(0);

  const load = useCallback((forUser: string) => {
    const run = ++generation.current;
    lastLoad.current = Date.now();
    const alive = () => generation.current === run;
    const update = (change: (data: TravellerData) => Partial<TravellerData>) => {
      if (!alive()) return;
      setStored((previous) => {
        const base = previous?.userId === forUser ? previous.data : INITIAL;
        return { userId: forUser, data: { ...base, ...change(base) } };
      });
    };
    /** One part: ready with its answer, or error; the result is passed on for enrichment. */
    const part = <K extends PartKey, T>(
      key: K,
      promise: Promise<T>,
      toPart: (value: T) => TravellerData[K],
    ): Promise<T> =>
      promise.then(
        (value) => {
          update(() => ({ [key]: toPart(value) }) as Partial<TravellerData>);
          return value;
        },
        (error: unknown) => {
          // A failed reload keeps what is on screen; only a first failure shows the error.
          update((data) =>
            data[key].status === "ready" ? {} : ({ [key]: ERROR } as Partial<TravellerData>),
          );
          throw error;
        },
      );

    const flights = part("flights", getMyBookings("UPCOMING", 1), ready);
    const upcoming = part("staysUpcoming", getMyHotelBookings("UPCOMING", 1), ready);
    const past = part("staysPast", getMyHotelBookings("PAST", 1), ready);
    const itineraries = part("itineraries", getMyItineraries(1), (page) =>
      ready({ total: page.meta.totalItems, latest: page.items[0] ?? null }),
    );
    const notifications = part("notifications", getNotifications("all", 1), ready);
    const unread = part("unread", getUnreadCount(), ready);
    const cities = getAllCities().then((list) => {
      update(() => ({ cityNames: Object.fromEntries(list.map((city) => [city.id, city.name])) }));
    });

    // The next flight's stored booking has the airport-local times; its flight, the airline.
    const nextFlight = part(
      "nextFlight",
      flights.then(async (answer) => {
        const next = pickNextFlight(answer.bookings.items, Date.now());
        if (!next) return null;
        const booking = await getBooking(next.booking.id);
        const segment =
          booking.segments.find(
            (item) => item.departureAtUtc === next.booking.segments[next.segmentIndex]?.departureAtUtc,
          ) ?? booking.segments[0];
        const airline = segment
          ? await getFlight(segment.flightId).then(
              (flight) => flight.airline.name,
              () => null,
            )
          : null;
        return { booking, airline };
      }),
      ready,
    );

    const itinerary = part(
      "itinerary",
      itineraries.then((page) => (page.items[0] ? getItinerary(page.items[0].id) : null)),
      ready,
    );

    // Photos and cities of the hotels on screen; a hotel that fails keeps its placeholder.
    const hotels = Promise.allSettled([upcoming, past]).then(async ([up, done]) => {
      const upItems = up.status === "fulfilled" ? up.value.items : [];
      const pastItems = done.status === "fulfilled" ? done.value.items : [];
      const ids = new Set([
        ...shelfItems(upItems, pastItems, SHELF_LIMIT).map((item) => item.hotelId),
        ...stayRows(upItems, pastItems, LIST_LIMIT).map((booking) => booking.hotelId),
      ]);
      const answers = await Promise.allSettled([...ids].map((id) => getHotel(id)));
      const found: Record<string, Hotel> = {};
      for (const answer of answers) {
        if (answer.status === "fulfilled") found[answer.value.id] = answer.value;
      }
      update((data) => ({ hotels: { ...data.hotels, ...found } }));
    });

    void Promise.allSettled([
      flights,
      upcoming,
      past,
      itineraries,
      notifications,
      unread,
      cities,
      nextFlight,
      itinerary,
      hotels,
    ]).then((results) => {
      for (const result of results) {
        if (result.status === "rejected" && alive()) {
          console.error("[dashboard]", result.reason);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!userId) return;
    load(userId);
    const retry = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastLoad.current < RELOAD_AFTER_MS) return;
      load(userId);
    };
    window.addEventListener("focus", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
      // Drop every answer still on the way.
      generation.current += 1;
      window.removeEventListener("focus", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [userId, load]);

  const data = stored && stored.userId === userId ? stored.data : INITIAL;
  // The React Compiler memoizes this object: it changes only with access or data.
  const value: TravellerContextValue = { access, data };

  return <TravellerContext value={value}>{children}</TravellerContext>;
}

export function useTravellerData(): TravellerContextValue {
  const value = useContext(TravellerContext);
  if (!value) throw new Error("useTravellerData must be used inside <TravellerDataProvider>");
  return value;
}

function subscribeMinute(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

/** The time rounded to the minute, read in the browser only (null on the server). */
export function useNowMinute(): number | null {
  return useSyncExternalStore(
    subscribeMinute,
    () => Math.floor(Date.now() / 60_000) * 60_000,
    () => null,
  );
}

/**
 * The hero's summary counts, from the same lists as the dashboard. Null for guests, while
 * loading, or when neither the flights nor the stays could be loaded.
 */
export function useTripSummary(): { trips: number; pending: number } | null {
  const { access, data } = useTravellerData();
  const now = useNowMinute();
  if (access !== "user" || now === null) return null;
  const { flights, staysUpcoming } = data;
  if (flights.status === "loading" || staysUpcoming.status === "loading") return null;
  return tripSummary(
    {
      upcomingFlights: flights.status === "ready" ? flights.data.counts.upcoming : null,
      upcomingStays: staysUpcoming.status === "ready" ? staysUpcoming.data.counts.upcoming : null,
      upcomingStayItems: staysUpcoming.status === "ready" ? staysUpcoming.data.items : null,
    },
    now,
  );
}
