"use client";

// The checkout's building blocks: the booking summary with its hold timer (PAY-01: 10 minutes),
// the provider's terms with the acceptance (PAY-02), and the outcome panels.

import { useEffect, useState } from "react";
import { BedDoubleIcon, ClockIcon, PlaneIcon, TimerOffIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import type { BookingPolicies, CheckoutBooking } from "../lib/api";

// The look of DataLabel (page-shell.tsx), on a <dt>: DataLabel renders a <p>, which a <dl> cannot hold.
const LABEL = "text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase";

/** Seconds left on the hold, or null when the booking has none. Ticks once a second. */
export function useHoldSeconds(holdExpiresAt: string | null): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!holdExpiresAt) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [holdExpiresAt]);
  if (!holdExpiresAt || now === null) return null;
  const end = new Date(holdExpiresAt).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.floor((end - now) / 1000));
}

function HoldTimer({ seconds }: { seconds: number }) {
  const t = useTranslations("Checkout.summary");
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  const low = seconds <= 120;
  const Icon = seconds === 0 ? TimerOffIcon : ClockIcon;
  return (
    <p
      role="timer"
      className={cn(
        "flex items-center gap-2 text-sm",
        low ? "text-warning" : "text-muted-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span>
        {t.rich("hold", {
          time: `${minutes}:${rest}`,
          mono: (chunks) => (
            <span dir="ltr" className="font-mono font-medium">
              {chunks}
            </span>
          ),
        })}
      </span>
      {/* Screen readers hear the hold only at its last two minutes, not every second. */}
      <span className="sr-only" aria-live="polite">
        {low && seconds > 0 && seconds % 60 === 0 ? t("holdWarning", { minutes }) : ""}
      </span>
    </p>
  );
}

export function BookingSummary({
  booking,
  holdSeconds,
}: {
  booking: CheckoutBooking;
  holdSeconds: number | null;
}) {
  const t = useTranslations("Checkout.summary");
  const locale = useLocale();
  const day = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
    numberingSystem: "latn",
  });
  const departure = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
    numberingSystem: "latn",
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {booking.type === "FLIGHT" ? (
            <PlaneIcon aria-hidden="true" className="size-5 text-muted-foreground" />
          ) : (
            <BedDoubleIcon aria-hidden="true" className="size-5 text-muted-foreground" />
          )}
          {booking.type === "FLIGHT" ? t("flightTitle") : t("hotelTitle")}
        </CardTitle>
        <CardDescription>
          {booking.flight ? (
            <span dir="ltr" className="font-mono">
              {booking.flight.flightNumbers.join(" · ")}
            </span>
          ) : booking.hotel?.name ? (
            <bdi>{booking.hotel.name}</bdi>
          ) : null}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          {booking.flight ? (
            <>
              {booking.flight.departureAtUtc ? (
                <div>
                  <dt className={LABEL}>{t("departure")}</dt>
                  <dd>{departure.format(new Date(booking.flight.departureAtUtc))} UTC</dd>
                </div>
              ) : null}
              <div>
                <dt className={LABEL}>{t("travellers")}</dt>
                <dd>{t("passengers", { count: booking.flight.passengers })}</dd>
              </div>
            </>
          ) : null}
          {booking.hotel ? (
            <>
              <div>
                <dt className={LABEL}>{t("stay")}</dt>
                <dd>
                  {t("dateRange", {
                    start: day.format(new Date(booking.hotel.checkInDate)),
                    end: day.format(new Date(booking.hotel.checkOutDate)),
                  })}
                </dd>
              </div>
              <div>
                <dt className={LABEL}>{t("travellers")}</dt>
                <dd>{t("guests", { count: booking.hotel.guests })}</dd>
              </div>
            </>
          ) : null}
        </dl>
        <Separator />
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm text-muted-foreground">{t("total")}</span>
          <span dir="ltr" className="font-mono text-2xl font-semibold">
            {formatPrice(booking.total, booking.currency, locale)}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{t("usdNote")}</p>
        {holdSeconds !== null ? <HoldTimer seconds={holdSeconds} /> : null}
      </CardContent>
    </Card>
  );
}

