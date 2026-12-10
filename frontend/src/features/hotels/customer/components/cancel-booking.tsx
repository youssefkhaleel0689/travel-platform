"use client";

// Cancelling a confirmed hotel booking (HTL-21, GEN-03) and what a cancelled one shows. The
// refund is never worked out here: the dialog shows the backend's preview (days before
// check-in, percentage, amount, total), and a cancelled booking shows the backend's record,
// including when the refund could not be started (GEN-11, GEN-13).

import { useId, useState, useSyncExternalStore } from "react";
import { Loader2Icon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DataLabel } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorCodeOf, type HotelErrorCode } from "../lib/errors";
import { formatPrice, formatStayDate } from "../lib/format";
import { cancelHotelBooking, getCancellationPreview } from "../lib/queries";
import type { HotelBookingCancellation, HotelBookingCancellationPreview } from "../lib/types";

/** CancelBookingDto.reason: @MaxLength(500). */
const MAX_REASON_LENGTH = 500;
const DAY_MS = 24 * 60 * 60 * 1000;

function subscribeNothing() {
  return () => {};
}

/** Today in UTC ("YYYY-MM-DD"), the day the backend counts from. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Today, read only in the browser (null in server HTML). */
function useTodayUtc(): string | null {
  return useSyncExternalStore(subscribeNothing, todayUtc, () => null);
}

/**
 * Whole days from today to check-in, both UTC calendar days, like the backend's
 * daysUntilCheckIn (hotel-bookings.service.ts). Only decides whether to offer the button; the
 * backend checks again and refuses with VALIDATION_FAILED.
 */
