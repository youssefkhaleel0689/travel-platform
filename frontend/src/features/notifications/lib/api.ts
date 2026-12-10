// Calls of the notification center (GEN-01). Every route works on the account in the cookie,
// so these run in the browser (Client Components), never in a prerendered Server Component.

import { apiFetch, apiSend, toQuery } from "@/lib/api";
import type { NotificationFilter, NotificationPage } from "./types";

/** GET /api/notifications: one page of 10, newest first. */
export function getNotifications(filter: NotificationFilter, page: number) {
  return apiFetch<NotificationPage>(
    `/api/notifications${toQuery({ page, unreadOnly: filter === "unread" ? "true" : undefined })}`,
  );
}

/** GET /api/notifications/unread-count */
export async function getUnreadCount(): Promise<number> {
  const { unreadCount } = await apiFetch<{ unreadCount: number }>(
    "/api/notifications/unread-count",
  );
  return unreadCount;
}

/** PATCH /api/notifications/:id/read. Marking a read notice again succeeds. */
export function markAsRead(id: string) {
  return apiSend(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
}

/** PATCH /api/notifications/read-all. Succeeds even when nothing was unread. */
export function markAllAsRead() {
  return apiSend("/api/notifications/read-all", { method: "PATCH" });
}

// The bell and the center are separate components: whichever changes what is read tells the
// other through this window event, so the unread count never lags behind the list.
export const NOTIFICATIONS_CHANGED = "notifications:changed";

export function announceNotificationsChanged() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
