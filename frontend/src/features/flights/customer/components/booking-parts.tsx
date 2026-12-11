// Pieces of a booking shown before payment (FLT-21) and on a stored booking (FLT-22, FLT-23):
// the flight segments, the passengers with their fares and bags, the price breakdown and the
// airline terms. No "use client": none of the hooks is async, so they render on either side.

import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { formatPrice } from "../lib/format";
import type { BookingPassenger, BookingSegment, FlightBookingSummary } from "../lib/types";
import { CancellationTiers } from "./cancellation-tiers";
import { FlightTimeline } from "./flight-timeline";
import { DataLabel } from "./page-shell";

/** A card around one part of a booking, with an h2. */
export function BookingCard({
  title,
  aside,
  className,
  children,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-border bg-card p-5 md:p-6",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

type SegmentListProps = {
  segments: Pick<
    BookingSegment,
    | "flightNumber"
    | "departureAirportId"
    | "arrivalAirportId"
    | "departureLocalTime"
    | "arrivalLocalTime"
    | "durationMinutes"
    | "cabin"
    | "pricePerSeat"
    | "freeBaggageCount"
    | "maxBagWeightKg"
  >[];
};

/** Each flight of the booking, outbound first (a round trip has two). */
export function SegmentList({ segments }: SegmentListProps) {
  const t = useTranslations("Flights.booking");
  const tCommon = useTranslations("Flights.common");
  const tCabins = useTranslations("Flights.cabins");
  const locale = useLocale();

  return (
    <ol className="flex flex-col">
      {segments.map((segment, index) => (
        <li
          key={`${segment.flightNumber}-${segment.departureLocalTime}`}
          className="flex flex-col gap-4 border-b border-border py-5 first:pt-0 last:border-b-0 last:pb-0"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <DataLabel>
              {segments.length > 1 ? (index === 0 ? t("outbound") : t("return")) : t("flight")}
            </DataLabel>
            <p className="text-sm text-muted-foreground">
              <span dir="ltr" className="font-mono text-foreground">
                {segment.flightNumber}
              </span>
              <span aria-hidden="true"> · </span>
              {tCabins(segment.cabin)}
            </p>
          </div>
          <FlightTimeline
            departureLocalTime={segment.departureLocalTime}
            arrivalLocalTime={segment.arrivalLocalTime}
            departureAirportId={segment.departureAirportId}
            arrivalAirportId={segment.arrivalAirportId}
            durationMinutes={segment.durationMinutes}
          />
          <p className="text-xs text-muted-foreground">
            {tCommon("freeBags", { count: segment.freeBaggageCount, kg: segment.maxBagWeightKg })}
            <span aria-hidden="true"> · </span>
            {t("seatPrice")}{" "}
            <span dir="ltr" className="font-mono text-foreground">
              {formatPrice(segment.pricePerSeat, "USD", locale)}
            </span>
          </p>
        </li>
      ))}
    </ol>
  );
}

/** The passengers with type, masked document, extra bags and fare. */
export function PassengerList({
  passengers,
  currency,
}: {
  passengers: BookingPassenger[];
  currency: string;
}) {
  const t = useTranslations("Flights.booking");
  const tTypes = useTranslations("Flights.passengerTypes");
  const locale = useLocale();

  return (
    <ol className="flex flex-col">
      {passengers.map((passenger, index) => (
        <li
          key={`${passenger.fullName}-${index}`}
          className="flex flex-col gap-2 border-b border-border py-4 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-medium">
              <bdi>{passenger.fullName}</bdi>
            </p>
            <p className="text-sm text-muted-foreground">
              {tTypes(passenger.passengerType)}
              <span aria-hidden="true"> · </span>
              {t("document")}{" "}
              <span dir="ltr" className="font-mono">
                {passenger.documentNumber}
              </span>
            </p>
            {passenger.extraBags ? (
              <p className="text-sm text-muted-foreground">
                {t("extraBagsLine", {
                  count: passenger.extraBags.count,
                  kg: passenger.extraBags.weightKg,
                })}
                <span aria-hidden="true"> · </span>
                <span dir="ltr" className="font-mono text-foreground">
                  {formatPrice(passenger.extraBags.fee, currency, locale)}
                </span>
              </p>
            ) : null}
          </div>
          <p className="shrink-0 font-mono tabular-nums sm:text-end">
            <span className="me-2 font-sans text-xs text-muted-foreground sm:hidden">
              {t("fare")}
            </span>
            <span dir="ltr">{formatPrice(passenger.fare, currency, locale)}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Fares, extra bags and the total, as computed by the backend. */
export function PriceBreakdown({ price }: { price: FlightBookingSummary["price"] }) {
  const t = useTranslations("Flights.booking");
  const locale = useLocale();
  const row = "flex items-baseline justify-between gap-4";

  return (
    <dl className="flex flex-col gap-2 text-sm">
      <div className={row}>
        <dt className="text-muted-foreground">{t("fares")}</dt>
        <dd className="font-mono tabular-nums">
          <span dir="ltr">{formatPrice(price.subtotal, price.currency, locale)}</span>
        </dd>
      </div>
      <div className={row}>
        <dt className="text-muted-foreground">{t("extraBaggage")}</dt>
        <dd className="font-mono tabular-nums">
          <span dir="ltr">{formatPrice(price.baggageTotal, price.currency, locale)}</span>
        </dd>
      </div>
      <div className={cn(row, "mt-2 border-t border-border pt-4")}>
        <dt className="font-medium">{t("total")}</dt>
        <dd className="font-mono text-2xl font-semibold tabular-nums">
          <span dir="ltr">{formatPrice(price.total, price.currency, locale)}</span>
        </dd>
      </div>
    </dl>
  );
}

/** The airline terms this booking is made under: extra-bag price and refund tiers. */
export function TermsSummary({ policy }: { policy: FlightBookingSummary["policy"] }) {
  const t = useTranslations("Flights.details");
  const locale = useLocale();
  const { extraBagPrice, maxExtraBagsPerPassenger } = policy;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex flex-col gap-2">
        <DataLabel>{t("baggageTitle")}</DataLabel>
        <p className="text-sm">
          {extraBagPrice !== null && (maxExtraBagsPerPassenger ?? 0) > 0
            ? t.rich("extraBags", {
                price: () => (
                  <span dir="ltr" className="font-mono">
                    {formatPrice(extraBagPrice, "USD", locale)}
                  </span>
                ),
                max: maxExtraBagsPerPassenger ?? 0,
              })
            : t("noExtraBags")}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <DataLabel>{t("cancellationTitle")}</DataLabel>
        <CancellationTiers tiers={policy.cancellationTiers} />
      </div>
    </div>
  );
}

/** An error message with an icon and words (DESIGN.md: never colour alone). */
export function InlineAlert({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground",
        className,
      )}
    >
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const STEPS = ["passengers", "review", "payment"] as const;
export type BookingStep = (typeof STEPS)[number];

/** Passengers, review, payment: where the traveller is in the booking. */
export function StepIndicator({ current }: { current: BookingStep }) {
  const t = useTranslations("Flights.book.steps");
  const currentIndex = STEPS.indexOf(current);

  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      {STEPS.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li key={step} className="flex items-center gap-3">
            <span
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-2",
                active ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border font-mono text-xs",
                  active ? "border-foreground bg-foreground text-background" : "border-border",
                )}
              >
                {done ? <CheckIcon className="size-3.5" /> : index + 1}
              </span>
              {t(step)}
              {done ? <span className="sr-only">{t("done")}</span> : null}
            </span>
            {index < STEPS.length - 1 ? (
              <span aria-hidden="true" className="h-px w-6 bg-border md:w-10" />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
