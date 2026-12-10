"use client";

// ITN-16 / ITN-18: the trip's totals in one currency: the whole trip, each category
// (intercity transport apart from local transport), converted at the date shown. When the
// rate provider is down the backend uses its last cached rates and says so. Plain numbers and
// thin bars, no colourful charts (DESIGN.md). Booking prices are never converted here.

import { CalendarIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { percentOf } from "../lib/format";
import type { ItineraryErrorCode } from "../lib/errors";
import { SUMMARY_CATEGORIES, type BudgetSummary } from "../lib/types";
import { CurrencySelect, DateText, Money } from "./bits";
import { DataLabel } from "./page-shell";

export type SummaryState =
  | { kind: "loading" }
  | { kind: "error"; code: ItineraryErrorCode }
  | { kind: "loaded"; summary: BudgetSummary };

type BudgetSummaryPanelProps = {
  state: SummaryState;
  currency: string;
  currencies: string[];
  onCurrencyChange: (currency: string) => void;
};

export function BudgetSummaryPanel({
  state,
  currency,
  currencies,
  onCurrencyChange,
}: BudgetSummaryPanelProps) {
  const t = useTranslations("Itineraries.summary");
  const tCategory = useTranslations("Itineraries.categories");
  const tErrors = useTranslations("Itineraries.errors");

  return (
    <section
      aria-labelledby="summary-heading"
      aria-busy={state.kind === "loading" || undefined}
      className="flex flex-col gap-5 rounded-xl border border-border p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="summary-heading" className="text-lg font-semibold tracking-tight">
          {t("title")}
        </h2>
        <CurrencySelect
          size="sm"
          value={currency}
          currencies={currencies}
          onChange={onCurrencyChange}
          aria-label={t("currency")}
        />
      </div>

      {state.kind === "loading" ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-24" />
        </div>
      ) : state.kind === "error" ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-muted-foreground">
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
          {tErrors(state.code)}
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <DataLabel>{t("total")}</DataLabel>
            <Money
              amount={state.summary.total}
              currency={state.summary.currency}
              className="text-3xl font-semibold tracking-tight"
            />
          </div>

          <ul className="flex flex-col gap-3" aria-label={t("byCategory")}>
            {SUMMARY_CATEGORIES.map((category) => {
              const amount = state.summary.byCategory[category] ?? "0";
              const percent = percentOf(amount, state.summary.total);
              return (
                <li key={category} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span>{tCategory(category)}</span>
                    <Money amount={amount} currency={state.summary.currency} />
                  </div>
                  <div
                    className="h-1 overflow-hidden rounded-full bg-muted"
                    role="presentation"
                  >
                    <div
                      className="h-full rounded-full bg-foreground"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-1.5 border-t border-border pt-4 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <CalendarIcon aria-hidden="true" className="size-3.5" />
              {t("rateDate")} <DateText date={state.summary.rateDate} />
            </p>
            {state.summary.ratesStale ? (
              <p role="status" className="flex items-start gap-1.5 text-foreground">
                <TriangleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0 text-destructive" />
                {t("stale")}
              </p>
            ) : null}
            <p>{t("bookingsNote")}</p>
          </div>
        </>
      )}
    </section>
  );
}
