"use client";

// ITN-20 / ITN-21 / GEN-09: a public itinerary, read-only, for guests and signed-in users:
// author, days, totals in a chosen currency, and the actions "Copy to my itineraries" (a
// private copy that keeps the author's credit) and "Report".

import { useEffect, useState } from "react";
import { CopyIcon, FlagIcon, Loader2Icon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FavouriteToggle } from "@/features/favourites/components/favourite-toggle";
import { FavouritesProvider } from "@/features/favourites/components/favourites-provider";
import { ReportAction } from "@/features/shared/report/report-action";
import { Link, useRouter } from "@/i18n/navigation";
import { errorCodeOf, isNotFoundError, isSignInError, type ItineraryErrorCode } from "../lib/errors";
import { endDateOf } from "../lib/format";
import { cloneItinerary, getCurrentUser, getPublicItinerary } from "../lib/queries";
import { namesOf, useReferenceData } from "../lib/reference-data";
import { itineraryRoutes, signInHref } from "../lib/routes";
import type { CurrentUser, PublicItinerary } from "../lib/types";
import { AuthorName } from "./author";
import { BudgetSummaryPanel, type SummaryState } from "./budget-summary";
import { CityGroupsPanel } from "./city-groups";
import { DateText } from "./bits";
import { DayTimeline } from "./day-timeline";
import { PageHeader, SectionHeading } from "./page-shell";
import { PlannerSkeleton } from "./planner";
import { ErrorState, NotFoundState } from "./state-panels";

type ViewState =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "error"; code: ItineraryErrorCode }
  | { kind: "loaded"; itinerary: PublicItinerary };

