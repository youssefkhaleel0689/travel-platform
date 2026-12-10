"use client";

// Admin analytics (BON-01): how many bookings each airline and hotel took over a UTC date range,
// and the revenue they brought. Every booking made in the range counts; revenue counts
// CONFIRMED and COMPLETED bookings only (the backend's rule), in the platform currency (PAY-04).
// The range lives in the URL; the provider table is paged by 10 here (GEN-05), because the
// backend answers with every provider at once.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BarChart3Icon, BedDoubleIcon, PlaneIcon, SearchIcon, ShieldOffIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Pager } from "@/components/common/pager";
import { DataLabel } from "@/components/common/page-shell";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";
import {
  BOOKING_TYPES,
  getAnalytics,
  type Analytics,
  type BookingType,
  type ProviderAnalytics,
} from "../lib/api";
import {
  accessProblem,
  errorCodeOf,
  isFilterError,
  type AnalyticsErrorCode,
} from "../lib/errors";
import {
  PAGE_SIZE,
  analyticsHref,
  isDay,
  signInHref,
  type AnalyticsView,
} from "../lib/query";

/** Select has no empty value, so "any type" gets its own. */
const ANY = "any";

type DashboardState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "forbidden" }
  | { kind: "error"; code: AnalyticsErrorCode }
  | { kind: "loaded"; data: Analytics };

