"use client";

// The shared checkout (PAY-01, PAY-02, PAY-04) for a flight booking or a hotel reservation on
// hold. Steps: read the booking and its terms -> accept the terms for the version shown ->
// open (or reuse) a payment attempt -> card form -> wait until the backend, told by Stripe's
// signed webhook, confirms the booking. A declined card is retried while the hold lasts; when
// the hold ends, the traveller is sent back to search.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  CircleCheckIcon,
  CircleSlashIcon,
  Loader2Icon,
  TimerOffIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import {
  acceptPolicies,
  getCheckoutBooking,
  getPayment,
  getPolicies,
  retryPayment,
  startPayment,
  type BookingPolicies,
  type CheckoutBooking,
  type CheckoutType,
  type PaymentIntent,
} from "../lib/api";
import { apiCode, errorCodeOf, isSignInError, type CheckoutErrorCode } from "../lib/errors";
import { bookingPageHref, checkoutPath, searchHref, signInHref } from "../lib/routes";
import {
  forgetPayment,
  isStripeConfigured,
  rememberPayment,
  rememberedPayment,
} from "../lib/stripe";
import { BookingSummary, PolicyDetails, useHoldSeconds } from "./checkout-parts";
import { PaymentForm } from "./payment-form";

/** How often, and how long, the page asks whether the webhook has confirmed the booking. */
const POLL_MS = 2000;
const POLL_LIMIT_MS = 60_000;

type Stage =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: CheckoutErrorCode | "NOT_CONFIGURED" }
  | { kind: "closed"; booking: CheckoutBooking; reason: "paid" | "cancelled" | "expired" | "other" }
  | { kind: "policies"; booking: CheckoutBooking; policies: BookingPolicies; changed: boolean }
  | { kind: "paying"; booking: CheckoutBooking; intent: PaymentIntent & { clientSecret: string } }
  | { kind: "confirming"; booking: CheckoutBooking; paymentId: string | null; slow: boolean }
  | { kind: "confirmed"; booking: CheckoutBooking };

type Notice = { tone: "error" | "info"; text: string } | null;

function closedReason(status: string): "paid" | "cancelled" | "expired" | "other" {
  if (status === "COMPLETED" || status === "CONFIRMED") return "paid";
  if (status === "CANCELLED") return "cancelled";
  if (status === "EXPIRED") return "expired";
  return "other";
}

