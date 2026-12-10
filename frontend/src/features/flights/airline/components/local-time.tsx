// GEN-06: a flight time as the airport's local clock shows it, with the airport code and
// its IANA time zone, e.g. "Sun, 20 Dec · 08:30 CAI (Africa/Cairo)".

import { useLocale } from "next-intl";
import { formatCalendarDate } from "@/features/flights/customer/lib/format";
import { splitLocalInput } from "../lib/format";

type LocalTimeProps = {
  localInput: string;
  airportId: string;
  timeZone?: string;
  /** Show the time zone name under the time. */
  showZone?: boolean;
};

export function LocalTime({ localInput, airportId, timeZone, showZone = false }: LocalTimeProps) {
  const locale = useLocale();
  const { date, time } = splitLocalInput(localInput);
  return (
    <span className="flex flex-col">
      <span dir="ltr" className="font-mono tabular-nums">
        {time} <span className="text-muted-foreground">{airportId}</span>
      </span>
      <span className="text-xs text-muted-foreground">{formatCalendarDate(date, locale)}</span>
      {showZone && timeZone ? (
        <span dir="ltr" className="font-mono text-xs text-muted-foreground">
          {timeZone}
        </span>
      ) : null}
    </span>
  );
}
