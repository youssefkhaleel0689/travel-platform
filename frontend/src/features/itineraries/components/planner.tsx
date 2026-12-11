"use client";

// The itinerary planner (ITN-03 … ITN-18, ITN-20, ITN-25, ITN-26): the owner's view of one
// itinerary. Days on a timeline with activities, images and costs; intercity transport;
// totals in a chosen currency; city groups with hotel search; flight search for the trip;
// the public / private switch; edit and delete. Bonus: linked bookings on each day (ITN-27,
// booking-links.tsx) and the PDF export in the chosen display currency (ITN-28).

import { useCallback, useEffect, useState } from "react";
import {
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  CalendarPlusIcon,
} from "lucide-react";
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
import {
  errorCodeOf,
  isNotFoundError,
  isSignInError,
  type ItineraryErrorCode,
} from "../lib/errors";
import { endDateOf } from "../lib/format";
import {
  deleteItinerary,
  getBudgetSummary,
  getCurrentUser,
  getItinerary,
  setVisibility,
} from "../lib/queries";
import { namesOf, useReferenceData } from "../lib/reference-data";
import { itineraryRoutes } from "../lib/routes";
import { MAX_DAYS, type CurrentUser, type Itinerary, type ReferenceData } from "../lib/types";
import { AuthorName } from "./author";
import { DateText, VisibilityBadge } from "./bits";
import { BudgetSummaryPanel, type SummaryState } from "./budget-summary";
import { CityGroupsPanel } from "./city-groups";
import { DayFormDialog } from "./day-forms";
import { DayTimeline } from "./day-timeline";
import { FindFlightsPanel } from "./find-flights";
import { PageHeader, SectionHeading } from "./page-shell";
import { PdfDownloadButton } from "./pdf-download";
import { PlannerProvider, useFailureToast } from "./planner-context";
import { ErrorState, NotFoundState, SignInPrompt } from "./state-panels";
import { TransportSection } from "./transport";

type LoadState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "notFound" }
  | { kind: "error"; code: ItineraryErrorCode }
  | { kind: "loaded"; itinerary: Itinerary; me: CurrentUser | null };

export function ItineraryPlanner({ itineraryId }: { itineraryId: string }) {
  const t = useTranslations("Itineraries");
  const reference = useReferenceData();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getItinerary(itineraryId), getCurrentUser()])
      .then(([itinerary, me]) => active && setState({ kind: "loaded", itinerary, me }))
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) setState({ kind: "signedOut" });
        else if (isNotFoundError(error)) setState({ kind: "notFound" });
        else setState({ kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [itineraryId, attempt]);

  if (state.kind === "signedOut") return <SignInPrompt returnTo={itineraryRoutes.planner(itineraryId)} />;
  if (state.kind === "notFound")
    return <NotFoundState backHref={itineraryRoutes.list} backLabel={t("common.backToList")} />;
  const retry = (
    <Button variant="outline" shape="pill" onClick={() => window.location.reload()}>
      {t("common.tryAgain")}
    </Button>
  );
  if (state.kind === "error") return <ErrorState code={state.code} action={retry} />;
  if (reference.kind === "error") return <ErrorState code={errorCodeOf(reference.error)} action={retry} />;
  if (state.kind === "loading" || reference.kind === "loading") return <PlannerSkeleton />;

  return (
    <LoadedPlanner
      initial={state.itinerary}
      me={state.me}
      reference={reference.data}
      onGone={() => setAttempt((value) => value + 1)}
    />
  );
}

