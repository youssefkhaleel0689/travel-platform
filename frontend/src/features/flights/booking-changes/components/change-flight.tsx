"use client";

// FLT-27: move one flight of a confirmed booking to another flight on the same route and in
// the same cabin. The traveller picks a date, sees the other flights with the fare
// difference for the whole booking (worked out with the backend's rule, lib/fare.ts), and
// confirms. The backend then answers one of three ways:
// - same fare: changed at once;
// - lower fare: changed at once and the difference refunded (a link to the refund, PAY-03);
// - higher fare: the new seats are held for 10 minutes while the difference is paid with the
//   checkout's card form (Stripe Payment Element), then the change is applied.
// The backend computes the real amount; the browser only shows the expected one first.

import { useState } from "react";
import {
  ArrowRightIcon,
  CircleCheckIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { PaymentForm } from "@/features/checkout/components/payment-form";
import { refundHref } from "@/features/checkout/lib/routes";
import { isStripeConfigured } from "@/features/checkout/lib/stripe";
import { InlineAlert } from "../../customer/components/booking-parts";
import { formatCalendarDate, localParts } from "../../customer/lib/format";
import { searchFlights } from "../../customer/lib/queries";
import { DEFAULT_CRITERIA } from "../../customer/lib/search-params";
import type { BookingSegment, FlightSearchItem } from "../../customer/lib/types";
import { applyPaidChange, changeFlight } from "../lib/api";
import { changeErrorCode, type ChangeErrorCode } from "../lib/errors";
import { differenceKind, fareDifference } from "../lib/fare";

/** How long to keep asking the backend to apply a change Stripe just took payment for. */
const APPLY_RETRY_MS = 2000;
const APPLY_LIMIT_MS = 30_000;

type Option = {
  flight: FlightSearchItem;
  price: string;
  difference: string;
  /** False when the trip would no longer be in order (outbound must land first). */
  fitsTrip: boolean;
};

type Stage =
  | { kind: "closed" }
  | { kind: "search" }
  | { kind: "confirm"; option: Option }
  | { kind: "sending"; option: Option }
  | {
      kind: "paying";
      option: Option;
      clientSecret: string;
      amount: string;
      currency: string;
      holdExpiresAt: string;
    }
  | { kind: "applying"; option: Option; amount: string; currency: string }
  | {
      kind: "done";
      outcome: "none" | "paid" | "refund" | "refundFailed";
      flightNumber: string;
      amount: string;
      currency: string;
      refundId: string | null;
    };

type ChangeFlightProps = {
  bookingId: string;
  segmentIndex: number;
  segment: BookingSegment;
  /** The booking's other flight on a round trip, to keep the trip in order. */
  otherSegment: BookingSegment | null;
  passengerTypes: string[];
  currency: string;
  departed: boolean;
  /** Another change is waiting for payment: no new one until it ends. */
  blocked: boolean;
  /** The booking changed: load it again. */
  onChanged: () => void;
};

export function ChangeFlight(props: ChangeFlightProps) {
  const { bookingId, segmentIndex, segment, passengerTypes, currency, departed, blocked } = props;
  const t = useTranslations("FlightChanges.change");
  const tErrors = useTranslations("FlightChanges.errors");
  const locale = useLocale();

  const [stage, setStage] = useState<Stage>({ kind: "closed" });
  const [date, setDate] = useState(() => localParts(segment.departureLocalTime).date);
  const [results, setResults] = useState<{
    options: Option[];
    page: number;
    more: boolean;
  } | null>(null);
  const [searching, setSearching] = useState(false);
  const [failure, setFailure] = useState<ChangeErrorCode | null>(null);
  // Stripe's own reason for a refused card, already in the page's language (Elements locale).
  const [stripeMessage, setStripeMessage] = useState<string | null>(null);

  const price = (amount: string) => formatPrice(amount.replace("-", ""), currency, locale);
  const seatsNeeded = passengerTypes.filter((type) => type !== "INFANT").length;

  async function search(page: number) {
    if (!date) return;
    setSearching(true);
    setFailure(null);
    try {
      const answer = await searchFlights({
        ...DEFAULT_CRITERIA,
        tripType: "ONE_WAY",
        departureAirportId: segment.departureAirportId,
        arrivalAirportId: segment.arrivalAirportId,
        departureDate: date,
        adults: passengerTypes.filter((type) => type === "ADULT").length,
        children: passengerTypes.filter((type) => type === "CHILD").length,
        infants: passengerTypes.filter((type) => type === "INFANT").length,
        cabin: segment.cabin,
        sortBy: "price",
        sortOrder: "asc",
        page,
      });
      const options = answer.outbound.items.flatMap((flight): Option[] => {
        if (flight.id === segment.flightId) return [];
        const cabin = flight.cabins.find((c) => c.category === segment.cabin);
        if (!cabin || cabin.seatsAvailable < seatsNeeded) return [];
        const difference = fareDifference(passengerTypes, segment.pricePerSeat, cabin.pricePerSeat);
        if (difference === null) return [];
        return [
          {
            flight,
            price: cabin.pricePerSeat,
            difference,
            fitsTrip: fitsTrip(flight),
          },
        ];
      });
      setResults((current) => ({
        options: page === 1 || !current ? options : [...current.options, ...options],
        page,
        more: answer.outbound.meta.hasNextPage,
      }));
    } catch (error) {
      setFailure(changeErrorCode(error));
    } finally {
      setSearching(false);
    }
  }

  function fitsTrip(flight: FlightSearchItem): boolean {
    const other = props.otherSegment;
    if (!other) return true;
    return segmentIndex === 0
      ? Date.parse(flight.arrivalAtUtc) < Date.parse(other.departureAtUtc)
      : Date.parse(other.arrivalAtUtc) < Date.parse(flight.departureAtUtc);
  }

  async function confirm(option: Option) {
    setStage({ kind: "sending", option });
    setFailure(null);
    try {
      const answer = await changeFlight(bookingId, segmentIndex, option.flight.id);
      if (answer.requiresPayment) {
        if (!answer.clientSecret) throw new ApiError(503, "PAYMENTS_UNAVAILABLE");
        setStage({
          kind: "paying",
          option,
          clientSecret: answer.clientSecret,
          amount: answer.amountDifference,
          currency: answer.currency,
          holdExpiresAt: answer.holdExpiresAt,
        });
        return;
      }
      const kind = differenceKind(answer.amountDifference);
      setStage({
        kind: "done",
        outcome:
          kind === "refund" ? (answer.refunded === false ? "refundFailed" : "refund") : "none",
        flightNumber: option.flight.flightNumber,
        amount: answer.amountDifference,
        currency: answer.currency,
        refundId: answer.refundId ?? null,
      });
      props.onChanged();
    } catch (error) {
      setFailure(changeErrorCode(error));
      setStage({ kind: "confirm", option });
      if (changeErrorCode(error) === "CHANGE_ALREADY_PENDING") props.onChanged();
    }
  }

  /** Stripe took the payment: ask the backend to apply the change (the webhook may lag). */
  async function apply(option: Option, amount: string, paidCurrency: string) {
    setStage({ kind: "applying", option, amount, currency: paidCurrency });
    setFailure(null);
    const started = Date.now();
    for (;;) {
      try {
        await applyPaidChange(bookingId);
        setStage({
          kind: "done",
          outcome: "paid",
          flightNumber: option.flight.flightNumber,
          amount,
          currency: paidCurrency,
          refundId: null,
        });
        props.onChanged();
        return;
      } catch (error) {
        const code = changeErrorCode(error);
        if (code === "PAYMENT_NOT_SUCCEEDED" && Date.now() - started < APPLY_LIMIT_MS) {
          await new Promise((resolve) => window.setTimeout(resolve, APPLY_RETRY_MS));
          continue;
        }
        // Also when the backend's own job applied or released it meanwhile: load it again.
        setFailure(code);
        setStage({ kind: "closed" });
        props.onChanged();
        return;
      }
    }
  }

  const route = (
    <span dir="ltr" className="font-mono">
      {segment.departureAirportId} → {segment.arrivalAirportId}
    </span>
  );
  const current = localParts(segment.departureLocalTime);

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">
            {route}{" "}
            <span dir="ltr" className="font-mono text-muted-foreground">
              {segment.flightNumber}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">
            {formatCalendarDate(current.date, locale)}{" "}
            <span dir="ltr" className="font-mono">
              {current.time}
            </span>{" "}
            · {t("pricePerSeat", { price: price(segment.pricePerSeat) })}
          </p>
        </div>
        {/* Also after a finished change: the traveller may change again. */}
        {stage.kind === "closed" || stage.kind === "done" ? (
          <Button
            type="button"
            variant="outline"
            disabled={departed || blocked}
            onClick={() => {
              setStage({ kind: "search" });
              setFailure(null);
            }}
          >
            <RefreshCwIcon data-icon="inline-start" />
            {t("open")}
          </Button>
        ) : null}
      </div>

      {departed ? <p className="text-sm text-muted-foreground">{t("departed")}</p> : null}

      {stage.kind === "search" ? (
        <div className="flex flex-col gap-4">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              void search(1);
            }}
          >
            <Field className="sm:max-w-56">
              <FieldLabel htmlFor={`change-date-${segmentIndex}`}>{t("dateLabel")}</FieldLabel>
              <Input
                id={`change-date-${segmentIndex}`}
                type="date"
                value={date}
                required
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={searching || !date}>
                {searching ? (
                  <Loader2Icon
                    data-icon="inline-start"
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : (
                  <SearchIcon data-icon="inline-start" />
                )}
                {t("search")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setStage({ kind: "closed" });
                  setResults(null);
                  setFailure(null);
                }}
              >
                {t("cancel")}
              </Button>
            </div>
          </form>
          <p className="text-xs text-muted-foreground">{t("rules")}</p>

          {results ? (
            results.options.length === 0 ? (
              <p className="text-sm text-muted-foreground" role="status">
                {t("noResults")}
              </p>
            ) : (
              <ul className="flex flex-col gap-2" aria-label={t("resultsLabel")}>
                {results.options.map((option) => (
                  <OptionRow
                    key={option.flight.id}
                    option={option}
                    currency={currency}
                    onChoose={() => setStage({ kind: "confirm", option })}
                  />
                ))}
              </ul>
            )
          ) : null}
          {results?.more ? (
            <Button
              type="button"
              variant="secondary"
              className="w-fit"
              disabled={searching}
              onClick={() => void search(results.page + 1)}
            >
              {t("more")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {stage.kind === "confirm" || stage.kind === "sending" ? (
        <div className="flex flex-col gap-3 rounded-lg bg-secondary/60 p-4">
          <p className="font-medium">
            {t.rich("confirmTitle", {
              flight: stage.option.flight.flightNumber,
              mono: (chunks) => (
                <span dir="ltr" className="font-mono">
                  {chunks}
                </span>
              ),
            })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t(`confirm.${differenceKind(stage.option.difference)}`, {
              amount: price(stage.option.difference),
            })}
          </p>
          <p className="text-sm text-muted-foreground">{t("seatsCleared")}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={differenceKind(stage.option.difference) === "pay" ? "brand" : "default"}
              disabled={stage.kind === "sending"}
              onClick={() => void confirm(stage.option)}
            >
              {stage.kind === "sending" ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : null}
              {differenceKind(stage.option.difference) === "pay"
                ? t("continueToPay")
                : t("confirmButton")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={stage.kind === "sending"}
              onClick={() => {
                setStage({ kind: "search" });
                setFailure(null);
              }}
            >
              {t("back")}
            </Button>
          </div>
        </div>
      ) : null}

      {stage.kind === "paying" ? (
        <div className="flex flex-col gap-3">
          <p className="font-medium">{t("payTitle")}</p>
          <p className="text-sm text-muted-foreground">
            {t("payHold", { time: clockTime(stage.holdExpiresAt, locale) })}
          </p>
          {isStripeConfigured() ? (
            <PaymentForm
              clientSecret={stage.clientSecret}
              amount={stage.amount}
              currency={stage.currency}
              disabled={false}
              onSubmitted={() => {
                setStripeMessage(null);
                void apply(stage.option, stage.amount, stage.currency);
              }}
              onDeclined={(message) => {
                setFailure(message ? null : "CARD_DECLINED");
                setStripeMessage(message);
              }}
            />
          ) : (
            <InlineAlert>
              <p>{tErrors("PAYMENTS_UNAVAILABLE")}</p>
            </InlineAlert>
          )}
        </div>
      ) : null}

      {stage.kind === "applying" ? (
        <p className="flex items-center gap-2 text-sm" role="status">
          <Loader2Icon
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          {t("applying")}
        </p>
      ) : null}

      {stage.kind === "done" ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-success/40 bg-success/10 p-4 text-sm"
        >
          <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
          <div className="flex flex-col gap-2">
            <p>
              {t.rich(`done.${stage.outcome}`, {
                flight: stage.flightNumber,
                amount: price(stage.amount),
                mono: (chunks) => (
                  <span dir="ltr" className="font-mono">
                    {chunks}
                  </span>
                ),
              })}
            </p>
            {stage.refundId ? (
              <Link href={refundHref(stage.refundId)} className="w-fit font-medium underline">
                {t("viewRefund")}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {failure || (stage.kind === "paying" && stripeMessage) ? (
        <InlineAlert>
          <p>{failure ? tErrors(failure) : stripeMessage}</p>
        </InlineAlert>
      ) : null}
    </div>
  );
}

function OptionRow({
  option,
  currency,
  onChoose,
}: {
  option: Option;
  currency: string;
  onChoose: () => void;
}) {
  const t = useTranslations("FlightChanges.change");
  const locale = useLocale();
  const kind = differenceKind(option.difference);
  const departure = localParts(option.flight.departureLocalTime);
  const arrival = localParts(option.flight.arrivalLocalTime);
  const amount = formatPrice(option.difference.replace("-", ""), currency, locale);

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span dir="ltr" className="font-mono">
            {departure.time}
          </span>
          <ArrowRightIcon aria-hidden="true" className="size-3.5 rtl:rotate-180" />
          <span dir="ltr" className="font-mono">
            {arrival.time}
          </span>
          <span className="text-muted-foreground">
            <bdi>{option.flight.airline.name}</bdi>{" "}
            <span dir="ltr" className="font-mono">
              {option.flight.flightNumber}
            </span>
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          {t("pricePerSeat", {
            price: formatPrice(option.price, currency, locale),
          })}
          {option.fitsTrip ? null : <> · {t("breaksTrip")}</>}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span
          className={
            kind === "pay"
              ? "text-sm font-medium"
              : kind === "refund"
                ? "text-sm font-medium text-success"
                : "text-sm text-muted-foreground"
          }
        >
          {t(`difference.${kind}`, { amount })}
        </span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!option.fitsTrip}
          onClick={onChoose}
        >
          {t("choose")}
        </Button>
      </div>
    </li>
  );
}

/** "18:10" in the traveller's own clock, for the hold end. */
function clockTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    numberingSystem: "latn",
  }).format(new Date(iso));
}