export function AnalyticsDashboard({ view }: { view: AnalyticsView }) {
  const t = useTranslations("AdminAnalytics");
  const [state, setState] = useState<DashboardState>({ kind: "loading" });
  const { from, to, type } = view;

  const load = useCallback(() => {
    let active = true;
    getAnalytics({ from, to, type })
      .then((data) => {
        if (active) setState({ kind: "loaded", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const access = accessProblem(error);
        setState(access ? { kind: access } : { kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [from, to, type]);

  useEffect(() => load(), [load]);

  if (state.kind === "signedOut") {
    const here = analyticsHref(view);
    return (
      <SignInPrompt
        title={t("access.signInTitle")}
        description={t("access.signInDescription")}
        signInLabel={t("access.signIn")}
        href={signInHref(`${here.pathname}?${new URLSearchParams(here.query).toString()}`)}
      />
    );
  }
  if (state.kind === "forbidden") {
    return (
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ShieldOffIcon />
          </EmptyMedia>
          <EmptyTitle>{t("access.forbiddenTitle")}</EmptyTitle>
          <EmptyDescription>{t("access.forbiddenDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <RangeForm view={view} />
      {state.kind === "loading" ? (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("loading")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : state.kind === "error" ? (
        <ErrorState
          title={t("errorTitle")}
          description={t(`errors.${state.code}`)}
          action={
            // Trying the same range again cannot fix it: the range form is the way out.
            isFilterError(state.code) ? undefined : (
              <Button
                variant="outline"
                onClick={() => {
                  setState({ kind: "loading" });
                  load();
                }}
              >
                {t("retry")}
              </Button>
            )
          }
        />
      ) : (
        <Results data={state.data} view={view} />
      )}
    </div>
  );
}

function Results({ data, view }: { data: Analytics; view: AnalyticsView }) {
  const t = useTranslations("AdminAnalytics");
  const locale = useLocale();
  const count = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
  const day = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
    numberingSystem: "latn",
  });
  const range = t("range", {
    from: day.format(new Date(`${data.from}T00:00:00Z`)),
    to: day.format(new Date(`${data.to}T00:00:00Z`)),
  });

  const totalItems = data.byProvider.length;
  const totalPages = Math.ceil(totalItems / PAGE_SIZE);
  // A page past the end (an old link after the range changed) shows the last page.
  const page = Math.min(view.page, Math.max(totalPages, 1));
  const rows = data.byProvider.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="analytics-totals" className="flex flex-col gap-3">
        <h2 id="analytics-totals" className="sr-only">
          {t("totals")}
        </h2>
        <p className="text-sm text-muted-foreground">{range}</p>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 text-card-foreground">
            <dt className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              {t("totalBookings")}
            </dt>
            <dd className="font-mono text-3xl font-semibold">{count.format(data.totalBookings)}</dd>
            <dd className="text-xs text-muted-foreground">{t("totalBookingsHint")}</dd>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 text-card-foreground">
            <dt className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              {t("totalRevenue")}
            </dt>
            <dd dir="ltr" className="text-start font-mono text-3xl font-semibold">
              {formatPrice(data.totalRevenue, data.currency, locale)}
            </dd>
            <dd className="text-xs text-muted-foreground">{t("totalRevenueHint")}</dd>
          </div>
        </dl>
      </section>

      {totalItems === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BarChart3Icon />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <section aria-labelledby="analytics-providers" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="analytics-providers" className="text-lg font-semibold">
              {t("byProvider")}
            </h2>
            <DataLabel>{t("providerCount", { count: totalItems })}</DataLabel>
          </div>
          <ProviderTable rows={rows} totalRevenue={data.totalRevenue} />
          <Pager
            meta={{
              page,
              pageSize: PAGE_SIZE,
              totalItems,
              totalPages,
              hasNextPage: page < totalPages,
              hasPreviousPage: page > 1,
            }}
            hrefFor={(target) => analyticsHref({ ...view, page: target })}
            label={t("pager.label")}
            previousLabel={t("pager.previous")}
            nextLabel={t("pager.next")}
            pageLabel={t("pager.page", { page, total: totalPages })}
          />
        </section>
      )}
    </div>
  );
}

function ProviderTable({ rows, totalRevenue }: { rows: ProviderAnalytics[]; totalRevenue: string }) {
  const t = useTranslations("AdminAnalytics");
  const locale = useLocale();
  const count = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  });
  const total = Number(totalRevenue);

  return (
    // relative keeps the sr-only caption inside this scroll box, so it cannot widen the page.
    <div className="relative overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">{t("caption")}</caption>
        <thead className="border-b border-border text-xs tracking-[0.08em] text-muted-foreground uppercase">
          <tr>
            <th scope="col" className="px-4 py-3 text-start font-semibold">
              {t("columns.provider")}
            </th>
            <th scope="col" className="px-4 py-3 text-start font-semibold">
              {t("columns.type")}
            </th>
            <th scope="col" className="px-4 py-3 text-end font-semibold">
              {t("columns.bookings")}
            </th>
            <th scope="col" className="px-4 py-3 text-end font-semibold">
              {t("columns.revenue")}
            </th>
            <th scope="col" className="px-4 py-3 text-end font-semibold">
              {t("columns.share")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const revenue = Number(row.revenue);
            // Only platform-currency revenue is in the total, so only it has a share.
            const share = total > 0 && row.currency === "USD" ? revenue / total : null;
            return (
              <tr
                key={`${row.type}:${row.providerId}:${row.currency}`}
                className="border-b border-border last:border-b-0"
              >
                <th scope="row" className="min-w-48 px-4 py-3 text-start align-top font-normal">
                  {row.providerName ? (
                    <bdi className="font-medium">{row.providerName}</bdi>
                  ) : (
                    <Badge variant="secondary">{t("removedProvider")}</Badge>
                  )}
                </th>
                <td className="px-4 py-3 align-top">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap">
                    {row.type === "FLIGHT" ? (
                      <PlaneIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                    ) : (
                      <BedDoubleIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                    )}
                    {t(`types.${row.type}`)}
                  </span>
                </td>
                <td className="px-4 py-3 text-end align-top font-mono">
                  {count.format(row.bookings)}
                </td>
                <td className="px-4 py-3 text-end align-top font-mono whitespace-nowrap">
                  <span dir="ltr">{formatPrice(row.revenue, row.currency, locale)}</span>
                </td>
                <td className="px-4 py-3 text-end align-top font-mono whitespace-nowrap">
                  {share === null ? (
                    <span className="text-muted-foreground">{t("noShare")}</span>
                  ) : (
                    <span dir="ltr">{percent.format(share)}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type RangeProblem = "fromInvalid" | "toInvalid" | "range";

function RangeForm({ view }: { view: AnalyticsView }) {
  const t = useTranslations("AdminAnalytics.form");
  const tTypes = useTranslations("AdminAnalytics.types");
  const router = useRouter();
  const [from, setFrom] = useState(view.from);
  const [to, setTo] = useState(view.to);
  const [type, setType] = useState<string>(view.type ?? ANY);
  const [problem, setProblem] = useState<RangeProblem | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let found: RangeProblem | null = null;
    if (!isDay(from)) found = "fromInvalid";
    else if (!isDay(to)) found = "toInvalid";
    else if (from > to) found = "range";
    setProblem(found);
    if (found) return;
    router.push(
      analyticsHref({
        from,
        to,
        type: type === ANY ? undefined : (type as BookingType),
        page: 1,
      }),
    );
  }

  const fromInvalid = problem === "fromInvalid" || problem === "range";
  const toInvalid = problem === "toInvalid" || problem === "range";

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label={t("label")}
      className="flex flex-col gap-4 rounded-xl border border-border p-4"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field data-invalid={fromInvalid ? true : undefined}>
          <FieldLabel htmlFor="analytics-from">{t("from")}</FieldLabel>
          <Input
            id="analytics-from"
            type="date"
            dir="ltr"
            required
            value={from}
            max={to || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              setProblem(null);
            }}
            aria-invalid={fromInvalid ? true : undefined}
            aria-describedby={problem ? "analytics-range-error" : undefined}
          />
        </Field>
        <Field data-invalid={toInvalid ? true : undefined}>
          <FieldLabel htmlFor="analytics-to">{t("to")}</FieldLabel>
          <Input
            id="analytics-to"
            type="date"
            dir="ltr"
            required
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setProblem(null);
            }}
            aria-invalid={toInvalid ? true : undefined}
            aria-describedby={problem ? "analytics-range-error" : undefined}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="analytics-type">{t("type")}</FieldLabel>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger id="analytics-type" className="w-full data-[size=default]:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("anyType")}</SelectItem>
              {BOOKING_TYPES.map((value) => (
                <SelectItem key={value} value={value}>
                  {tTypes(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      {problem ? (
        <FieldError id="analytics-range-error">{t(`problems.${problem}`)}</FieldError>
      ) : (
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      )}
      <div>
        <Button type="submit" variant="secondary">
          <SearchIcon data-icon="inline-start" />
          {t("apply")}
        </Button>
      </div>
    </form>
  );
}
