"use client";

// ITN-28 (bonus): "Download PDF" in the planner header. GET /api/itineraries/:id/pdf with the
// display currency chosen in the totals card (the endpoint requires it); the file is saved
// under the itinerary's title, made safe (pdfFileName), since the backend names every file
// "itinerary.pdf".

import { useState } from "react";
import { FileDownIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { pdfFileName } from "../lib/booking-links";
import { getItineraryPdf } from "../lib/queries";
import { useFailureToast } from "./planner-context";

type PdfDownloadButtonProps = { itineraryId: string; title: string; currency: string };

export function PdfDownloadButton({ itineraryId, title, currency }: PdfDownloadButtonProps) {
  const t = useTranslations("Itineraries.pdf");
  const fail = useFailureToast();
  const [pending, setPending] = useState(false);

  async function download() {
    setPending(true);
    try {
      const blob = await getItineraryPdf(itineraryId, currency);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = pdfFileName(title);
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      // Revoked on the next task, once the browser has started the download.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      fail(t("failed"), error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant="outline"
      disabled={pending}
      aria-busy={pending || undefined}
      title={t("hint", { currency })}
      onClick={() => void download()}
    >
      {pending ? (
        <Loader2Icon data-icon="inline-start" className="animate-spin motion-reduce:animate-none" />
      ) : (
        <FileDownIcon data-icon="inline-start" />
      )}
      {pending ? t("preparing") : t("download")}
    </Button>
  );
}