function LoadedPlanner({
  initial,
  me,
  reference,
  onGone,
}: {
  initial: Itinerary;
  me: CurrentUser | null;
  reference: ReferenceData;
  onGone: () => void;
}) {
  const t = useTranslations("Itineraries.planner");
  const tErrors = useTranslations("Itineraries.errors");
  const router = useRouter();
  const fail = useFailureToast();
  const [itinerary, setItinerary] = useState(initial);
  // Bumped after every change, so the totals are fetched again.
  const [revision, setRevision] = useState(0);
  const names = namesOf(reference);
  const currencies = reference.currencies.map((item) => item.id);

  const firstCountryCurrency = reference.countries.find((c) => c.id === itinerary.countries[0])?.currency;
  const defaultCurrency = me?.preferredCurrency ?? firstCountryCurrency ?? "USD";
  const [currency, setCurrency] = useState(me?.preferredCurrency ?? "USD");
  // The totals for the current currency and revision; anything older shows as loading.
  const summaryKey = `${currency}:${revision}`;
  const [summaryResult, setSummaryResult] = useState<{ key: string; state: SummaryState } | null>(null);
  const summary: SummaryState =
    summaryResult?.key === summaryKey ? summaryResult.state : { kind: "loading" };

  const apply = useCallback((next: Itinerary) => {
    setItinerary(next);
    setRevision((value) => value + 1);
  }, []);

  const reload = useCallback(async () => {
    try {
      apply(await getItinerary(itinerary.id));
    } catch (error) {
      if (isNotFoundError(error)) onGone();
      else toast.error(tErrors(errorCodeOf(error)));
    }
  }, [apply, itinerary.id, onGone, tErrors]);

  useEffect(() => {
    let active = true;
    const key = `${currency}:${revision}`;
    getBudgetSummary(itinerary.id, currency)
      .then((data) => active && setSummaryResult({ key, state: { kind: "loaded", summary: data } }))
      .catch(
        (error: unknown) =>
          active && setSummaryResult({ key, state: { kind: "error", code: errorCodeOf(error) } }),
      );
    return () => {
      active = false;
    };
  }, [itinerary.id, currency, revision]);

  async function toggleVisibility() {
    const next = itinerary.visibility === "public" ? "private" : "public";
    try {
      apply(await setVisibility(itinerary.id, next));
      toast.success(next === "public" ? t("madePublic") : t("madePrivate"));
    } catch (error) {
      fail(t("visibilityFailed"), error);
      throw error;
    }
  }

  async function remove() {
    try {
      await deleteItinerary(itinerary.id);
      toast.success(t("deleted"));
      router.push(itineraryRoutes.list);
    } catch (error) {
      fail(t("deleteFailed"), error);
      throw error;
    }
  }

  const loaded = summary.kind === "loaded" ? summary.summary : undefined;
  const dayTotals = loaded
    ? { currency: loaded.currency, byDay: new Map(loaded.byDay.map((day) => [day.dayId, day.total])) }
    : undefined;
  const full = itinerary.days.length >= MAX_DAYS;
  const isPublic = itinerary.visibility === "public";

  const addDayButton = (
    <DayFormDialog
      trigger={
        <Button shape="pill" disabled={full}>
          <PlusIcon data-icon="inline-start" />
          {t("addDay")}
        </Button>
      }
    />
  );

  return (
    <PlannerProvider value={{ itinerary, reference, defaultCurrency, apply, reload }}>
      <div className="flex flex-col gap-10">
        <PageHeader
          eyebrow={
            <Link href={itineraryRoutes.list} className="hover:text-foreground">
              {t("eyebrow")}
            </Link>
          }
          title={<bdi>{itinerary.title}</bdi>}
          description={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
              <VisibilityBadge visibility={itinerary.visibility} />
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
            </span>
          }
          actions={
            <>
              <ConfirmDialog
                variant="default"
                title={isPublic ? t("makePrivateTitle") : t("makePublicTitle")}
                description={isPublic ? t("makePrivateDescription") : t("makePublicDescription")}
                confirmLabel={isPublic ? t("makePrivate") : t("makePublic")}
                onConfirm={toggleVisibility}
                trigger={
                  <Button variant="outline">
                    {isPublic ? <LockIcon data-icon="inline-start" /> : <GlobeIcon data-icon="inline-start" />}
                    {isPublic ? t("makePrivate") : t("makePublic")}
                  </Button>
                }
              />
              {isPublic ? (
                <Button asChild variant="ghost">
                  <Link href={itineraryRoutes.publicView(itinerary.id)}>
                    <ExternalLinkIcon data-icon="inline-start" className="rtl:-scale-x-100" />
                    {t("viewPublic")}
                  </Link>
                </Button>
              ) : null}
              {/* ITN-28: in the currency chosen in the totals card. */}
              <PdfDownloadButton itineraryId={itinerary.id} title={itinerary.title} currency={currency} />
              <Button asChild variant="ghost">
                <Link href={itineraryRoutes.edit(itinerary.id)}>
                  <PencilIcon data-icon="inline-start" />
                  {t("editDetails")}
                </Link>
              </Button>
              <ConfirmDialog
                title={t("deleteTitle")}
                description={t("deleteDescription", { title: itinerary.title })}
                confirmLabel={t("delete")}
                onConfirm={remove}
                trigger={
                  <Button variant="ghost" size="icon" aria-label={t("deleteLabel")}>
                    <Trash2Icon />
                  </Button>
                }
              />
            </>
          }
        />

        {itinerary.clonedFrom ? (
          <p className="-mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <CopyIcon aria-hidden="true" className="size-4" />
            {t.rich("clonedFrom", {
              author: () => <AuthorName authorId={itinerary.clonedFrom?.authorId ?? ""} />,
              link: (chunks) => (
                <Link
                  href={itineraryRoutes.publicView(itinerary.clonedFrom?.itineraryId ?? "")}
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        ) : null}

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-12">
            <section aria-labelledby="days-heading" className="flex flex-col gap-6">
              <SectionHeading
                title={<span id="days-heading">{t("daysTitle")}</span>}
                description={
                  full ? t("daysFull", { max: MAX_DAYS }) : t("daysCount", { count: itinerary.days.length, max: MAX_DAYS })
                }
                aside={itinerary.days.length > 0 ? addDayButton : null}
              />
              {itinerary.days.length === 0 ? (
                <Empty className="border border-dashed border-border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarPlusIcon />
                    </EmptyMedia>
                    <EmptyTitle>{t("noDaysTitle")}</EmptyTitle>
                    <EmptyDescription>{t("noDaysDescription")}</EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>{addDayButton}</EmptyContent>
                </Empty>
              ) : (
                <DayTimeline days={itinerary.days} cityName={names.city} editable dayTotals={dayTotals} />
              )}
            </section>
            <TransportSection />
          </div>

          <aside className="flex flex-col gap-6" aria-label={t("asideLabel")}>
            <BudgetSummaryPanel
              state={summary}
              currency={currency}
              currencies={currencies}
              onCurrencyChange={setCurrency}
            />
            <CityGroupsPanel
              groups={itinerary.cityGroups}
              cities={reference.cities}
              cityName={names.city}
              summary={loaded}
              withHotels
            />
            <FindFlightsPanel
              // Fresh defaults when the first day, the start date or the last day change.
              key={`${itinerary.days[0]?.city}-${itinerary.startDate}-${itinerary.days.at(-1)?.date}`}
              itinerary={itinerary} airports={reference.airports} cityName={names.city} />
          </aside>
        </div>
      </div>
    </PlannerProvider>
  );
}

export function PlannerSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-hidden="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
      </div>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
