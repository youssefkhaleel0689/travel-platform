// The departures-board line of one flight: departure time and airport, the duration, arrival
// time and airport (GEN-06). Times are airport-local as the API sends them. No "use client":
// it renders in Server and Client Components (the hooks are not async).

import { PlaneIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { dayDifference, formatCalendarDate, localParts, splitDuration } from "../lib/format";

type FlightTimelineProps = {
  departureLocalTime: string;
  arrivalLocalTime: string;
  departureAirportId: string;
  arrivalAirportId: string;
  durationMinutes: number;
  /** "lg" for the flight details page. */
  size?: "default" | "lg";
  className?: string;
};

export function FlightTimeline({
  departureLocalTime,
  arrivalLocalTime,
  departureAirportId,
  arrivalAirportId,
  durationMinutes,
  size = "default",
  className,
}: FlightTimelineProps) {
  const t = useTranslations("Flights.common");
  const locale = useLocale();
  const departure = localParts(departureLocalTime);
  const arrival = localParts(arrivalLocalTime);
  // A flight that lands on a later local date shows "+1" next to the arrival time.
  const laterDays = dayDifference(departure.date, arrival.date);
  const time = cn(
    "font-mono font-semibold tracking-tight tabular-nums",
    // Two times and the line must fit a 320px phone: the large size starts at 30px.
    size === "lg" ? "text-3xl sm:text-5xl" : "text-2xl md:text-3xl",
  );

  return (
    <div
      className={cn(
        "grid grid-cols-[auto_minmax(3rem,1fr)_auto] items-center gap-x-4 gap-y-1",
        className,
      )}
    >
      <p className={time}>
        <span dir="ltr">{departure.time}</span>
      </p>
      <div aria-hidden="true" className="flex items-center gap-2 text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {/* Lucide's plane points to the top end corner: turned to face the arrival. */}
        <PlaneIcon className="size-4 rotate-45 rtl:-rotate-135" />
        <span className="h-px flex-1 bg-border" />
      </div>
      <p className={cn(time, "text-end")}>
        <span dir="ltr">{arrival.time}</span>
        {laterDays > 0 ? (
          <>
            <sup
              dir="ltr"
              aria-hidden="true"
              className="ms-1 text-xs font-medium text-muted-foreground"
            >
              +{laterDays}
            </sup>
            <span className="sr-only">{t("arrivesLater", { count: laterDays })}</span>
          </>
        ) : null}
      </p>

      <p className="font-mono text-sm font-medium">
        <span dir="ltr">{departureAirportId}</span>
      </p>
      <p className="text-center text-xs text-muted-foreground">
        {t("duration", splitDuration(durationMinutes))}
        <span aria-hidden="true"> · </span>
        {t("nonstop")}
      </p>
      <p className="text-end font-mono text-sm font-medium">
        <span dir="ltr">{arrivalAirportId}</span>
      </p>

      <p className="text-xs text-muted-foreground">{formatCalendarDate(departure.date, locale)}</p>
      <span />
      <p className="text-end text-xs text-muted-foreground">
        {formatCalendarDate(arrival.date, locale)}
      </p>
    </div>
  );
}
