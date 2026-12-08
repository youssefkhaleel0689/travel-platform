"use client";

// ITN-16: intercity transport (mode, from and to city, amount and currency, and the day it
// happens). Kept apart from the days' local transport; the totals show it as its own
// category.

import { useState } from "react";
import { ArrowRightIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { errorCodeOf, invalidFields, type ItineraryErrorCode } from "../lib/errors";
import { parseAmount } from "../lib/format";
import { addTransportCost, deleteTransportCost, updateTransportCost } from "../lib/queries";
import { namesOf } from "../lib/reference-data";
import { MAX_AMOUNT, TRANSPORT_MODES, type TransportCost, type TransportMode } from "../lib/types";
import { CurrencySelect, FormDialog, FormDialogFooter, Money } from "./bits";
import { SectionHeading } from "./page-shell";
import { useFailureToast, usePlanner } from "./planner-context";

/** The planner's "Intercity transport" section. */
export function TransportSection() {
  const t = useTranslations("Itineraries.transport");
  const tMode = useTranslations("Itineraries.modes");
  const { itinerary, reference, reload } = usePlanner();
  const names = namesOf(reference);
  const fail = useFailureToast();
  const dayNumber = new Map(itinerary.days.map((day) => [day.id, day.dayNumber]));
  const canAdd = itinerary.days.length > 0;

  async function remove(cost: TransportCost) {
    try {
      await deleteTransportCost(cost.id);
      await reload();
      toast.success(t("deleted"));
    } catch (error) {
      fail(t("deleteFailed"), error);
      throw error;
    }
  }

  return (
    <section aria-labelledby="transport-heading" className="flex flex-col gap-4">
      <SectionHeading
        title={<span id="transport-heading">{t("title")}</span>}
        description={t("description")}
        aside={
          canAdd ? (
            <TransportFormDialog
              trigger={
                <Button variant="outline" size="sm">
                  <PlusIcon data-icon="inline-start" />
                  {t("add")}
                </Button>
              }
            />
          ) : null
        }
      />
      {itinerary.transportCosts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          {canAdd ? t("empty") : t("needsDay")}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {itinerary.transportCosts.map((cost) => (
            <li key={cost.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  <span>{names.city(cost.fromCity)}</span>
                  <ArrowRightIcon aria-label={t("to")} className="size-4 text-muted-foreground rtl:rotate-180" />
                  <span>{names.city(cost.toCity)}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {tMode(cost.mode)} · {t("onDay", { number: dayNumber.get(cost.dayId) ?? "?" })}
                </p>
              </div>
              <Money amount={cost.amount} currency={cost.currency} className="text-sm" />
              <div className="flex gap-1">
                <TransportFormDialog
                  cost={cost}
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={t("editLabel")}>
                      <PencilIcon />
                    </Button>
                  }
                />
                <ConfirmDialog
                  title={t("deleteTitle")}
                  description={t("deleteDescription")}
                  confirmLabel={t("delete")}
                  onConfirm={() => remove(cost)}
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={t("deleteLabel")}>
                      <Trash2Icon />
                    </Button>
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TransportFormDialog({ trigger, cost }: { trigger: React.ReactElement; cost?: TransportCost }) {
  const t = useTranslations("Itineraries.transport");
  return (
    <FormDialog trigger={trigger} title={cost ? t("editTitle") : t("addTitle")} description={t("formDescription")}>
      {(close) => <TransportForm cost={cost} onDone={close} />}
    </FormDialog>
  );
}

function TransportForm({ cost, onDone }: { cost?: TransportCost; onDone: () => void }) {
  const t = useTranslations("Itineraries.transport");
  const tMode = useTranslations("Itineraries.modes");
  const tDays = useTranslations("Itineraries.planner");
  const tErrors = useTranslations("Itineraries.errors");
  const { itinerary, reference, defaultCurrency, reload } = usePlanner();
  const names = namesOf(reference);
  const firstDay = itinerary.days[0];
  const [mode, setMode] = useState<TransportMode>(cost?.mode ?? "flight");
  const [fromCity, setFromCity] = useState(cost?.fromCity ?? firstDay?.city ?? "");
  const [toCity, setToCity] = useState(cost?.toCity ?? "");
  const [dayId, setDayId] = useState(cost?.dayId ?? firstDay?.id ?? "");
  const [amount, setAmount] = useState(cost?.amount ?? "");
  const [currency, setCurrency] = useState(cost?.currency ?? defaultCurrency);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [formError, setFormError] = useState<ItineraryErrorCode | null>(null);
  const [pending, setPending] = useState(false);
  const is = (field: string) => invalid.includes(field) || undefined;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = parseAmount(amount);
    const found: string[] = [];
    if (!fromCity) found.push("fromCity");
    if (!toCity || toCity === fromCity) found.push("toCity");
    if (!dayId) found.push("dayId");
    if (value === null || value > MAX_AMOUNT) found.push("amount");
    setInvalid(found);
    setFormError(null);
    if (found.length > 0 || value === null) return;

    setPending(true);
    try {
      const input = { mode, fromCity, toCity, amount: value, currency, dayId };
      if (cost) await updateTransportCost(cost.id, input);
      else await addTransportCost(itinerary.id, input);
      await reload();
      toast.success(cost ? t("saved") : t("added"));
      onDone();
    } catch (error) {
      const code = errorCodeOf(error);
      const extra =
        code === "SAME_CITY" || code === "UNKNOWN_CITY"
          ? ["toCity"]
          : code === "DAY_NOT_FOUND"
            ? ["dayId"]
            : code === "UNSUPPORTED_CURRENCY"
              ? ["currency"]
              : [];
      setInvalid([...invalidFields(error), ...extra]);
      setFormError(code);
      setPending(false);
    }
  }

  const citySelect = (id: string, value: string, onChange: (value: string) => void) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full" aria-invalid={is(id === "transport-from" ? "fromCity" : "toCity")}>
        <SelectValue placeholder={t("cityPlaceholder")} />
      </SelectTrigger>
      <SelectContent>
        {reference.cities.map((city) => (
          <SelectItem key={city.id} value={city.id}>
            {names.city(city.id)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="transport-mode">{t("mode")}</FieldLabel>
          <Select value={mode} onValueChange={(value) => setMode(value as TransportMode)}>
            <SelectTrigger id="transport-mode" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRANSPORT_MODES.map((item) => (
                <SelectItem key={item} value={item}>
                  {tMode(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={is("fromCity")}>
            <FieldLabel htmlFor="transport-from">{t("from")}</FieldLabel>
            {citySelect("transport-from", fromCity, setFromCity)}
          </Field>
          <Field data-invalid={is("toCity")}>
            <FieldLabel htmlFor="transport-to">{t("toCity")}</FieldLabel>
            {citySelect("transport-to", toCity, setToCity)}
            {is("toCity") ? <FieldError>{t("sameCityError")}</FieldError> : null}
          </Field>
        </div>
        <Field data-invalid={is("dayId")}>
          <FieldLabel htmlFor="transport-day">{t("day")}</FieldLabel>
          <Select value={dayId} onValueChange={setDayId}>
            <SelectTrigger id="transport-day" className="w-full" aria-invalid={is("dayId")}>
              <SelectValue placeholder={t("dayPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {itinerary.days.map((day) => (
                <SelectItem key={day.id} value={day.id}>
                  {tDays("dayNumber", { number: day.dayNumber })} · {names.city(day.city)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field data-invalid={is("amount") || is("currency")}>
          <FieldLabel htmlFor="transport-amount">{t("amount")}</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="transport-amount"
              inputMode="decimal"
              dir="ltr"
              value={amount}
              placeholder="0.00"
              aria-invalid={is("amount")}
              onChange={(event) => setAmount(event.target.value)}
              className="flex-1 font-mono"
            />
            <CurrencySelect
              value={currency}
              currencies={reference.currencies.map((item) => item.id)}
              onChange={setCurrency}
              invalid={invalid.includes("currency")}
              aria-label={t("currency")}
            />
          </div>
          {is("amount") ? <FieldError>{t("amountError")}</FieldError> : null}
        </Field>
      </FieldGroup>
      {formError ? <FieldError>{tErrors(formError)}</FieldError> : null}
      <FormDialogFooter pending={pending} submitLabel={cost ? t("save") : t("addShort")} />
    </form>
  );
}