function daysUntil(checkInDate: string, today: string): number {
  return Math.floor(
    (Date.parse(`${checkInDate.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      DAY_MS,
  );
}

/** Answers that mean the booking changed under us: say why and show the backend's state. */
const STALE_CODES: readonly HotelErrorCode[] = ["CONFLICT", "VALIDATION_FAILED"];

type CancelBookingProps = {
  bookingId: string;
  checkInDate: string;
  /** policySnapshot.policyVersion: the preview answer does not carry it. */
  policyVersion: number;
  /** Loads the booking again after a cancellation or a refusal. */
  onChanged: () => void;
};

export function CancelBooking({
  bookingId,
  checkInDate,
  policyVersion,
  onChanged,
}: CancelBookingProps) {
  const t = useTranslations("Hotels");
  const locale = useLocale();
  const today = useTodayUtc();
  const reasonId = useId();
  const [preview, setPreview] = useState<HotelBookingCancellationPreview | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [reason, setReason] = useState("");

  if (today === null) return null;
  if (daysUntil(checkInDate, today) < 1) {
    return <p className="text-sm text-muted-foreground md:max-w-xs">{t("cancel.tooLate")}</p>;
  }

  /** A refusal because the booking changed: the reason, then the backend's new state. */
  function showStale(code: HotelErrorCode) {
    toast.error(t(code === "CONFLICT" ? "cancel.conflict" : "cancel.notCancellable"));
    onChanged();
  }

  async function start() {
    setLoading(true);
    try {
      const next = await getCancellationPreview(bookingId);
      setPreview(next);
      setReason("");
      setOpen(true);
    } catch (error) {
      const code = errorCodeOf(error);
      if (STALE_CODES.includes(code)) showStale(code);
      else toast.error(t(`errors.${code}`));
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    setSending(true);
    try {
      const result = await cancelHotelBooking(bookingId, reason.trim() || undefined);
      const cancellation = result.cancellation;
      if (cancellation?.refundFailed) {
        toast.warning(t("cancel.doneRefundFailed"));
      } else if (cancellation && Number(cancellation.refundAmount) > 0) {
        toast.success(
          t("cancel.doneWithRefund", {
            amount: formatPrice(cancellation.refundAmount, result.currency, locale),
          }),
        );
      } else {
        toast.success(t("cancel.done"));
      }
      onChanged();
    } catch (error) {
      const code = errorCodeOf(error);
      // Already cancelled, no longer confirmed or too close to check-in: nothing left to
      // confirm, so the dialog closes and the page shows the backend's state.
      if (STALE_CODES.includes(code)) {
        showStale(code);
        return;
      }
      // Anything else: the dialog stays open to try again (DESIGN.md, ConfirmDialog).
      toast.error(t(`errors.${code}`));
      throw error;
    } finally {
      setSending(false);
    }
  }

  const amount = (value: string) => (
    <span dir="ltr" className="font-mono text-foreground tabular-nums">
      {preview ? formatPrice(value, preview.currency, locale) : null}
    </span>
  );

  return (
    <>
      <Button variant="destructive" onClick={start} disabled={loading} className="shrink-0">
        {loading ? (
          <Loader2Icon
            data-icon="inline-start"
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <XIcon data-icon="inline-start" aria-hidden="true" />
        )}
        {t("cancel.button")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("cancel.title")}
        confirmLabel={t("cancel.confirm")}
        cancelLabel={t("cancel.keep")}
        onConfirm={confirm}
        // The description is a <p>: only inline elements inside, laid out as blocks.
        description={
          preview ? (
            <span className="flex flex-col gap-4 text-start">
              <span>{t("cancel.intro")}</span>
              <span className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-border p-3">
                <span className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold tracking-[0.08em] uppercase">
                    {t("cancel.daysLabel")}
                  </span>
                  <span className="text-foreground">
                    {t("cancel.days", { count: preview.daysBeforeCheckIn })}
                  </span>
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold tracking-[0.08em] uppercase">
                    {t("cancel.percentLabel")}
                  </span>
                  <span dir="ltr" className="font-mono text-foreground tabular-nums">
                    {preview.refundPercentage}%
                  </span>
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold tracking-[0.08em] uppercase">
                    {t("cancel.refundLabel")}
                  </span>
                  {amount(preview.refundAmount)}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold tracking-[0.08em] uppercase">
                    {t("cancel.totalLabel")}
                  </span>
                  {amount(preview.totalPrice)}
                </span>
              </span>
              <span>
                {policyVersion === 0
                  ? t("cancel.policyDefault")
                  : t.rich("cancel.policyVersion", {
                      version: () => (
                        <span dir="ltr" className="font-mono text-foreground">
                          {policyVersion}
                        </span>
                      ),
                    })}
              </span>
              <span className="flex flex-col gap-2">
                <label htmlFor={reasonId} className="font-medium text-foreground">
                  {t("cancel.reasonLabel")}
                </label>
                <Textarea
                  id={reasonId}
                  value={reason}
                  maxLength={MAX_REASON_LENGTH}
                  rows={3}
                  disabled={sending}
                  aria-describedby={`${reasonId}-count`}
                  onChange={(event) => setReason(event.target.value)}
                />
                <span id={`${reasonId}-count`} className="text-xs">
                  {t("cancel.reasonCount", { count: reason.length, max: MAX_REASON_LENGTH })}
                </span>
              </span>
            </span>
          ) : (
            ""
          )
        }
      />
    </>
  );
}

type CancellationDetailsProps = {
  cancellation: HotelBookingCancellation;
  currency: string;
};

/** What happened to a cancelled booking, exactly as the backend recorded it. */
export function CancellationDetails({ cancellation, currency }: CancellationDetailsProps) {
  const t = useTranslations("Hotels.cancel");
  const locale = useLocale();
  const amount = () => (
    <span dir="ltr" className="font-mono font-medium text-foreground tabular-nums">
      {formatPrice(cancellation.refundAmount, currency, locale)}
    </span>
  );
  const percent = () => (
    <span dir="ltr" className="font-mono tabular-nums">
      {cancellation.refundPercentage}%
    </span>
  );

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <dt>
            <DataLabel>{t("cancelledOn")}</DataLabel>
          </dt>
          <dd>
            {formatStayDate(cancellation.cancelledAt, locale, {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </dd>
        </div>
        {cancellation.reason ? (
          <div className="flex flex-col gap-1">
            <dt>
              <DataLabel>{t("yourReason")}</DataLabel>
            </dt>
            <dd className="break-words whitespace-pre-line">
              <bdi>{cancellation.reason}</bdi>
            </dd>
          </div>
        ) : null}
      </dl>
      {/* Never say money is on its way when the refund could not be started. */}
      {cancellation.refundFailed ? (
        <p className="flex items-start gap-2 text-sm">
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>{t.rich("refundFailed", { amount, percent })}</span>
        </p>
      ) : Number(cancellation.refundAmount) > 0 ? (
        <p className="text-sm text-muted-foreground">{t.rich("refunded", { amount, percent })}</p>
      ) : (
        <p className="text-sm text-muted-foreground">{t("noRefundDue")}</p>
      )}
    </div>
  );
}
