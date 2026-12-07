"use client";

// What the traveller can do with a stored booking: watch the 10-minute hold run out (FLT-22),
// download the e-ticket of a paid booking (FLT-23) and cancel a confirmed one after seeing
// the refund (FLT-26). Every state change comes from the backend; nothing here moves a
// booking to another state by itself (GEN-11).

import { useState, useSyncExternalStore } from "react";
import { DownloadIcon, Loader2Icon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { errorCodeOf } from "../lib/errors";
import { formatPrice } from "../lib/format";
import { cancelBooking, getCancellationQuote, getETicket } from "../lib/queries";
import type { CancellationQuote, CancelledFlightBooking } from "../lib/types";

/** The hold lasts 10 minutes (FLT-22): the full length of the progress bar. */
const HOLD_SECONDS = 10 * 60;

function subscribeEverySecond(onTick: () => void) {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}

/**
 * The current time in whole seconds, updated every second, read only in the browser (null on
 * the server, so prerendered HTML never depends on the clock).
 */
export function useNowInSeconds(): number | null {
  return useSyncExternalStore(
    subscribeEverySecond,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
}

/** "09:41 left", with a thin bar that empties as the hold runs out. */
export function HoldCountdown({ secondsLeft }: { secondsLeft: number | null }) {
  const t = useTranslations("Flights.bookingPage");
  const minutes =
    secondsLeft === null ? "--" : String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = secondsLeft === null ? "--" : String(secondsLeft % 60).padStart(2, "0");
  const width = secondsLeft === null ? 100 : Math.min(100, (secondsLeft / HOLD_SECONDS) * 100);

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-baseline gap-3">
        <span
          className="font-mono text-4xl font-semibold text-warning tabular-nums"
          aria-hidden="true"
        >
          <span dir="ltr">
            {minutes}:{seconds}
          </span>
        </span>
        <span className="text-sm text-muted-foreground">{t("holdLeft")}</span>
      </p>
      {/* Screen readers get the time once a minute, not every second. */}
      <span className="sr-only" aria-live="polite">
        {secondsLeft === null
          ? null
          : t("holdLeftMinutes", { minutes: Math.ceil(secondsLeft / 60) })}
      </span>
      <div aria-hidden="true" className="h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-warning transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

type TicketButtonProps = {
  bookingId: string;
  bookingReference: string | null;
};

/** Downloads the backend's e-ticket PDF with the session cookie (FLT-23). */
export function TicketButton({ bookingId, bookingReference }: TicketButtonProps) {
  const t = useTranslations("Flights.bookingPage");
  const tErrors = useTranslations("Flights.errors");
  const [downloading, setDownloading] = useState(false);

  async function download() {
    setDownloading(true);
    try {
      const pdf = await getETicket(bookingId);
      // A temporary link to the downloaded file, clicked once and then released.
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `e-ticket-${bookingReference ?? bookingId}.pdf`;
      link.click();
      // Released a moment later: some browsers read the file after click() returns.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Button size="lg" shape="pill" onClick={download} disabled={downloading}>
      {downloading ? (
        <Loader2Icon
          data-icon="inline-start"
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
      ) : (
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
      )}
      {t("downloadTicket")}
    </Button>
  );
}

type CancelBookingProps = {
  bookingId: string;
  onCancelled: (result: CancelledFlightBooking) => void;
};

/**
 * FLT-26: asks the backend what cancelling now would refund, shows it in the confirmation
 * dialog (GEN-03), and cancels only after the traveller confirms.
 */
export function CancelBooking({ bookingId, onCancelled }: CancelBookingProps) {
  const t = useTranslations("Flights.cancel");
  const tErrors = useTranslations("Flights.errors");
  const locale = useLocale();
  const [quote, setQuote] = useState<CancellationQuote | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    try {
      const next = await getCancellationQuote(bookingId);
      if (!next.canCancel) {
        toast.error(
          tErrors(
            next.blockedReason === "DEPARTURE_PASSED"
              ? "DEPARTURE_PASSED"
              : "BOOKING_NOT_CANCELLABLE",
          ),
        );
        return;
      }
      setQuote(next);
      setOpen(true);
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    try {
      const result = await cancelBooking(bookingId);
      toast.success(
        Number(result.refundAmount) > 0
          ? t("doneWithRefund", {
              amount: formatPrice(result.refundAmount, result.currency, locale),
            })
          : t("done"),
      );
      onCancelled(result);
    } catch (error) {
      // ConfirmDialog stays open so the traveller can retry; it expects us to show the error.
      toast.error(tErrors(errorCodeOf(error)));
      throw error;
    }
  }

  const refund = quote ? formatPrice(quote.refundAmount, quote.currency, locale) : "";

  return (
    <>
      <Button variant="destructive" onClick={start} disabled={loading}>
        {loading ? (
          <Loader2Icon
            data-icon="inline-start"
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <XIcon data-icon="inline-start" aria-hidden="true" />
        )}
        {t("button")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("title")}
        description={
          quote
            ? Number(quote.refundAmount) > 0
              ? t("refundDescription", {
                  amount: refund,
                  percent: quote.refundPercentage,
                  days: quote.daysRemaining,
                })
              : t("noRefundDescription", { days: quote.daysRemaining })
            : ""
        }
        confirmLabel={t("confirm")}
        cancelLabel={t("keep")}
        onConfirm={confirm}
      />
    </>
  );
}
