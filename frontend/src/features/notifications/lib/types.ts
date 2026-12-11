// Shapes of the notification endpoints (GEN-01), from docs/api/openapi.yaml.

import type { Page } from "@/lib/api";

/** NotificationDto.type: a closed list, so every notice has a translated title. */
export const NOTIFICATION_TYPES = [
  "BOOKING_CONFIRMED",
  "BOOKING_CANCELLED",
  "REFUND_ISSUED",
  "FLIGHT_SCHEDULE_CHANGED",
  "FLIGHT_CANCELLED",
  "ACCOUNT_SUSPENDED",
  "ACCOUNT_REACTIVATED",
  "PROVIDER_SUSPENDED",
  "PROVIDER_REACTIVATED",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Narrows a type string from the API; a type added later falls back to a generic title. */
export function isNotificationType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

/** NotificationDto.resourceType: what the notice is about, when it is about one thing. */
export type NotificationResourceType =
  | "FLIGHT_BOOKING"
  | "HOTEL_BOOKING"
  | "PAYMENT"
  | "REFUND"
  | "FLIGHT"
  | "AIRLINE"
  | "HOTEL"
  | "ACCOUNT";

/** NotificationDto */
export type AppNotification = {
  id: string;
  type: string;
  /** Written by the backend in English; the page shows a translated title by `type`. */
  title: string;
  /** Written by the backend in English, with the specifics (reference, flight, dates). */
  message: string;
  resourceType?: NotificationResourceType | null;
  resourceId?: string | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
};

export type NotificationPage = Page<AppNotification>;

/** The two lists of the center: everything, or only what is still unread. */
export type NotificationFilter = "all" | "unread";
