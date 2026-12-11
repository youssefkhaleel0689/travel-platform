"use client";

// BLG-13 (bonus): the public itinerary attached to a post, as a small card linking to its
// public page. The post gives only `itineraryId` (null once the itinerary is private or
// hidden); the title and days come from GET /api/itineraries/public/:id. If that fails the
// card still links to the itinerary, without the details.

import { useEffect, useState } from "react";
import { ChevronRightIcon, MapIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicItinerary } from "@/features/itineraries/lib/queries";
import { itineraryRoutes } from "@/features/itineraries/lib/routes";
import type { PublicItinerary } from "@/features/itineraries/lib/types";
import { Link } from "@/i18n/navigation";

type Loaded = { id: string; itinerary: PublicItinerary | null };

export function AttachedItinerary({ itineraryId }: { itineraryId: string }) {
  const t = useTranslations("Community.post.itinerary");
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let active = true;
    getPublicItinerary(itineraryId)
      .then((itinerary) => active && setLoaded({ id: itineraryId, itinerary }))
      .catch(() => active && setLoaded({ id: itineraryId, itinerary: null }));
    return () => {
      active = false;
    };
  }, [itineraryId]);

  if (loaded?.id !== itineraryId) return <Skeleton className="h-20 w-full rounded-xl" />;
  const itinerary = loaded.itinerary;

  return (
    <section aria-label={t("label")}>
      <Link
        href={itineraryRoutes.publicView(itineraryId)}
        className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
        >
          <MapIcon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            {t("label")}
          </span>
          <span className="truncate font-medium group-hover:underline">
            {itinerary ? <bdi>{itinerary.title}</bdi> : t("open")}
          </span>
          {itinerary ? (
            <span className="text-sm text-muted-foreground">
              {t("days", { count: itinerary.days.length })}
              <span aria-hidden="true"> · </span>
              <span dir="ltr" className="font-mono">
                {itinerary.startDate}
              </span>
            </span>
          ) : null}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </Link>
    </section>
  );
}
