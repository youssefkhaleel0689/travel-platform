"use client";

// FLT-09: the refund tiers. Each tier is "cancel at least N days before departure, get P%
// back": N a whole number, unique; P from 0 to 100 with at most 2 decimals. The tier used is
// the highest N not above the days remaining; with no tier that fits, the refund is 0%. The
// backend applies the rule; the preview here only explains it.

import { useState, type FormEvent } from "react";
import { Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorCodeOf, rejectedFields, type AirlineErrorCode } from "../lib/errors";
import { setCancellationPolicy } from "../lib/queries";
import type { AirlinePolicy, CancellationTier } from "../lib/types";
import { FormAlert } from "./states";

const MAX_TIERS = 20;
const PERCENT = /^\d+(\.\d{1,2})?$/;

type Row = { key: number; days: string; percent: string };
type Problem = "days" | "duplicate" | "percent" | "rejected";
type RowProblems = { days?: Problem; percent?: Problem };

let nextKey = 0;
const row = (days = "", percent = ""): Row => ({ key: nextKey++, days, percent });

type CancellationTiersFormProps = {
  airlineId: string;
  policy: AirlinePolicy;
  disabled?: boolean;
  onSaved: (policy: AirlinePolicy) => void;
};

export function CancellationTiersForm({
  airlineId,
  policy,
  disabled,
  onSaved,
}: CancellationTiersFormProps) {
  const t = useTranslations("Airline.tiers");
  const tErrors = useTranslations("Airline.errors");
  const [rows, setRows] = useState<Row[]>(() =>
    policy.cancellationTiers.map((tier) =>
      row(String(tier.daysBeforeDeparture), String(tier.refundPercentage)),
    ),
  );
  const [problems, setProblems] = useState<Record<number, RowProblems>>({});
  const [formError, setFormError] = useState<AirlineErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  function update(key: number, change: Partial<Row>) {
    setRows((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));
    setProblems((current) => ({ ...current, [key]: {} }));
  }

  function validate(): { found: Record<number, RowProblems>; tiers: CancellationTier[] } {
    const found: Record<number, RowProblems> = {};
    const seen = new Set<number>();
    const tiers: CancellationTier[] = [];
    for (const item of rows) {
      const days = Number(item.days);
      const percent = Number(item.percent);
      const problem: RowProblems = {};
      if (!item.days.trim() || !Number.isInteger(days) || days < 0) problem.days = "days";
      else if (seen.has(days)) problem.days = "duplicate";
      if (!PERCENT.test(item.percent.trim()) || percent < 0 || percent > 100)
        problem.percent = "percent";
      if (problem.days || problem.percent) found[item.key] = problem;
      seen.add(days);
      tiers.push({ daysBeforeDeparture: days, refundPercentage: percent });
    }
    return { found, tiers };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const { found, tiers } = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      const saved = await setCancellationPolicy(airlineId, tiers);
      toast.success(t("saved"));
      onSaved(saved);
    } catch (error) {
      // Field paths look like "cancellationTiers.2.refundPercentage".
      const marked: Record<number, RowProblems> = {};
      for (const field of rejectedFields(error)) {
        const match = /^cancellationTiers\.(\d+)\.(daysBeforeDeparture|refundPercentage)$/.exec(
          field,
        );
        const target = match ? rows[Number(match[1])] : undefined;
        if (match && target) {
          marked[target.key] = {
            ...marked[target.key],
            [match[2] === "daysBeforeDeparture" ? "days" : "percent"]: "rejected",
          };
        }
      }
      if (Object.keys(marked).length > 0) setProblems(marked);
      else setFormError(errorCodeOf(error));
    } finally {
      setPending(false);
    }
  }

  const busy = disabled || pending;
  // Highest threshold first: the order in which the rule reads them. Rows with a problem
  // are left out of the preview.
  const checked = validate();
  const preview = checked.tiers
    .filter((_, index) => !checked.found[rows[index]?.key ?? -1])
    .sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture);
  const lowest = preview.at(-1)?.daysBeforeDeparture;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-label={t("label")}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((item, index) => {
            const problem = problems[item.key] ?? {};
            const daysId = `tier-${item.key}-days`;
            const percentId = `tier-${item.key}-percent`;
            return (
              <li
                key={item.key}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-3"
              >
                <Field data-invalid={problem.days ? true : undefined}>
                  <FieldLabel htmlFor={daysId}>{t("days")}</FieldLabel>
                  <Input
                    id={daysId}
                    dir="ltr"
                    type="number"
                    min={0}
                    step={1}
                    value={item.days}
                    disabled={busy}
                    className="font-mono"
                    onChange={(event) => update(item.key, { days: event.target.value })}
                    aria-invalid={problem.days ? true : undefined}
                    aria-describedby={problem.days ? `${daysId}-error` : undefined}
                  />
                  {problem.days ? (
                    <FieldError id={`${daysId}-error`}>{t(`problems.${problem.days}`)}</FieldError>
                  ) : null}
                </Field>
                <Field data-invalid={problem.percent ? true : undefined}>
                  <FieldLabel htmlFor={percentId}>{t("percent")}</FieldLabel>
                  <Input
                    id={percentId}
                    dir="ltr"
                    inputMode="decimal"
                    value={item.percent}
                    disabled={busy}
                    className="font-mono"
                    onChange={(event) => update(item.key, { percent: event.target.value })}
                    aria-invalid={problem.percent ? true : undefined}
                    aria-describedby={problem.percent ? `${percentId}-error` : undefined}
                  />
                  {problem.percent ? (
                    <FieldError id={`${percentId}-error`}>
                      {t(`problems.${problem.percent}`)}
                    </FieldError>
                  ) : null}
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="mt-6"
                  disabled={busy}
                  aria-label={t("removeTier", { number: index + 1 })}
                  onClick={() => setRows((current) => current.filter((r) => r.key !== item.key))}
                >
                  <Trash2Icon />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <Button
          type="button"
          variant="outline"
          disabled={busy || rows.length >= MAX_TIERS}
          onClick={() => setRows((current) => [...current, row()])}
        >
          <PlusIcon data-icon="inline-start" />
          {t("addTier")}
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-lg border border-border p-4">
        <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          {t("previewTitle")}
        </p>
        <ul className="flex flex-col gap-1 text-sm">
          {preview.map((tier) => (
            <li key={tier.daysBeforeDeparture}>
              {t("previewTier", { days: tier.daysBeforeDeparture, percent: tier.refundPercentage })}
            </li>
          ))}
          {lowest === undefined ? (
            <li className="text-muted-foreground">{t("previewNone")}</li>
          ) : lowest > 0 ? (
            <li className="text-muted-foreground">{t("previewBelow", { days: lowest })}</li>
          ) : null}
        </ul>
      </div>

      {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}

      <div>
        <Button type="submit" disabled={busy}>
          {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
