"use client";

// Small pieces shared by the dashboard's cards (PR 14): the card surface, its label, an
// end-aligned link with an arrow, and the error line a card shows when its own list failed.

import { ArrowRightIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";

type LinkHref = React.ComponentProps<typeof Link>["href"];

// The look of DataLabel (page-shell.tsx) on an h3: DataLabel renders a <p>.
const LABEL = "text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase";

/** The card surface of the bento grid: bg-card, a 1px border, rounded-2xl, no shadow. */
export function DashCard({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-5 rounded-2xl border border-border bg-card p-6 text-card-foreground",
        className,
      )}
      {...props}
    />
  );
}

/** The card's heading: an h3 with the look of DataLabel (12px uppercase). */
export function CardLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className={LABEL}>
      {children}
    </h3>
  );
}

/** A quiet text link with an arrow (mirrored in RTL), for "View booking" and "See all". */
export function CardLink({
  href,
  children,
  className,
  label,
}: {
  href: LinkHref;
  children: React.ReactNode;
  className?: string;
  /** A fuller name for screen readers, when the visible words are short. */
  label?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
      <ArrowRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
    </Link>
  );
}

/** A card's own error: icon and words, never colour alone (DESIGN.md). */
export function PartError({ className }: { className?: string }) {
  const t = useTranslations("Landing.dashboard");
  return (
    <p role="alert" className={cn("flex items-start gap-2 text-sm text-muted-foreground", className)}>
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
      {t("error")}
    </p>
  );
}
