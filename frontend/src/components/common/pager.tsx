// GEN-05: previous / next links and "Page 2 of 5" under a list. The backend pages every list
// at 10 items; the page number lives in the URL, so a page can be shared and reloaded.
// The texts come from the caller's own messages (Flights.common, Hotels.common, ...).

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Link } from "@/i18n/navigation";
import type { PageMeta } from "@/lib/api";

type Href = React.ComponentProps<typeof Link>["href"];

type PagerProps = {
  meta: PageMeta;
  /** Where page N of this list is. */
  hrefFor: (page: number) => Href;
  /** Names the list for screen readers, e.g. "Outbound flights pages". */
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** "Page 2 of 5", already translated. */
  pageLabel: string;
};

export function Pager({ meta, hrefFor, label, previousLabel, nextLabel, pageLabel }: PagerProps) {
  if (meta.totalPages <= 1) return null;

  const previous = (
    <>
      <ChevronLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
      <span className="hidden sm:block">{previousLabel}</span>
    </>
  );
  const next = (
    <>
      <span className="hidden sm:block">{nextLabel}</span>
      <ChevronRightIcon data-icon="inline-end" className="rtl:rotate-180" />
    </>
  );

  return (
    <Pagination aria-label={label}>
      <PaginationContent className="gap-2">
        <PaginationItem>
          {meta.hasPreviousPage ? (
            <Button asChild variant="ghost" aria-label={previousLabel}>
              <Link href={hrefFor(meta.page - 1)} scroll={false}>
                {previous}
              </Link>
            </Button>
          ) : (
            <Button variant="ghost" disabled aria-label={previousLabel}>
              {previous}
            </Button>
          )}
        </PaginationItem>
        <PaginationItem>
          <span className="px-2 text-sm text-muted-foreground tabular-nums">{pageLabel}</span>
        </PaginationItem>
        <PaginationItem>
          {meta.hasNextPage ? (
            <Button asChild variant="ghost" aria-label={nextLabel}>
              <Link href={hrefFor(meta.page + 1)} scroll={false}>
                {next}
              </Link>
            </Button>
          ) : (
            <Button variant="ghost" disabled aria-label={nextLabel}>
              {next}
            </Button>
          )}
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
