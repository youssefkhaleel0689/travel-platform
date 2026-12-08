"use client";

// GEN-09: report a public itinerary (reason, and details for "Other").
//
// Stand-in for Fares's shared ReportAction (Frontend Delivery Plan v2.1, contract:
// targetType, targetId). Same props and the same endpoint (POST /api/reports): when his
// component merges, swap the import in public-itinerary.tsx and delete this file.

import { useState } from "react";
import { FlagIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { errorCodeOf, type ItineraryErrorCode } from "../lib/errors";
import { reportContent } from "../lib/queries";
import { signInHref } from "../lib/routes";
import { MAX_REPORT_DETAILS, REPORT_REASONS, type ReportReason } from "../lib/types";
import { FormDialog, FormDialogFooter } from "./bits";

type ReportActionProps = {
  targetType: "ITINERARY";
  targetId: string;
  /** Guests are sent to sign in first; the page comes back here afterwards. */
  signedIn: boolean;
  returnTo: string;
};

export function ReportAction({ targetType, targetId, signedIn, returnTo }: ReportActionProps) {
  const t = useTranslations("Itineraries.report");

  if (!signedIn) {
    return (
      <Button asChild variant="ghost">
        <Link href={signInHref(returnTo)}>
          <FlagIcon data-icon="inline-start" />
          {t("action")}
        </Link>
      </Button>
    );
  }

  return (
    <FormDialog
      trigger={
        <Button variant="ghost">
          <FlagIcon data-icon="inline-start" />
          {t("action")}
        </Button>
      }
      title={t("title")}
      description={t("description")}
    >
      {(close) => <ReportForm targetType={targetType} targetId={targetId} onDone={close} />}
    </FormDialog>
  );
}

function ReportForm({
  targetType,
  targetId,
  onDone,
}: {
  targetType: "ITINERARY";
  targetId: string;
  onDone: () => void;
}) {
  const t = useTranslations("Itineraries.report");
  const tErrors = useTranslations("Itineraries.errors");
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [invalid, setInvalid] = useState<string[]>([]);
  const [formError, setFormError] = useState<ItineraryErrorCode | null>(null);
  const [pending, setPending] = useState(false);
  const is = (field: string) => invalid.includes(field) || undefined;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: string[] = [];
    if (!reason) found.push("reason");
    if ((reason === "OTHER" && !details.trim()) || details.length > MAX_REPORT_DETAILS) found.push("details");
    setInvalid(found);
    setFormError(null);
    if (found.length > 0 || !reason) return;

    setPending(true);
    try {
      await reportContent({
        targetType,
        targetId,
        reason,
        ...(details.trim() ? { details: details.trim() } : {}),
      });
      toast.success(t("sent"));
      onDone();
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === "ALREADY_REPORTED") {
        toast.info(tErrors(code));
        onDone();
        return;
      }
      setFormError(code);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={is("reason")}>
          <FieldLabel htmlFor="report-reason">{t("reason")}</FieldLabel>
          <Select value={reason} onValueChange={(value) => setReason(value as ReportReason)}>
            <SelectTrigger id="report-reason" className="w-full" aria-invalid={is("reason")}>
              <SelectValue placeholder={t("reasonPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {REPORT_REASONS.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`reasons.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {is("reason") ? <FieldError>{t("reasonError")}</FieldError> : null}
        </Field>
        <Field data-invalid={is("details")}>
          <FieldLabel htmlFor="report-details">{t("details")}</FieldLabel>
          <Textarea
            id="report-details"
            value={details}
            rows={4}
            maxLength={MAX_REPORT_DETAILS}
            aria-invalid={is("details")}
            onChange={(event) => setDetails(event.target.value)}
          />
          <FieldDescription>
            {reason === "OTHER" ? t("detailsRequired") : t("detailsOptional")}{" "}
            <span dir="ltr" className="font-mono tabular-nums">
              {details.length}/{MAX_REPORT_DETAILS}
            </span>
          </FieldDescription>
          {is("details") ? <FieldError>{t("detailsError")}</FieldError> : null}
        </Field>
      </FieldGroup>
      {formError ? <FieldError>{tErrors(formError)}</FieldError> : null}
      <FormDialogFooter pending={pending} submitLabel={t("submit")} />
    </form>
  );
}
