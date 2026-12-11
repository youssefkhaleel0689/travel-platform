// Shapes of the itinerary API answers (docs/api/openapi.yaml, "Itineraries"). Money is a
// decimal string such as "25.50", never a float; dates are "YYYY-MM-DD" calendar dates.

export type PageMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type Page<T> = { items: T[]; meta: PageMeta };

export const VISIBILITIES = ["private", "public"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** Day budget categories (ITN-14). */
export const BUDGET_CATEGORIES = ["food", "accommodation", "local_transport", "activities"] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

/** Summary categories: the four day categories plus intercity transport (ITN-16). */
export const SUMMARY_CATEGORIES = [...BUDGET_CATEGORIES, "intercity_transport"] as const;
export type SummaryCategory = (typeof SUMMARY_CATEGORIES)[number];

export const TRANSPORT_MODES = ["flight", "train", "bus", "car", "ferry", "other"] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number];

/** ITN-03: at most 60 days per itinerary. */
export const MAX_DAYS = 60;
export const MAX_TITLE = 100;
export const MAX_NOTES = 1000;
export const MAX_ACTIVITY_NAME = 100;
export const MAX_ACTIVITY_DESCRIPTION = 1000;
/** ITN-12: images per activity, JPG or PNG, 5 MB each. */
export const MAX_ACTIVITY_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png"] as const;
/** The backend's sanity ceiling for one amount. */
export const MAX_AMOUNT = 100_000_000;

export type ItinerarySummary = {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
  dayCount: number;
  visibility: Visibility;
  updatedAt: string;
};

export type PublicItinerarySummary = ItinerarySummary & {
  authorId: string;
  cities: string[];
};

export type ActivityImage = {
  id: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
};

export type Activity = {
  id: string;
  name: string;
  description: string | null;
  time: string | null;
  cost: string | null;
  currency: string | null;
  images: ActivityImage[];
};

export type BudgetEntry = {
  id: string;
  category: BudgetCategory;
  amount: string;
  currency: string;
};

export type ItineraryDay = {
  id: string;
  dayNumber: number;
  date: string;
  city: string;
  notes: string | null;
  activities: Activity[];
  budgetEntries: BudgetEntry[];
  /** ITN-27: the owner's linked bookings. The public view leaves them out. */
  bookingLinks?: BookingLink[];
};

/** ITN-27: the two kinds of booking a day can link (BookingType in the backend). */
export const BOOKING_TYPES = ["FLIGHT", "HOTEL"] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

/**
 * ITN-27: a confirmed booking linked to a day. `amount` and `currency` are a snapshot of the
 * booking's total when it was linked; it counts in the budget (hotel as accommodation, flight
 * as intercity transport).
 */
export type BookingLink = {
  bookingType: BookingType;
  bookingId: string;
  amount: string;
  currency: string;
  reference: string | null;
  label: string | null;
};

export type TransportCost = {
  id: string;
  mode: TransportMode;
  fromCity: string;
  toCity: string;
  amount: string;
  currency: string;
  dayId: string;
};

export type CityGroup = {
  city: string;
  fromDay: number;
  toDay: number;
  dayCount: number;
  startDate: string;
  endDate: string;
  dayIds: string[];
};

export type Itinerary = {
  id: string;
  ownerId: string;
  title: string;
  countries: string[];
  startDate: string;
  visibility: Visibility;
  days: ItineraryDay[];
  cityGroups: CityGroup[];
  transportCosts: TransportCost[];
  clonedFrom: { itineraryId: string; authorId: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type CategoryTotals = Record<SummaryCategory, string>;

export type BudgetSummary = {
  currency: string;
  total: string;
  byCategory: CategoryTotals;
  byDay: {
    dayId: string;
    dayNumber: number;
    date: string;
    city: string;
    total: string;
    byCategory: CategoryTotals;
  }[];
  byCityGroup: { city: string; fromDay: number; toDay: number; dayCount: number; total: string }[];
  /** The date of the exchange rates used (ITN-18). */
  rateDate: string;
  /** True when the rate provider was down and cached rates were used. */
  ratesStale: boolean;
};

export type PublicItinerary = Itinerary & { budgetSummary?: BudgetSummary };

// Reference data (seeded, GET /api/countries, /cities, /currencies, /airports).
export type Country = { id: string; name: string; currency: string };
export type City = { id: string; name: string; countryId: string };
export type Currency = { id: string };
export type Airport = { id: string; name: string; cityId: string; countryId: string; timeZone: string };

export type ReferenceData = {
  countries: Country[];
  cities: City[];
  currencies: Currency[];
  airports: Airport[];
};

/** GET /api/auth/me, only the fields these pages use. */
export type CurrentUser = {
  id: string;
  name: string;
  preferredCurrency: string | null;
};

export const REPORT_REASONS = [
  "SPAM",
  "HARASSMENT",
  "HATE_SPEECH",
  "INAPPROPRIATE",
  "MISINFORMATION",
  "OTHER",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const MAX_REPORT_DETAILS = 500;
