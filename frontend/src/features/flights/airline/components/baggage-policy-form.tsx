"use client";

// FLT-08: price of one extra bag (> 0, USD, 2 decimals) and the most extra bags a passenger
// may buy (whole number, 0 to 20). An extra bag weighs at most what the booked cabin's free
// bag may weigh, so no weight is entered here.

import { useState, type FormEvent } from "react";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorCodeOf, rejectedFields, type AirlineErrorCode } from "../lib/errors";
import { setBaggagePolicy } from "../lib/queries";
import type { AirlinePolicy } from "../lib/types";
import { FormAlert } from "./states";

const MAX_PRICE = 10_000;
const MAX_BAGS = 20;
const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;

type FieldName = "extraBagPrice" | "maxExtraBagsPerPassenger";
type Problem = "required" | "price" | "bags" | "rejected";

type BaggagePolicyFormProps = {
  airlineId: string;
  policy: AirlinePolicy;
  disabled?: boolean;
  onSaved: (policy: AirlinePolicy) => void;
};

export function BaggagePolicyForm({ airlineId, policy, disabled, onSaved }: BaggagePolicyFormProps) {
  const t = useTranslations("Airline.baggage");
  const tErrors = useTranslations("Airline.errors");
  const [price, setPrice] = useState(policy.extraBagPrice ?? "");
  const [bags, setBags] = useState(
    policy.maxExtraBagsPerPassenger === null ? "" : String(policy.maxExtraBagsPerPassenger),
  );
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<AirlineErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found: Partial<Record<FieldName, Problem>> = {};
    const priceValue = Number(price);
    if (!price.trim()) found.extraBagPrice = "required";
    else if (!TWO_DECIMALS.test(price.trim()) || priceValue <= 0 || priceValue > MAX_PRICE)
      found.extraBagPrice = "price";
    const bagsValue = Number(bags);
    if (!bags.trim()) found.maxExtraBagsPerPassenger = "required";
    else if (!Number.isInteger(bagsValue) || bagsValue < 0 || bagsValue > MAX_BAGS)
      found.maxExtraBagsPerPassenger = "bags";
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      const saved = await setBaggagePolicy(airlineId, {
        extraBagPrice: priceValue,
        maxExtraBagsPerPassenger: bagsValue,
      });
      toast.success(t("saved"));
      onSaved(saved);
    } catch (error) {
      const fields = rejectedFields(error).filter((field): field is FieldName =>
        ["extraBagPrice", "maxExtraBagsPerPassenger"].includes(field),
      );
      if (fields.length > 0) setProblems(Object.fromEntries(fields.map((f) => [f, "rejected"])));
      else setFormError(errorCodeOf(error));
    } finally {
      setPending(false);
    }
  }

  const busy = disabled || pending;
  const invalid = (field: FieldName) =>
    problems[field] ? { "aria-invalid": true as const, "aria-describedby": `${field}-error` } : {};
  const errorOf = (field: FieldName) =>
    problems[field] ? (
      <FieldError id={`${field}-error`}>{t(`problems.${problems[field]}`)}</FieldError>
    ) : null;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-label={t("label")}>
      {policy.extraBagPrice === null ? (
        <p className="text-sm text-muted-foreground">{t("notSet")}</p>
      ) : null}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field data-invalid={problems.extraBagPrice ? true : undefined}>
          <FieldLabel htmlFor="extra-bag-price">{t("price")}</FieldLabel>
          <Input
            id="extra-bag-price"
            dir="ltr"
            inputMode="decimal"
            value={price}
            disabled={busy}
            className="font-mono"
            onChange={(event) => setPrice(event.target.value)}
            {...invalid("extraBagPrice")}
          />
          <FieldDescription>{t("priceHint")}</FieldDescription>
          {errorOf("extraBagPrice")}
        </Field>
        <Field data-invalid={problems.maxExtraBagsPerPassenger ? true : undefined}>
          <FieldLabel htmlFor="max-extra-bags">{t("maxBags")}</FieldLabel>
          <Input
            id="max-extra-bags"
            dir="ltr"
            type="number"
            min={0}
            max={MAX_BAGS}
            step={1}
            value={bags}
            disabled={busy}
            className="font-mono"
            onChange={(event) => setBags(event.target.value)}
            {...invalid("maxExtraBagsPerPassenger")}
          />
          <FieldDescription>{t("maxBagsHint")}</FieldDescription>
          {errorOf("maxExtraBagsPerPassenger")}
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">{t("weightRule")}</p>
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
