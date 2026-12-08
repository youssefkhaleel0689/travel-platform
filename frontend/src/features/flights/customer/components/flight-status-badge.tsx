// FLT-30: a flight's own state (Scheduled, Cancelled, Departed), not a booking state, so it
// is not BookingStatusBadge; it follows the same look: outlined badge, dot and word.

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { FlightStatus } from "../lib/types";

// Record<FlightStatus, ...>: a status added to FLIGHT_STATUSES without a colour fails tsc.
const statusColour = {
  SCHEDULED: "text-success",
  CANCELLED: "text-destructive",
  DEPARTED: "text-muted-foreground",
} as const satisfies Record<FlightStatus, string>;

type FlightStatusBadgeProps = {
  status: FlightStatus;
  className?: string;
};

export function FlightStatusBadge({ status, className }: FlightStatusBadgeProps) {
  const t = useTranslations("Flights.flightStatus");

  return (
    <Badge variant="outline" data-status={status} className={cn(statusColour[status], className)}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {t(status)}
    </Badge>
  );
}