export function CheckoutFlow({ type, bookingId }: { type: CheckoutType; bookingId: string }) {
  const t = useTranslations("Checkout");
  const [stage, setStage] = useState<Stage>({ kind: "loading" });
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const set = useCallback((next: Stage) => {
    if (alive.current) setStage(next);
  }, []);

  const fail = useCallback(
    (error: unknown) => {
      if (isSignInError(error)) set({ kind: "signedOut" });
      else set({ kind: "error", code: errorCodeOf(error) });
    },
    [set],
  );

  /** Re-reads the booking and shows whatever state it is in now. */
  const showBookingState = useCallback(async () => {
    try {
      const booking = await getCheckoutBooking(type, bookingId);
      if (booking.status === "CONFIRMED") set({ kind: "confirmed", booking });
      else set({ kind: "closed", booking, reason: closedReason(booking.status) });
    } catch (error) {
      fail(error);
    }
  }, [type, bookingId, set, fail]);

  /** Opens a payment attempt, or picks up the one this tab already has open. */
  const openPayment = useCallback(
    async (booking: CheckoutBooking) => {
      if (!isStripeConfigured()) return set({ kind: "error", code: "NOT_CONFIGURED" });
      const remembered = rememberedPayment(bookingId);
      let intent: PaymentIntent;
      try {
        try {
          intent = remembered ? await retryPayment(remembered) : await startPayment(type, bookingId);
        } catch (error) {
          // A stored id from an older booking or account: start afresh.
          if (remembered && apiCode(error) === "NOT_FOUND") {
            forgetPayment(bookingId);
            intent = await startPayment(type, bookingId);
          } else {
            throw error;
          }
        }
      } catch (error) {
        switch (apiCode(error)) {
          case "ALREADY_PAID":
            return set({ kind: "confirming", booking, paymentId: remembered, slow: false });
          case "HOLD_EXPIRED":
            return set({ kind: "closed", booking, reason: "expired" });
          case "BOOKING_NOT_AWAITING_PAYMENT":
            return showBookingState();
          case "POLICIES_NOT_ACCEPTED": {
            const policies = await getPolicies(type, bookingId).catch(() => null);
            if (policies) return set({ kind: "policies", booking, policies, changed: false });
            break;
          }
        }
        return fail(error);
      }
      rememberPayment(bookingId, intent.id);
      if (intent.status === "SUCCEEDED" || intent.status === "PROCESSING" || !intent.clientSecret) {
        return set({ kind: "confirming", booking, paymentId: intent.id, slow: false });
      }
      set({ kind: "paying", booking, intent: { ...intent, clientSecret: intent.clientSecret } });
    },
    [type, bookingId, set, fail, showBookingState],
  );

  // The first read: the stage starts as loading, so this only sets it once the answers are in.
  const load = useCallback(async () => {
    try {
      const booking = await getCheckoutBooking(type, bookingId);
      if (booking.status === "CONFIRMED" && rememberedPayment(bookingId)) {
        forgetPayment(bookingId);
        return set({ kind: "confirmed", booking });
      }
      if (booking.status !== "PENDING_PAYMENT") {
        return set({ kind: "closed", booking, reason: closedReason(booking.status) });
      }
      const policies = await getPolicies(type, bookingId);
      if (!policies.accepted) return set({ kind: "policies", booking, policies, changed: false });
      await openPayment(booking);
    } catch (error) {
      fail(error);
    }
  }, [type, bookingId, set, fail, openPayment]);

  useEffect(() => {
    void load();
  }, [load]);

  // While the card form or the terms are open, the hold can run out under the traveller.
  const activeBooking =
    stage.kind === "policies" || stage.kind === "paying" ? stage.booking : null;
  const holdSeconds = useHoldSeconds(activeBooking?.holdExpiresAt ?? null);
  useEffect(() => {
    if (activeBooking && holdSeconds === 0) {
      set({ kind: "closed", booking: activeBooking, reason: "expired" });
    }
  }, [activeBooking, holdSeconds, set]);

  // Waiting for the webhook: the booking is confirmed only by the backend.
  const confirming = stage.kind === "confirming" ? stage : null;
  useEffect(() => {
    if (!confirming || confirming.slow) return;
    let stopped = false;
    const started = Date.now();
    async function poll() {
      if (stopped || !confirming) return;
      try {
        const booking = await getCheckoutBooking(type, bookingId);
        if (stopped) return;
        if (booking.status === "CONFIRMED" || booking.status === "COMPLETED") {
          forgetPayment(bookingId);
          return set({ kind: "confirmed", booking });
        }
        if (booking.status !== "PENDING_PAYMENT") {
          forgetPayment(bookingId);
          return set({ kind: "closed", booking, reason: closedReason(booking.status) });
        }
        if (confirming.paymentId) {
          const payment = await getPayment(confirming.paymentId);
          if (stopped) return;
          if (payment.status === "FAILED" || payment.status === "CANCELLED") {
            setNotice({ tone: "error", text: t("payment.failed") });
            return openPayment(booking);
          }
        }
      } catch (error) {
        if (isSignInError(error)) return set({ kind: "signedOut" });
        // A dropped request while waiting is retried on the next tick.
      }
      if (Date.now() - started >= POLL_LIMIT_MS) {
        return set({ ...confirming, slow: true });
      }
      window.setTimeout(poll, POLL_MS);
    }
    void poll();
    return () => {
      stopped = true;
    };
  }, [confirming, type, bookingId, set, openPayment, t]);

  async function onAccept(policies: BookingPolicies, booking: CheckoutBooking) {
    setBusy(true);
    setNotice(null);
    try {
      await acceptPolicies(type, bookingId, policies.policyVersion);
      await openPayment(booking);
    } catch (error) {
      if (apiCode(error) === "POLICY_VERSION_MISMATCH") {
        // The terms changed while they were on screen: show the new ones, ask again.
        const fresh = await getPolicies(type, bookingId).catch(() => null);
        if (fresh) return set({ kind: "policies", booking, policies: fresh, changed: true });
      }
      if (apiCode(error) === "BOOKING_NOT_AWAITING_PAYMENT") return showBookingState();
      if (isSignInError(error)) return set({ kind: "signedOut" });
      setNotice({ tone: "error", text: t(`errors.${errorCodeOf(error)}`) });
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  async function onDeclined(
    booking: CheckoutBooking,
    paymentId: string,
    message: string | null,
    kind: "card" | "input",
  ) {
    // Stripe's own message, in the page's language (Elements gets the locale).
    if (kind === "input") {
      if (message) setNotice({ tone: "error", text: message });
      return;
    }
    setNotice({ tone: "error", text: message ?? t("payment.failed") });
    // A declined attempt is closed on the backend: ask for the attempt to use now.
    setBusy(true);
    try {
      const intent = await retryPayment(paymentId);
      rememberPayment(bookingId, intent.id);
      if (intent.clientSecret && intent.status === "REQUIRES_PAYMENT_METHOD") {
        set({ kind: "paying", booking, intent: { ...intent, clientSecret: intent.clientSecret } });
      } else {
        set({ kind: "confirming", booking, paymentId: intent.id, slow: false });
      }
    } catch (error) {
      if (apiCode(error) === "ALREADY_PAID") {
        set({ kind: "confirming", booking, paymentId, slow: false });
      } else if (apiCode(error) === "HOLD_EXPIRED") {
        set({ kind: "closed", booking, reason: "expired" });
      } else {
        fail(error);
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  const backLink = (
    <Button asChild variant="outline">
      <Link href={bookingPageHref(type, bookingId)}>
        <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
        {t("backToBooking")}
      </Link>
    </Button>
  );

  switch (stage.kind) {
    case "loading":
      return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]" aria-busy="true">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      );
    case "signedOut":
      return (
        <SignInPrompt
          title={t("signInTitle")}
          description={t("signInDescription")}
          signInLabel={t("signIn")}
          href={signInHref(checkoutPath(type, bookingId))}
        />
      );
    case "error":
      return (
        <ErrorState
          title={t("errorTitle")}
          description={stage.code === "NOT_CONFIGURED" ? t("notConfigured") : t(`errors.${stage.code}`)}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              {stage.code !== "NOT_FOUND" ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setNotice(null);
                    set({ kind: "loading" });
                    void load();
                  }}
                >
                  {t("retry")}
                </Button>
              ) : null}
              {backLink}
            </div>
          }
        />
      );
    case "closed":
      return <ClosedState type={type} booking={stage.booking} reason={stage.reason} />;
    case "confirmed":
      return <ConfirmedState type={type} booking={stage.booking} />;
    case "confirming":
      return (
        <Empty className="border border-border" aria-live="polite">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {stage.slow ? <TriangleAlertIcon /> : <Loader2Icon className="animate-spin" />}
            </EmptyMedia>
            <EmptyTitle>{stage.slow ? t("confirming.slowTitle") : t("confirming.title")}</EmptyTitle>
            <EmptyDescription>
              {stage.slow ? t("confirming.slowDescription") : t("confirming.description")}
            </EmptyDescription>
          </EmptyHeader>
          {stage.slow ? (
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="outline" onClick={() => set({ ...stage, slow: false })}>
                  {t("confirming.checkAgain")}
                </Button>
                {backLink}
              </div>
            </EmptyContent>
          ) : null}
        </Empty>
      );
  }

  // The two steps that show the booking beside them.
  const booking = stage.booking;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-6">
        <ol className="flex gap-2 text-sm" aria-label={t("steps.label")}>
          {(["policies", "paying"] as const).map((step, index) => (
            <li
              key={step}
              aria-current={stage.kind === step ? "step" : undefined}
              className={
                stage.kind === step
                  ? "rounded-full bg-foreground px-3 py-1 font-medium text-background"
                  : "rounded-full border border-border px-3 py-1 text-muted-foreground"
              }
            >
              {t("steps.item", { number: index + 1, name: t(`steps.${step}`) })}
            </li>
          ))}
        </ol>

        {notice ? (
          <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
            <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span dir="auto">{notice.text}</span>
          </p>
        ) : null}

        {stage.kind === "policies" ? (
          <PoliciesStep
            booking={booking}
            policies={stage.policies}
            changed={stage.changed}
            busy={busy}
            onAccept={() => void onAccept(stage.policies, booking)}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{t("payment.title")}</CardTitle>
              <CardDescription>{t("payment.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <PaymentForm
                // A new attempt has a new client secret: Elements must be mounted afresh.
                key={stage.intent.clientSecret}
                clientSecret={stage.intent.clientSecret}
                amount={stage.intent.amount}
                currency={stage.intent.currency}
                disabled={busy}
                onSubmitted={() => {
                  setNotice(null);
                  set({ kind: "confirming", booking, paymentId: stage.intent.id, slow: false });
                }}
                onDeclined={(message, kind) =>
                  void onDeclined(booking, stage.intent.id, message, kind)
                }
              />
            </CardContent>
          </Card>
        )}
        <div>{backLink}</div>
      </div>
      <BookingSummary booking={booking} holdSeconds={holdSeconds} />
    </div>
  );
}

function PoliciesStep({
  booking,
  policies,
  changed,
  busy,
  onAccept,
}: {
  booking: CheckoutBooking;
  policies: BookingPolicies;
  changed: boolean;
  busy: boolean;
  onAccept: () => void;
}) {
  const t = useTranslations("Checkout.policies");
  const [agreed, setAgreed] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {booking.type === "FLIGHT" ? t("descriptionFlight") : t("descriptionHotel")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {changed ? (
          <p role="status" className="flex items-start gap-2 text-sm">
            <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            {t("changed")}
          </p>
        ) : null}
        <PolicyDetails booking={booking} policies={policies} />
        <div className="flex items-start gap-3">
          <Checkbox
            id="accept-policies"
            checked={agreed}
            onCheckedChange={(value) => setAgreed(value === true)}
            disabled={busy}
          />
          <Label htmlFor="accept-policies" className="leading-snug font-normal">
            {t("agree")}
          </Label>
        </div>
        <div>
          <Button onClick={onAccept} disabled={!agreed || busy}>
            {busy ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
            {t("accept")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ClosedState({
  type,
  booking,
  reason,
}: {
  type: CheckoutType;
  booking: CheckoutBooking;
  reason: "paid" | "cancelled" | "expired" | "other";
}) {
  const t = useTranslations("Checkout");
  const Icon =
    reason === "paid" ? CircleCheckIcon : reason === "expired" ? TimerOffIcon : CircleSlashIcon;
  return (
    <Empty className="border border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{t(`closed.${reason}.title`)}</EmptyTitle>
        <EmptyDescription>{t(`closed.${reason}.description`)}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex flex-wrap justify-center gap-3">
          {reason === "expired" ? (
            <Button asChild>
              <Link href={searchHref(type)}>{t(`closed.expired.search.${type}`)}</Link>
            </Button>
          ) : null}
          <Button asChild variant={reason === "expired" ? "outline" : "default"}>
            <Link href={bookingPageHref(type, booking.id)}>{t("backToBooking")}</Link>
          </Button>
        </div>
      </EmptyContent>
    </Empty>
  );
}

function ConfirmedState({ type, booking }: { type: CheckoutType; booking: CheckoutBooking }) {
  const t = useTranslations("Checkout.confirmed");
  return (
    <Empty className="border border-border" aria-live="polite">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleCheckIcon className="text-success" />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>
          {booking.reference
            ? t.rich("withReference", {
                reference: booking.reference,
                mono: (chunks) => (
                  <span dir="ltr" className="font-mono font-semibold text-foreground">
                    {chunks}
                  </span>
                ),
              })
            : t("description")}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href={bookingPageHref(type, booking.id)}>{t("viewBooking")}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
