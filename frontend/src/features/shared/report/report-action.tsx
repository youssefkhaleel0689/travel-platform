"use client";

import { useState } from "react";
import { FlagIcon, LoaderCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { communityErrorCode } from "@/features/community/lib/errors";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

export type ReportTargetType = "POST" | "COMMENT" | "REVIEW" | "ITINERARY";
type ReportActionProps = { targetType: ReportTargetType; targetId: string; label?: string };
type ReportReason = "SPAM" | "HARASSMENT" | "HATE_SPEECH" | "INAPPROPRIATE" | "MISINFORMATION" | "OTHER";

const reasons: ReportReason[] = ["SPAM", "HARASSMENT", "HATE_SPEECH", "INAPPROPRIATE", "MISINFORMATION", "OTHER"];

export function ReportAction({ targetType, targetId, label }: ReportActionProps) {
  const t = useTranslations("Community.report");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reason === "OTHER" && !details.trim()) return;
    setPending(true);
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({ targetType, targetId, reason, ...(reason === "OTHER" ? { details: details.trim() } : {}) }),
      });
      toast.success(t("submitted"));
      setOpen(false);
      setDetails("");
    } catch (error) {
      toast.error(t(`errors.${communityErrorCode(error)}`));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm"><FlagIcon />{label ?? t("open")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
          <Field>
            <FieldLabel htmlFor="report-reason">{t("reason")}</FieldLabel>
            <select id="report-reason" className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground" value={reason} onChange={(event) => setReason(event.target.value as ReportReason)} disabled={pending}>
              {reasons.map((item) => <option key={item} value={item}>{t(`reasons.${item}`)}</option>)}
            </select>
            <FieldError />
          </Field>
          {reason === "OTHER" ? (
            <Field>
              <FieldLabel htmlFor="report-details">{t("details")}</FieldLabel>
              <Textarea id="report-details" maxLength={500} required value={details} onChange={(event) => setDetails(event.target.value)} disabled={pending} />
              <FieldError>{!details.trim() ? t("detailsRequired") : undefined}</FieldError>
            </Field>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>{t("cancel")}</Button>
            <Button type="submit" disabled={pending || (reason === "OTHER" && !details.trim())}>
              {pending ? <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" /> : null}{t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
