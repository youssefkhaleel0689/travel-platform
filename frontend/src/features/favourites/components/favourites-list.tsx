"use client";

// BON-02: /favourites, the traveller's saved hotels and saved itineraries in two sections.
// Each item shows the label the backend stored when it was saved and links to its page.
// GET /api/favourites answers the whole list (no pages), so there is no pager.

import { useEffect, useState } from "react";
import { BedDoubleIcon, ChevronRightIcon, HeartOffIcon, Loader2Icon, MapIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { SectionHeading } from "@/components/common/page-shell";
import { ErrorState } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/features/auth/components/session-provider";
import { hotelRoutes } from "@/features/hotels/customer/lib/routes";
import { itineraryRoutes } from "@/features/itineraries/lib/routes";
import { Link } from "@/i18n/navigation";
import { splitFavourites } from "../lib/favourite-state";
import {
  favouriteErrorCode,
  listFavourites,
  removeFavourite,
  type FavouriteErrorCode,
} from "../lib/queries";
import type { Favourite } from "../lib/types";

type ListState =
  | { kind: "loading" }
  | { kind: "error"; code: FavouriteErrorCode }
  | { kind: "loaded"; items: Favourite[] };

export function FavouritesList() {
  const t = useTranslations("Favourites");
  const { state, role } = useSession();
  // RoleGate shows this page to travellers only; the list loads once the session says so.
  const userId = state.status === "user" && role === "USER" ? state.user.id : null;
  const [list, setList] = useState<{ userId: string; state: ListState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [removing, setRemoving] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    if (!userId) return;
    let active = true;
    listFavourites()
      .then((items) => active && setList({ userId, state: { kind: "loaded", items } }))
      .catch(
        (error: unknown) =>
          active &&
          setList({ userId, state: { kind: "error", code: favouriteErrorCode(error) } }),
      );
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  const current: ListState =
    list && list.userId === userId ? list.state : { kind: "loading" };

  async function remove(item: Favourite) {
    setRemoving((keys) => new Set(keys).add(item.id));
    try {
      await removeFavourite(item.type, item.targetId);
      setList((previous) =>
        previous && previous.state.kind === "loaded"
          ? {
              userId: previous.userId,
              state: {
                kind: "loaded",
                items: previous.state.items.filter((entry) => entry.id !== item.id),
              },
            }
          : previous,
      );
      toast.success(t("toast.removed"));
    } catch (error) {
      toast.error(t(`errors.${favouriteErrorCode(error)}`));
    } finally {
      setRemoving((keys) => {
        const next = new Set(keys);
        next.delete(item.id);
        return next;
      });
    }
  }

  if (current.kind === "loading") return <FavouritesSkeleton />;
  if (current.kind === "error") {
    return (
      <ErrorState
        title={t("page.errorTitle")}
        description={t(`errors.${current.code}`)}
        action={
          <Button
            variant="outline"
            onClick={() => {
              setList(null);
              setAttempt((value) => value + 1);
            }}
          >
            {t("page.tryAgain")}
          </Button>
        }
      />
    );
  }

  const { hotels, itineraries } = splitFavourites(current.items);

  return (
    <div className="flex flex-col gap-12">
      <FavouriteSection
        id="favourite-hotels"
        title={t("page.hotelsTitle")}
        count={hotels.length}
        items={hotels}
        hrefFor={(item) => hotelRoutes.details(item.targetId)}
        icon={<BedDoubleIcon />}
        emptyTitle={t("page.hotelsEmptyTitle")}
        emptyDescription={t("page.hotelsEmptyDescription")}
        browse={{ href: hotelRoutes.search, label: t("page.browseHotels") }}
        removing={removing}
        onRemove={(item) => void remove(item)}
      />
      <FavouriteSection
        id="favourite-itineraries"
        title={t("page.itinerariesTitle")}
        count={itineraries.length}
        items={itineraries}
        hrefFor={(item) => itineraryRoutes.publicView(item.targetId)}
        icon={<MapIcon />}
        emptyTitle={t("page.itinerariesEmptyTitle")}
        emptyDescription={t("page.itinerariesEmptyDescription")}
        browse={{ href: itineraryRoutes.discover, label: t("page.browseItineraries") }}
        removing={removing}
        onRemove={(item) => void remove(item)}
      />
    </div>
  );
}

type FavouriteSectionProps = {
  id: string;
  title: string;
  count: number;
  items: Favourite[];
  hrefFor: (item: Favourite) => string;
  icon: React.ReactNode;
  emptyTitle: string;
  emptyDescription: string;
  browse: { href: string; label: string };
  removing: ReadonlySet<string>;
  onRemove: (item: Favourite) => void;
};

function FavouriteSection({
  id,
  title,
  count,
  items,
  hrefFor,
  icon,
  emptyTitle,
  emptyDescription,
  browse,
  removing,
  onRemove,
}: FavouriteSectionProps) {
  const t = useTranslations("Favourites.page");
  const locale = useLocale();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <SectionHeading
        title={<span id={id}>{title}</span>}
        aside={<p className="text-sm text-muted-foreground tabular-nums">{t("count", { count })}</p>}
      />
      {items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">{icon}</EmptyMedia>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
          <Button asChild variant="outline" shape="pill">
            <Link href={browse.href}>{browse.label}</Link>
          </Button>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const busy = removing.has(item.id);
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 ps-4"
              >
                <Link
                  href={hrefFor(item)}
                  className="group flex min-w-0 flex-1 items-center justify-between gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-medium group-hover:underline">
                      <bdi>{item.label}</bdi>
                    </span>
                    {item.createdAt ? (
                      <span className="text-xs text-muted-foreground">
                        {t("savedOn", { date: formatSavedDate(item.createdAt, locale) })}
                      </span>
                    ) : null}
                  </span>
                  <ChevronRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                  />
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  aria-label={t("removeLabel", { name: item.label })}
                  onClick={() => onRemove(item)}
                >
                  {busy ? (
                    <Loader2Icon className="animate-spin motion-reduce:animate-none" />
                  ) : (
                    <HeartOffIcon />
                  )}
                  {t("remove")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** "20 Nov 2026" in the page's language, Latin digits as on the hotel pages. */
function formatSavedDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    numberingSystem: "latn",
  }).format(new Date(iso));
}

export function FavouritesSkeleton() {
  return (
    <div className="flex flex-col gap-12" aria-hidden="true">
      {[0, 1].map((section) => (
        <div key={section} className="flex flex-col gap-4">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
