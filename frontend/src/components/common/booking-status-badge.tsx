// GEN-11: the one way to show a booking state. No "use client": it renders in Server and
// Client Components alike (useTranslations works in both while the component is not async).

import { useTranslations } from "next-intl";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import type { BookingStatus } from "@/lib/booking-status";

// Record<BookingStatus, ...>: a status added to BOOKING_STATUSES without a colour fails tsc.
const statusColour = {
  PENDING_PAYMENT: "text-warning",
  CONFIRMED: "text-success",
  COMPLETED: "text-info",
  CANCELLED: "text-destructive",
  EXPIRED: "text-muted-foreground",
} as const satisfies Record<BookingStatus, string>;

type BookingStatusBadgeProps = {
  status: BookingStatus;
  className?: string;
};

export function BookingStatusBadge({ status, className }: BookingStatusBadgeProps) {
  const t = useTranslations("BookingStatus");

  return (
    <Badge
      variant="outline"
      data-status={status}
      className={cn(statusColour[status], className)}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {t(status)}
    </Badge>
  );
}