/** The provider's terms as the booking carries them (PAY-02). */
export function PolicyDetails({
  booking,
  policies,
}: {
  booking: CheckoutBooking;
  policies: BookingPolicies;
}) {
  const t = useTranslations("Checkout.policies");
  const locale = useLocale();
  const flight = booking.type === "FLIGHT";
  const tiers = policies.cancellationTiers;
  const smallest = tiers.length > 0 ? tiers[tiers.length - 1].days : null;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="policy-cancellation" className="flex flex-col gap-2">
        <h3 id="policy-cancellation" className="font-medium">
          {t("cancellationTitle")}
        </h3>
        {tiers.length === 0 ? (
          <p className="text-sm">{t("noRefund")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {tiers.map((tier) => (
              <li key={tier.days} className="flex justify-between gap-4 border-b border-border py-1.5">
                <span>
                  {flight
                    ? t("tierDeparture", { days: tier.days })
                    : t("tierCheckIn", { days: tier.days })}
                </span>
                <span dir="ltr" className="font-mono">
                  {t("percent", { value: tier.refundPercentage })}
                </span>
              </li>
            ))}
            {smallest !== null && smallest > 0 ? (
              <li className="flex justify-between gap-4 py-1.5 text-muted-foreground">
                <span>
                  {flight
                    ? t("tierLateDeparture", { days: smallest })
                    : t("tierLateCheckIn", { days: smallest })}
                </span>
                <span dir="ltr" className="font-mono">
                  {t("percent", { value: 0 })}
                </span>
              </li>
            ) : null}
          </ul>
        )}
      </section>

      {flight ? (
        <section aria-labelledby="policy-baggage" className="flex flex-col gap-2">
          <h3 id="policy-baggage" className="font-medium">
            {t("baggageTitle")}
          </h3>
          <ul className="list-disc ps-5 text-sm">
            {booking.flight?.freeBaggageCount !== null && booking.flight?.freeBaggageCount !== undefined ? (
              <li>
                {booking.flight.maxBagWeightKg
                  ? t("freeBagsWeight", {
                      count: booking.flight.freeBaggageCount,
                      kg: booking.flight.maxBagWeightKg,
                    })
                  : t("freeBags", { count: booking.flight.freeBaggageCount })}
              </li>
            ) : null}
            {policies.extraBagPrice !== null ? (
              <li>
                {t.rich("extraBagPrice", {
                  price: formatPrice(policies.extraBagPrice, booking.currency, locale),
                  mono: (chunks) => (
                    <span dir="ltr" className="font-mono">
                      {chunks}
                    </span>
                  ),
                })}
              </li>
            ) : null}
            {policies.maxExtraBagsPerPassenger !== null ? (
              <li>{t("maxExtraBags", { count: policies.maxExtraBagsPerPassenger })}</li>
            ) : null}
          </ul>
        </section>
      ) : (
        <section aria-labelledby="policy-times" className="flex flex-col gap-2">
          <h3 id="policy-times" className="font-medium">
            {t("timesTitle")}
          </h3>
          <ul className="list-disc ps-5 text-sm">
            {policies.checkInTime ? (
              <li>
                {t.rich("checkIn", {
                  time: policies.checkInTime,
                  mono: (chunks) => (
                    <span dir="ltr" className="font-mono">
                      {chunks}
                    </span>
                  ),
                })}
              </li>
            ) : null}
            {policies.checkOutTime ? (
              <li>
                {t.rich("checkOut", {
                  time: policies.checkOutTime,
                  mono: (chunks) => (
                    <span dir="ltr" className="font-mono">
                      {chunks}
                    </span>
                  ),
                })}
              </li>
            ) : null}
          </ul>
        </section>
      )}
    </div>
  );
}
