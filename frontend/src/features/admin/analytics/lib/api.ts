// The admin analytics dashboard (BON-01): bookings and revenue per airline or hotel over a UTC
// date range. Admin only, on the account in the cookie, so it runs in the browser.

import { apiFetch, toQuery } from "@/lib/api";

export const BOOKING_TYPES = ["FLIGHT", "HOTEL"] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

/** ProviderAnalyticsDto: one airline or hotel (per currency, which is always USD today). */
export type ProviderAnalytics = {
  type: BookingType;
  providerId: string;
  /** null when the airline or hotel was removed. */
  providerName: string | null;
  /** Every booking made in the range, whatever its status. */
  bookings: number;
  /** Decimal string (PAY-04): CONFIRMED and COMPLETED bookings only. */
  revenue: string;
  currency: string;
};

/** AdminAnalyticsDto. byProvider comes sorted by revenue, highest first. */
export type Analytics = {
  from: string;
  to: string;
  totalBookings: number;
  totalRevenue: string;
  currency: string;
  byProvider: ProviderAnalytics[];
};

export type AnalyticsQuery = {
  /** First booking day, YYYY-MM-DD (UTC), included. */
  from: string;
  /** Last booking day, YYYY-MM-DD (UTC), included. */
  to: string;
  type?: BookingType;
};

export function getAnalytics({ from, to, type }: AnalyticsQuery): Promise<Analytics> {
  return apiFetch<Analytics>(`/api/admin/analytics${toQuery({ from, to, type })}`);
}
