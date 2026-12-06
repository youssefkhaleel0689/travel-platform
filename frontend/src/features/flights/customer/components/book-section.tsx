// Server side of the booking page: reads the chosen flights and cabins from the URL and loads
// those flights (public data), then hands over to the booking form, which runs in the
// browser because it needs the signed-in user's cookie.

import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { settle } from "../lib/api";
import { errorCodeOf } from "../lib/errors";
import { getFlight } from "../lib/queries";
import { flightRoutes } from "../lib/routes";
import { bookingQuery, readBookingSelection, type RawSearchParams } from "../lib/search-params";
import { BookingFlow } from "./booking-flow";
import { ErrorState } from "./state-panels";

export async function BookSection({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const selection = readBookingSelection(await searchParams);
  const t = await getTranslations("Flights.common");
  const backToSearch = (
    <Button asChild variant="outline">
      <Link href={flightRoutes.search}>{t("backToSearch")}</Link>
    </Button>
  );

  // Opened without a chosen flight (an old or edited link): nothing to book.
  if (!selection) return <ErrorState code="FLIGHT_NOT_FOUND" action={backToSearch} />;

  const [outbound, inbound] = await Promise.all([
    settle(getFlight(selection.outbound.flightId)),
    selection.inbound ? settle(getFlight(selection.inbound.flightId)) : null,
  ]);
  if (!outbound.ok) return <ErrorState code={errorCodeOf(outbound.error)} action={backToSearch} />;
  if (inbound && !inbound.ok) {
    return <ErrorState code={errorCodeOf(inbound.error)} action={backToSearch} />;
  }

  const query = new URLSearchParams(bookingQuery(selection)).toString();
  return (
    <BookingFlow
      selection={selection}
      outbound={outbound.value}
      inbound={inbound ? inbound.value : null}
      returnTo={`${flightRoutes.book}?${query}`}
    />
  );
}
