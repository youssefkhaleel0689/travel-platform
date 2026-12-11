// Every itinerary endpoint the pages use, typed. Called from Client Components: the owner's
// data needs the signed-in user's cookie, which the browser attaches.

import { apiFetch, apiFetchBlob, apiSend, jsonBody, toQuery } from "./api";
import type {
  Activity,
  ActivityImage,
  BudgetCategory,
  BudgetEntry,
  BudgetSummary,
  BookingType,
  CurrentUser,
  Itinerary,
  ItinerarySummary,
  Page,
  PublicItinerary,
  PublicItinerarySummary,
  ReportReason,
  TransportCost,
  TransportMode,
  Visibility,
} from "./types";

const enc = encodeURIComponent;

// ---------- itineraries (ITN-01, ITN-03, ITN-05, ITN-07, ITN-20) ----------

export type ItineraryInput = { title: string; countries: string[]; startDate: string };

export const getMyItineraries = (page: number) =>
  apiFetch<Page<ItinerarySummary>>(`/api/itineraries${toQuery({ page })}`);

export const getItinerary = (id: string) => apiFetch<Itinerary>(`/api/itineraries/${enc(id)}`);

export const createItinerary = (input: ItineraryInput) =>
  apiFetch<Itinerary>("/api/itineraries", jsonBody("POST", input));

export const updateItinerary = (id: string, input: Partial<ItineraryInput>) =>
  apiFetch<Itinerary>(`/api/itineraries/${enc(id)}`, jsonBody("PATCH", input));

export const setVisibility = (id: string, visibility: Visibility) =>
  apiFetch<Itinerary>(`/api/itineraries/${enc(id)}/visibility`, jsonBody("PATCH", { visibility }));

export const deleteItinerary = (id: string) =>
  apiSend(`/api/itineraries/${enc(id)}`, { method: "DELETE" });

// ---------- days (ITN-05, ITN-07, ITN-08) ----------

export type DayInput = { city: string; notes?: string };

export const addDay = (id: string, input: DayInput) =>
  apiFetch<Itinerary>(`/api/itineraries/${enc(id)}/days`, jsonBody("POST", input));

export const updateDay = (id: string, dayId: string, input: Partial<DayInput>) =>
  apiFetch<Itinerary>(`/api/itineraries/${enc(id)}/days/${enc(dayId)}`, jsonBody("PATCH", input));

export const deleteDay = (id: string, dayId: string) =>
  apiFetch<Itinerary>(`/api/itineraries/${enc(id)}/days/${enc(dayId)}`, { method: "DELETE" });

/** Moves a day to `position` (1-based); the dates follow the new order. */
export const reorderDay = (id: string, dayId: string, position: number) =>
  apiFetch<Itinerary>(
    `/api/itineraries/${enc(id)}/days/reorder`,
    jsonBody("PATCH", { dayId, position }),
  );

// ---------- activities and images (ITN-10, ITN-12) ----------

export type ActivityInput = {
  name: string;
  description?: string;
  time?: string;
  cost?: number;
  currency?: string;
};

export const addActivity = (id: string, dayId: string, input: ActivityInput) =>
  apiFetch<Activity>(
    `/api/itineraries/${enc(id)}/days/${enc(dayId)}/activities`,
    jsonBody("POST", input),
  );

export const updateActivity = (activityId: string, input: Partial<ActivityInput>) =>
  apiFetch<Activity>(`/api/activities/${enc(activityId)}`, jsonBody("PATCH", input));

export const deleteActivity = (activityId: string) =>
  apiSend(`/api/activities/${enc(activityId)}`, { method: "DELETE" });

export function uploadActivityImage(activityId: string, file: File) {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<ActivityImage>(`/api/activities/${enc(activityId)}/images`, {
    method: "POST",
    body,
  });
}

export const deleteActivityImage = (activityId: string, imageId: string) =>
  apiSend(`/api/activities/${enc(activityId)}/images/${enc(imageId)}`, { method: "DELETE" });

// ---------- budget entries and transport (ITN-14, ITN-16) ----------

export type BudgetEntryInput = { category: BudgetCategory; amount: number; currency: string };

export const addBudgetEntry = (id: string, dayId: string, input: BudgetEntryInput) =>
  apiFetch<BudgetEntry>(
    `/api/itineraries/${enc(id)}/days/${enc(dayId)}/budgets`,
    jsonBody("POST", input),
  );

