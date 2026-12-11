"use client";

// A refund (PAY-03): the amount, the tier that was applied and whether Stripe has paid it back
// yet. Refunds are created by the backend when a booking is cancelled, never from here. The
// traveller sees their own; an admin sees any and may retry a FAILED one.

import { useCallback, useEffect, useState } from "react";
import { CircleCheckIcon, ClockIcon, RotateCwIcon, TriangleAlertIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { refundReason } from "@/features/notifications/lib/backend-text";
import { getRefund, retryRefund, type Refund } from "../lib/api";
import { errorCodeOf, isSignInError, type CheckoutErrorCode } from "../lib/errors";
import { bookingPageHref, refundHref, signInHref } from "../lib/routes";

const LABEL = "text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase";

type State =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: CheckoutErrorCode }
  | { kind: "loaded"; refund: Refund; isAdmin: boolean };

export function RefundView({ refundId }: { refundId: string }) {
  const t = useTranslations("Refund");
  const tErrors = useTranslations("Checkout.errors");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(() => {
    let active = true;
    Promise.all([
      getRefund(refundId),
      apiFetch<{ role: string }>("/api/auth/me").catch(() => null),
    ])
      .then(([refund, me]) => {
        if (active) setState({ kind: "loaded", refund, isAdmin: me?.role === "ADMIN" });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) setState({ kind: "signedOut" });
        else setState({ kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [refundId]);

  useEffect(() => load(), [load]);

  if (state.kind === "loading") return <Skeleton className="h-80 max-w-2xl rounded-xl" />;
  if (state.kind === "signedOut") {
    return (
      <SignInPrompt
        title={t("signInTitle")}
        description={t("signInDescription")}
        signInLabel={t("signIn")}
        href={signInHref(refundHref(refundId))}
      />
    );
  }
  if (state.kind === "error") {
    return (
      <ErrorState
        title={t("errorTitle")}
        description={state.code === "NOT_FOUND" ? t("notFound") : tErrors(state.code)}
        action={
          state.code !== "NOT_FOUND" ? (
            <Button variant="outline" onClick={() => load()}>
              {t("retryLoad")}
            </Button>
          ) : undefined
        }
      />
    );
  }

  const { refund, isAdmin } = state;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  });
  const StatusIcon =
    refund.status === "REFUNDED"
      ? CircleCheckIcon
      : refund.status === "FAILED"
        ? TriangleAlertIcon
        : ClockIcon;

  async function retry() {
    try {
      const updated = await retryRefund(refund.id);
      setState({ kind: "loaded", refund: updated, isAdmin });
      toast.success(t("retried"));
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
      throw error;
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          <span dir="ltr" className="font-mono text-2xl">
            {formatPrice(refund.amount, refund.currency, locale)}
          </span>
          <Badge variant="outline" className="gap-1.5">
            <StatusIcon aria-hidden="true" />
            {t(`statuses.${refund.status}`)}
          </Badge>
        </CardTitle>
        <CardDescription>{t(`statusHelp.${refund.status}`)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          {refund.kind ? (
            <div>
              <dt className={LABEL}>{t("kind")}</dt>
              <dd>{t(`kinds.${refund.kind}`)}</dd>
            </div>
          ) : null}
          {refund.cancelledBy ? (
            <div>
              <dt className={LABEL}>{t("cancelledBy")}</dt>
              <dd>{t(`cancelledByValues.${refund.cancelledBy}`)}</dd>
            </div>
          ) : null}
          {refund.refundPercentage !== null && refund.refundPercentage !== undefined ? (
            <div>
              <dt className={LABEL}>{t("tier")}</dt>
              <dd dir="ltr" className="text-start font-mono">
                {t("percent", { value: refund.refundPercentage })}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className={LABEL}>{t("requestedAt")}</dt>
            <dd>
              <time dateTime={refund.requestedAt}>{date.format(new Date(refund.requestedAt))}</time>
            </dd>
          </div>
          {refund.completedAt ? (
            <div>
              <dt className={LABEL}>{t("completedAt")}</dt>
              <dd>
                <time dateTime={refund.completedAt}>{date.format(new Date(refund.completedAt))}</time>
              </dd>
            </div>
          ) : null}
          {refund.reason ? (
            <div className="sm:col-span-2">
              <dt className={LABEL}>{t("reason")}</dt>
              <dd dir="auto">
                <RefundReason reason={refund.reason} />
              </dd>
            </div>
          ) : null}
        </dl>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href={bookingPageHref(refund.bookingType, refund.bookingId)}>{t("viewBooking")}</Link>
          </Button>
          {isAdmin && refund.status === "FAILED" ? (
            <ConfirmDialog
              title={t("retryTitle")}
              description={t("retryDescription")}
              confirmLabel={t("retry")}
              onConfirm={retry}
              trigger={
                <Button variant="secondary">
                  <RotateCwIcon data-icon="inline-start" />
                  {t("retry")}
                </Button>
              }
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * The refund's reason: a default the backend wrote itself ("User cancellation" and the like)
 * as a translated label; a reason someone typed is user content and shown as written.
 */
function RefundReason({ reason }: { reason: string }) {
  const t = useTranslations("Refund.reasons");
  const known = refundReason(reason);
  if (!known) return <>{reason}</>;
  return (
    <>
      {t.rich(known.key, {
        flight: known.values.flight ?? "",
        m: (chunks) => (
          <span dir="ltr" className="font-mono">
            {chunks}
          </span>
        ),
      })}
    </>
  );
}
