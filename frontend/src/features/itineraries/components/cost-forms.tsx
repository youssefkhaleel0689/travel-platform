"use client";

// ITN-10: activities (name, description, optional time and cost) and ITN-14: a day's budget
// entries (Food, Accommodation, Local transport, Activities). Amounts are non-negative with
// at most 2 decimals, in any seeded currency; the totals convert them (ITN-18).

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorCodeOf, invalidFields, type ItineraryErrorCode } from "../lib/errors";
import { parseAmount } from "../lib/format";
import {
  addActivity,
  addBudgetEntry,
  updateActivity,
  updateBudgetEntry,
  type ActivityInput,
} from "../lib/queries";
import {
  BUDGET_CATEGORIES,
  MAX_ACTIVITY_DESCRIPTION,
  MAX_ACTIVITY_NAME,
  MAX_AMOUNT,
  type Activity,
  type BudgetCategory,
  type BudgetEntry,
} from "../lib/types";
import { CurrencySelect, FormDialog, FormDialogFooter } from "./bits";
import { usePlanner } from "./planner-context";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function validAmount(value: string): number | null {
  const amount = parseAmount(value);
  return amount !== null && amount <= MAX_AMOUNT ? amount : null;
}

// ---------- activities ----------

type ActivityFormDialogProps = {
  trigger: React.ReactElement;
  dayId: string;
  dayNumber: number;
  activity?: Activity;
};

export function ActivityFormDialog({ trigger, dayId, dayNumber, activity }: ActivityFormDialogProps) {
  const t = useTranslations("Itineraries.activityForm");
  return (
    <FormDialog
      trigger={trigger}
      title={activity ? t("editTitle") : t("addTitle", { number: dayNumber })}
      description={t("description")}
    >
      {(close) => <ActivityForm dayId={dayId} activity={activity} onDone={close} />}
    </FormDialog>
  );
}

function ActivityForm({
  dayId,
  activity,
  onDone,
}: {
  dayId: string;
  activity?: Activity;
  onDone: () => void;
}) {
  const t = useTranslations("Itineraries.activityForm");
  const tErrors = useTranslations("Itineraries.errors");
  const { itinerary, reference, defaultCurrency, reload } = usePlanner();
  const [name, setName] = useState(activity?.name ?? "");
  const [description, setDescription] = useState(activity?.description ?? "");
  const [time, setTime] = useState(activity?.time ?? "");
  const [cost, setCost] = useState(activity?.cost ?? "");
  const [currency, setCurrency] = useState(activity?.currency ?? defaultCurrency);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [formError, setFormError] = useState<ItineraryErrorCode | null>(null);
  const [pending, setPending] = useState(false);
  const is = (field: string) => invalid.includes(field) || undefined;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: string[] = [];
    if (!name.trim() || name.trim().length > MAX_ACTIVITY_NAME) found.push("name");
    if (description.length > MAX_ACTIVITY_DESCRIPTION) found.push("description");
    if (time && !TIME.test(time)) found.push("time");
    const amount = cost.trim() ? validAmount(cost) : null;
    if (cost.trim() && amount === null) found.push("cost");
    setInvalid(found);
    setFormError(null);
    if (found.length > 0) return;

    const input: ActivityInput = { name: name.trim() };
    if (description.trim() || activity?.description) input.description = description.trim();
    if (time) input.time = time;
    if (amount !== null) {
      input.cost = amount;
      input.currency = currency;
    } else if (activity?.cost) {
      // The API cannot unset a cost: a cleared cost is saved as 0, which shows as no cost.
      input.cost = 0;
      input.currency = currency;
    }

    setPending(true);
    try {
      if (activity) await updateActivity(activity.id, input);
      else await addActivity(itinerary.id, dayId, input);
      await reload();
      toast.success(activity ? t("saved") : t("added"));
      onDone();
    } catch (error) {
      const code = errorCodeOf(error);
      setInvalid([...invalidFields(error), ...(code === "UNSUPPORTED_CURRENCY" ? ["currency"] : [])]);
      setFormError(code);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={is("name")}>
          <FieldLabel htmlFor="activity-name">{t("name")}</FieldLabel>
          <Input
            id="activity-name"
            value={name}
            maxLength={MAX_ACTIVITY_NAME}
            autoComplete="off"
            aria-invalid={is("name")}
            onChange={(event) => setName(event.target.value)}
          />
          {is("name") ? <FieldError>{t("nameError", { max: MAX_ACTIVITY_NAME })}</FieldError> : null}
        </Field>
        <Field data-invalid={is("description")}>
          <FieldLabel htmlFor="activity-description">{t("descriptionLabel")}</FieldLabel>
          <Textarea
            id="activity-description"
            value={description}
            rows={3}
            maxLength={MAX_ACTIVITY_DESCRIPTION}
            aria-invalid={is("description")}
            onChange={(event) => setDescription(event.target.value)}
          />
          {is("description") ? (
            <FieldError>{t("descriptionError", { max: MAX_ACTIVITY_DESCRIPTION })}</FieldError>
          ) : null}
        </Field>
        <Field data-invalid={is("time")}>
          <FieldLabel htmlFor="activity-time">{t("time")}</FieldLabel>
          <Input
            id="activity-time"
            type="time"
            dir="ltr"
            value={time}
            aria-invalid={is("time")}
            onChange={(event) => setTime(event.target.value)}
            className="w-36 font-mono"
          />
          <FieldDescription>{t("optional")}</FieldDescription>
          {is("time") ? <FieldError>{t("timeError")}</FieldError> : null}
        </Field>
        <Field data-invalid={is("cost") || is("currency")}>
          <FieldLabel htmlFor="activity-cost">{t("cost")}</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="activity-cost"
              inputMode="decimal"
              dir="ltr"
              value={cost}
              placeholder="0.00"
              aria-invalid={is("cost")}
              onChange={(event) => setCost(event.target.value)}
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
          <FieldDescription>{t("costHint")}</FieldDescription>
          {is("cost") ? <FieldError>{t("costError")}</FieldError> : null}
        </Field>
      </FieldGroup>
      {formError ? <FieldError>{tErrors(formError)}</FieldError> : null}
      <FormDialogFooter pending={pending} submitLabel={activity ? t("save") : t("add")} />
    </form>
  );
}