export const updateBudgetEntry = (entryId: string, input: Partial<BudgetEntryInput>) =>
  apiFetch<BudgetEntry>(`/api/budgets/${enc(entryId)}`, jsonBody("PATCH", input));

export const deleteBudgetEntry = (entryId: string) =>
  apiSend(`/api/budgets/${enc(entryId)}`, { method: "DELETE" });

export type TransportInput = {
  mode: TransportMode;
  fromCity: string;
  toCity: string;
  amount: number;
  currency: string;
  dayId: string;
};

export const addTransportCost = (id: string, input: TransportInput) =>
  apiFetch<TransportCost>(`/api/itineraries/${enc(id)}/transport-costs`, jsonBody("POST", input));

export const updateTransportCost = (costId: string, input: Partial<TransportInput>) =>
  apiFetch<TransportCost>(`/api/transport-costs/${enc(costId)}`, jsonBody("PATCH", input));

export const deleteTransportCost = (costId: string) =>
  apiSend(`/api/transport-costs/${enc(costId)}`, { method: "DELETE" });

// ---------- totals and currency (ITN-16, ITN-18) ----------

export const getBudgetSummary = (id: string, currency: string) =>
  apiFetch<BudgetSummary>(`/api/itineraries/${enc(id)}/budget-summary${toQuery({ currency })}`);

// ---------- public itineraries (ITN-20, ITN-21) ----------

export type PublicSearch = {
  page: number;
  q?: string;
  country?: string;
  city?: string;
  minDays?: number;
  maxDays?: number;
};

export const searchPublicItineraries = (search: PublicSearch) =>
  apiFetch<Page<PublicItinerarySummary>>(`/api/itineraries/public/search${toQuery(search)}`);

/** With a currency the answer includes the converted totals (budgetSummary). */
export const getPublicItinerary = (id: string, currency?: string) =>
  apiFetch<PublicItinerary>(`/api/itineraries/public/${enc(id)}${toQuery({ currency })}`);

export const cloneItinerary = (id: string) =>
  apiFetch<Itinerary>(`/api/itineraries/${enc(id)}/clone`, { method: "POST" });

// ---------- people and reports ----------

/** The signed-in user, or null for a guest (the call answers 401). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  try {
    return await apiFetch<CurrentUser>("/api/auth/me");
  } catch {
    return null;
  }
}

/** An author's display name (public author page, BLG-12). */
export const getAuthor = (authorId: string) =>
  apiFetch<{ id: string; name: string }>(`/api/authors/${enc(authorId)}`);

export type ReportInput = {
  targetType: "ITINERARY";
  targetId: string;
  reason: ReportReason;
  details?: string;
};

export const reportContent = (input: ReportInput) =>
  apiFetch<unknown>("/api/reports", jsonBody("POST", input));

// ---------- linked bookings (ITN-27) and PDF export (ITN-28) ----------

export type LinkBookingInput = { bookingType: BookingType; bookingId: string; label: string };

/**
 * POST /api/itineraries/:id/days/:dayId/bookings. The booking must be the owner's and
 * CONFIRMED or COMPLETED, and not linked to any day yet. `label` is sent every time: the DTO
 * marks it optional, but its validator has no @IsOptional, so an absent label fails.
 */
export const linkBooking = (id: string, dayId: string, input: LinkBookingInput) =>
  apiFetch<unknown>(`/api/itineraries/${enc(id)}/days/${enc(dayId)}/bookings`, jsonBody("POST", input));

/** DELETE /api/itineraries/:id/days/:dayId/bookings/:bookingType/:bookingId (the booking stays). */
export const unlinkBooking = (id: string, dayId: string, bookingType: BookingType, bookingId: string) =>
  apiSend(`/api/itineraries/${enc(id)}/days/${enc(dayId)}/bookings/${enc(bookingType)}/${enc(bookingId)}`, {
    method: "DELETE",
  });

/** GET /api/itineraries/:id/pdf?currency=: the owner's itinerary as a PDF, totals in `currency`. */
export const getItineraryPdf = (id: string, currency: string) =>
  apiFetchBlob(`/api/itineraries/${enc(id)}/pdf${toQuery({ currency })}`);
