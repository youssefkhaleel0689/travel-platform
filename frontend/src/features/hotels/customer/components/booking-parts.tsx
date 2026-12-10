// Small pieces shared by the booking page and the booking view (HTL-16, HTL-18), the same look
// as the flight booking's (Khaled's booking-parts.tsx), kept here so the hotel pages do not
// import from the flights feature. No "use client": they render on either side.

import { TriangleAlertIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type BookingCardProps = {
  title: React.ReactNode;
  /** Rendered at the end of the title row. */
  aside?: React.ReactNode;
  /** Ties the section to its h2 for screen readers. */
  titleId?: string;
  className?: string;
  children: React.ReactNode;
};

/** A card section with an h2. */
export function BookingCard({ title, aside, titleId, className, children }: BookingCardProps) {
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-border bg-card p-5 md:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** A failure inside a form or panel: icon and words, never colour alone (DESIGN.md). */
export function InlineAlert({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground",
        className,
      )}
    >
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </div>
  );
}
