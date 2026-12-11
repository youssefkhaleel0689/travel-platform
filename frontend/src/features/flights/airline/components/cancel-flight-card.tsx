"use client";

// FLT-06: cancel a SCHEDULED flight, after an explicit confirmation (GEN-03). The backend
// cancels every CONFIRMED booking with a 100% refund, releases the unpaid holds, notifies
// the passengers and hides the flight from search; this card shows what it reports back.

import { useState } from "react";
import { BanIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { errorCodeOf } from "../lib/errors";
import { cancelFlight } from "../lib/queries";
import type { CancelledFlightResult, Flight } from "../lib/types";

const REASON_MAX = 500;

type CancelFlightCardProps = {
  flight: Flight;
  onCancelled: (result: CancelledFlightResult) => void;
};

export function CancelFlightCard({ flight, onCancelled }: CancelFlightCardProps) {
  const t = useTranslations("Airline.cancelFlight");
  const tErrors = useTranslations("Airline.errors");
  const [reason, setReason] = useState("");
  const booked = flight.cabinInventory.reduce((sum, cabin) => sum + cabin.bookedSeats, 0);
  const held = flight.cabinInventory.reduce((sum, cabin) => sum + cabin.heldSeats, 0);

  async function onConfirm() {
    try {
      const result = await cancelFlight(flight.id, reason.trim() || undefined);
      toast.success(
        t("done", {
          bookings: result.cancelledBookings,
          holds: result.releasedHolds,
        }),
      );
      if (result.refundsFailed > 0) toast.warning(t("refundsFailed", { count: result.refundsFailed }));
      onCancelled(result);
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
      throw error;
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm">
          {t("impact", { booked, held })}
        </p>
        <Field>
          <FieldLabel htmlFor="cancel-reason">{t("reason")}</FieldLabel>
          <Textarea
            id="cancel-reason"
            value={reason}
            maxLength={REASON_MAX}
            onChange={(event) => setReason(event.target.value)}
          />
          <FieldDescription>{t("reasonHint", { max: REASON_MAX })}</FieldDescription>
        </Field>
        <div>
          <ConfirmDialog
            title={t("confirmTitle", { flight: flight.flightNumber })}
            description={t("confirmDescription", { booked, held })}
            confirmLabel={t("confirm")}
            onConfirm={onConfirm}
            trigger={
              <Button variant="destructive">
                <BanIcon data-icon="inline-start" />
                {t("button")}
              </Button>
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
