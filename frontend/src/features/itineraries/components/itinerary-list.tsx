"use client";

// ITN-01: My itineraries, most recently updated first, 10 per page (GEN-05). Each row shows
// the title, countries, dates, day count and visibility, opens the planner, and can be
// deleted after confirmation (GEN-03).

import { useEffect, useState } from "react";
import { ChevronRightIcon, CompassIcon, MapIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { errorCodeOf, isSignInError, type ItineraryErrorCode } from "../lib/errors";
import { endDateOf } from "../lib/format";
import { deleteItinerary, getMyItineraries } from "../lib/queries";
import { namesOf, useReferenceData } from "../lib/reference-data";
import { itineraryRoutes } from "../lib/routes";
import type { ItinerarySummary, Page } from "../lib/types";
import { DateText, VisibilityBadge } from "./bits";
import { Pager } from "./pager";
import { ErrorState, SignInPrompt } from "./state-panels";

type ListState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: ItineraryErrorCode }
  | { kind: "loaded"; data: Page<ItinerarySummary> };

export function ItineraryList({ page }: { page: number }) {
  const t = useTranslations("Itineraries.list");
  const tErrors = useTranslations("Itineraries.errors");
  const router = useRouter();
  const reference = useReferenceData();
  const names = namesOf(reference.kind === "loaded" ? reference.data : null);
  const [state, setState] = useState<ListState>({ kind: "loading" });
  const [version, setVersion] = useState(0);

  // The last item of a later page was deleted: go back one page.
  const pageEmptied =
    state.kind === "loaded" && state.data.items.length === 0 && state.data.meta.page > 1;
  useEffect(() => {
    if (pageEmptied) {
      router.replace({ pathname: itineraryRoutes.list, query: { page: String(page - 1) } });
    }
  }, [pageEmptied, page, router]);

  useEffect(() => {
    let active = true;
    getMyItineraries(page)
      .then((data) => active && setState({ kind: "loaded", data }))
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isSignInError(error) ? { kind: "signedOut" } : { kind: "error", code: errorCodeOf(error) },
        );
      });
    return () => {
      active = false;
    };
  }, [page, version]);

  if (state.kind === "loading") return <ListSkeleton />;
  if (state.kind === "signedOut") return <SignInPrompt returnTo={itineraryRoutes.list} />;
  if (state.kind === "error") {
    return (
      <ErrorState
        code={state.code}
        action={
          <Button variant="outline" shape="pill" onClick={() => setVersion((v) => v + 1)}>
            {t("retry")}
          </Button>
        }
      />
    );
  }

  const { items, meta } = state.data;

  if (pageEmptied) return <ListSkeleton />;

  if (items.length === 0) {
    return (
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapIcon />
          </EmptyMedia>
          <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center">
          <Button asChild shape="pill">
            <Link href={itineraryRoutes.create}>
              <PlusIcon data-icon="inline-start" />
              {t("create")}
            </Link>
          </Button>
          <Button asChild variant="outline" shape="pill">
            <Link href={itineraryRoutes.discover}>
              <CompassIcon data-icon="inline-start" />
              {t("discover")}
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  async function remove(item: ItinerarySummary) {
    try {
      await deleteItinerary(item.id);
      toast.success(t("deleted"));
      setVersion((v) => v + 1);
    } catch (error) {
      toast.error(t("deleteFailed"), { description: tErrors(errorCodeOf(error)) });
      throw error;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t("count", { count: meta.totalItems })}
      </p>
      <ol className="flex flex-col divide-y divide-border rounded-xl border border-border">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-4 p-4 md:p-5">
            <Link
              href={itineraryRoutes.planner(item.id)}
              className="group flex min-w-0 flex-1 flex-col gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="truncate text-lg font-semibold tracking-tight group-hover:underline">
                  <bdi>{item.title}</bdi>
                </h2>
                <VisibilityBadge visibility={item.visibility} />
              </div>
              <p className="truncate text-sm text-muted-foreground">
                {item.countries.map(names.country).join(" · ")}
              </p>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>
                  <DateText date={item.startDate} />
                  {item.dayCount > 1 ? (
                    <>
                      {" – "}
                      <DateText date={endDateOf(item.startDate, item.dayCount)} />
                    </>
                  ) : null}
                </span>
                <span>{t("days", { count: item.dayCount })}</span>
                <span>
                  {t("updated")}{" "}
                  <DateText
                    date={item.updatedAt}
                    options={{ day: "numeric", month: "short", year: "numeric" }}
                  />
                </span>
              </p>
            </Link>
            <ConfirmDialog
              title={t("deleteTitle")}
              description={t("deleteDescription", { title: item.title })}
              confirmLabel={t("delete")}
              onConfirm={() => remove(item)}
              trigger={
                <Button variant="ghost" size="icon" aria-label={t("deleteLabel", { title: item.title })}>
                  <Trash2Icon />
                </Button>
              }
            />
            <ChevronRightIcon
              aria-hidden="true"
              className="hidden size-4 shrink-0 text-muted-foreground sm:block rtl:rotate-180"
            />
          </li>
        ))}
      </ol>
      <Pager
        meta={meta}
        label={t("pagesLabel")}
        hrefFor={(target) => ({ pathname: itineraryRoutes.list, query: { page: String(target) } })}
      />
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} className="h-28 rounded-xl" />
      ))}
    </div>
  );
}