// ---------- budget entries ----------

type BudgetEntryFormDialogProps = {
  trigger: React.ReactElement;
  dayId: string;
  dayNumber: number;
  entry?: BudgetEntry;
};

export function BudgetEntryFormDialog({ trigger, dayId, dayNumber, entry }: BudgetEntryFormDialogProps) {
  const t = useTranslations("Itineraries.budgetForm");
  return (
    <FormDialog
      trigger={trigger}
      title={entry ? t("editTitle") : t("addTitle", { number: dayNumber })}
      description={t("description")}
    >
      {(close) => <BudgetEntryForm dayId={dayId} entry={entry} onDone={close} />}
    </FormDialog>
  );
}

function BudgetEntryForm({
  dayId,
  entry,
  onDone,
}: {
  dayId: string;
  entry?: BudgetEntry;
  onDone: () => void;
}) {
  const t = useTranslations("Itineraries.budgetForm");
  const tCategory = useTranslations("Itineraries.categories");
  const tErrors = useTranslations("Itineraries.errors");
  const { itinerary, reference, defaultCurrency, reload } = usePlanner();
  const [category, setCategory] = useState<BudgetCategory>(entry?.category ?? "food");
  const [amount, setAmount] = useState(entry?.amount ?? "");
  const [currency, setCurrency] = useState(entry?.currency ?? defaultCurrency);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [formError, setFormError] = useState<ItineraryErrorCode | null>(null);
  const [pending, setPending] = useState(false);
  const is = (field: string) => invalid.includes(field) || undefined;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = validAmount(amount);
    setInvalid(value === null ? ["amount"] : []);
    setFormError(null);
    if (value === null) return;

    setPending(true);
    try {
      const input = { category, amount: value, currency };
      if (entry) await updateBudgetEntry(entry.id, input);
      else await addBudgetEntry(itinerary.id, dayId, input);
      await reload();
      toast.success(entry ? t("saved") : t("added"));
      onDone();
    } catch (error) {
      const code = errorCodeOf(error);
      setInvalid([...invalidFields(error), ...(code === "UNSUPPORTED_CURRENCY" ? ["currency"] : [])]);
      setFormError(code);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="budget-category">{t("category")}</FieldLabel>
          <Select value={category} onValueChange={(value) => setCategory(value as BudgetCategory)}>
            <SelectTrigger id="budget-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BUDGET_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {tCategory(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field data-invalid={is("amount") || is("currency")}>
          <FieldLabel htmlFor="budget-amount">{t("amount")}</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="budget-amount"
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
      <FormDialogFooter pending={pending} submitLabel={entry ? t("save") : t("add")} />
    </form>
  );
}
