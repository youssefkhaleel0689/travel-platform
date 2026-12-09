"use client";

// The stay line above the rooms with a "Change dates" button that opens the stay form inline,
// prefilled, so a traveller can try other dates without going back to the search. Submitting
// changes the URL; the rooms then load again and this toggle starts closed.

import { useId, useState } from "react";
import { CalendarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { DetailsStay } from "./details-query";
import { StayForm } from "./stay-form";

type StayToggleProps = {
  /** "Sun, Dec 20 – Wed, Dec 23 · 3 nights · 2 guests", rendered by the server. */
  stayLine: React.ReactNode;
  hotelId: string;
  stay: DetailsStay;
  reviewsPage: number;
};

export function StayToggle({ stayLine, hotelId, stay, reviewsPage }: StayToggleProps) {
  const t = useTranslations("Hotels.details");
  const [open, setOpen] = useState(false);
  const formId = useId();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground">{stayLine}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={open}
          aria-controls={open ? formId : undefined}
          onClick={() => setOpen((current) => !current)}
        >
          <CalendarIcon data-icon="inline-start" aria-hidden="true" />
          {open ? t("closeStayForm") : t("changeDates")}
        </Button>
      </div>
      {open ? (
        <div id={formId} className="rounded-xl border border-border bg-card p-4 md:p-5">
          <StayForm
            hotelId={hotelId}
            stay={stay}
            initialErrors={{}}
            reviewsPage={reviewsPage}
            autoFocus
          />
        </div>
      ) : null}
    </div>
  );
}