export function PublicItineraryView({ itineraryId }: { itineraryId: string }) {
  const t = useTranslations("Itineraries");
  const reference = useReferenceData();
  const [me, setMe] = useState<CurrentUser | null | undefined>(undefined);
  const [currency, setCurrency] = useState<string | null>(null);
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  // The totals in the current currency; while another currency loads they show as loading.
  const [summaryResult, setSummaryResult] = useState<{ currency: string; state: SummaryState } | null>(
    null,
  );
  const summary: SummaryState =
    summaryResult && summaryResult.currency === currency ? summaryResult.state : { kind: "loading" };

  // Who is looking: their preferred currency is the default, and the owner gets no Report.
  useEffect(() => {
    let active = true;
    getCurrentUser().then((user) => {
      if (!active) return;
      setMe(user);
      setCurrency((current) => current ?? user?.preferredCurrency ?? "USD");
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currency) return;
    let active = true;
    const requested = currency;
    getPublicItinerary(itineraryId, currency)
      .catch(async (error: unknown) => {
        // Rates unavailable and nothing cached: still show the itinerary, without totals.
        if (errorCodeOf(error) !== "EXCHANGE_RATES_UNAVAILABLE") throw error;
        return getPublicItinerary(itineraryId);
      })
      .then((itinerary) => {
        if (!active) return;
        setState({ kind: "loaded", itinerary });
        setSummaryResult({
          currency: requested,
          state: itinerary.budgetSummary
            ? { kind: "loaded", summary: itinerary.budgetSummary }
            : { kind: "error", code: "EXCHANGE_RATES_UNAVAILABLE" },
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isNotFoundError(error)) setState({ kind: "notFound" });
        else setState({ kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [itineraryId, currency]);

  if (state.kind === "notFound")
    return <NotFoundState backHref={itineraryRoutes.discover} backLabel={t("common.backToDiscover")} />;
  if (state.kind === "error") return <ErrorState code={state.code} />;
  if (reference.kind === "error") return <ErrorState code={errorCodeOf(reference.error)} />;
  if (state.kind === "loading" || reference.kind === "loading" || !currency || me === undefined)
    return <PlannerSkeleton />;

  const itinerary = state.itinerary;
  const names = namesOf(reference.data);
  const loaded = summary.kind === "loaded" ? summary.summary : undefined;
  const isOwner = me?.id === itinerary.ownerId;
  const returnTo = itineraryRoutes.publicView(itinerary.id);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow={
          <Link href={itineraryRoutes.discover} className="hover:text-foreground">
            {t("public.eyebrow")}
          </Link>
        }
        title={<bdi>{itinerary.title}</bdi>}
        description={
          <span className="flex flex-col gap-1 text-base">
            <span>
              {t.rich("public.by", { author: () => <AuthorName authorId={itinerary.ownerId} /> })}
            </span>
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              <span>{itinerary.countries.map(names.country).join(" · ")}</span>
              <span>
                <DateText date={itinerary.startDate} />
                {itinerary.days.length > 1 ? (
                  <>
                    {" – "}
                    <DateText date={endDateOf(itinerary.startDate, itinerary.days.length)} />
                  </>
                ) : null}
              </span>
              <span>{t("list.days", { count: itinerary.days.length })}</span>
            </span>
          </span>
        }
        actions={
          isOwner ? (
            <Button asChild variant="outline" shape="pill">
              <Link href={itineraryRoutes.planner(itinerary.id)}>
                <PencilIcon data-icon="inline-start" />
                {t("public.openPlanner")}
              </Link>
            </Button>
          ) : (
            <>
              {/* BON-02: save it (travellers), or sign in first (visitors). */}
              <FavouritesProvider>
                <FavouriteToggle type="ITINERARY" targetId={itinerary.id} name={itinerary.title} />
              </FavouritesProvider>
              <CloneButton itineraryId={itinerary.id} signedIn={me !== null} returnTo={returnTo} />
              {me === null ? (
                // The shared ReportAction has no guest state: guests sign in first, as before.
                <Button asChild variant="ghost">
                  <Link href={signInHref(returnTo)}>
                    <FlagIcon data-icon="inline-start" />
                    {t("report.action")}
                  </Link>
                </Button>
              ) : (
                <ReportAction targetType="ITINERARY" targetId={itinerary.id} label={t("report.action")} />
              )}
            </>
          )
        }
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-labelledby="public-days" className="flex min-w-0 flex-col gap-6">
          <SectionHeading title={<span id="public-days">{t("planner.daysTitle")}</span>} />
          {itinerary.days.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              {t("public.noDays")}
            </p>
          ) : (
            <DayTimeline
              days={itinerary.days}
              cityName={names.city}
              editable={false}
              dayTotals={
                loaded
                  ? { currency: loaded.currency, byDay: new Map(loaded.byDay.map((d) => [d.dayId, d.total])) }
                  : undefined
              }
            />
          )}
        </section>
        <aside className="flex flex-col gap-6" aria-label={t("planner.asideLabel")}>
          <BudgetSummaryPanel
            state={summary}
            currency={currency}
            currencies={reference.data.currencies.map((item) => item.id)}
            onCurrencyChange={setCurrency}
          />
          <CityGroupsPanel
            groups={itinerary.cityGroups}
            cities={reference.data.cities}
            cityName={names.city}
            summary={loaded}
            withHotels={false}
          />
        </aside>
      </div>
    </div>
  );
}

function CloneButton({
  itineraryId,
  signedIn,
  returnTo,
}: {
  itineraryId: string;
  signedIn: boolean;
  returnTo: string;
}) {
  const t = useTranslations("Itineraries.public");
  const tErrors = useTranslations("Itineraries.errors");
  const router = useRouter();
  const [pending, setPending] = useState(false);

  if (!signedIn) {
    return (
      <Button asChild shape="pill">
        <Link href={signInHref(returnTo)}>
          <CopyIcon data-icon="inline-start" />
          {t("clone")}
        </Link>
      </Button>
    );
  }

  async function clone() {
    setPending(true);
    try {
      const copy = await cloneItinerary(itineraryId);
      toast.success(t("cloned"));
      router.push(itineraryRoutes.planner(copy.id));
    } catch (error) {
      setPending(false);
      if (isSignInError(error)) {
        router.push(signInHref(returnTo));
        return;
      }
      toast.error(t("cloneFailed"), { description: tErrors(errorCodeOf(error)) });
    }
  }

  return (
    <Button shape="pill" onClick={clone} disabled={pending} aria-busy={pending || undefined}>
      {pending ? (
        <Loader2Icon data-icon="inline-start" className="animate-spin motion-reduce:animate-none" />
      ) : (
        <CopyIcon data-icon="inline-start" />
      )}
      {t("clone")}
    </Button>
  );
}
