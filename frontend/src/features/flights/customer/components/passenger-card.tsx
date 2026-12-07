"use client";

// One passenger on the booking page (FLT-19): full name, date of birth and passport or ID
// number, plus extra bags when the airline sells them (FLT-08). The passenger type is not
// typed in: it follows from the date of birth on the outbound departure date (FLT-12), so it
// always matches what the backend checks.

import { Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPrice } from "../lib/format";
import { MAX_NAME_LENGTH } from "../lib/passengers";
import type { PassengerType } from "../lib/types";

/** What the traveller typed for one passenger; `key` keeps React rows stable on removal. */
export type PassengerDraft = {
  key: number;
  fullName: string;
  dateOfBirth: string;
  documentNumber: string;
  /** Number of extra bags as typed in the select, "0" for none. */
  extraBags: string;
  /** Weight of each extra bag in kg, as typed. */
  bagWeight: string;
};

export type DraftField = "fullName" | "dateOfBirth" | "documentNumber" | "extraBags";

export type DraftProblem =
  | "required"
  | "tooLong"
  | "invalidDate"
  | "bornAfterDeparture"
  | "typeMismatch"
  | "documentInvalid"
  | "bagWeight"
  | "bagsNotAllowed"
  | "checkField";

/** The airline's extra-bag offer for this booking, or null when it sells none. */
export type BagOffer = { price: string; maxPerPassenger: number; maxWeightKg: number };

type PassengerCardProps = {
  index: number;
  draft: PassengerDraft;
  problems: Partial<Record<DraftField, DraftProblem>>;
  /** Derived from the date of birth; null until it is a valid date before departure. */
  type: PassengerType | null;
  departureDate: string;
  bagOffer: BagOffer | null;
  onChange: (changes: Partial<PassengerDraft>) => void;
  /** Absent for the last remaining passenger: a booking needs at least one. */
  onRemove?: () => void;
};

export function PassengerCard({
  index,
  draft,
  problems,
  type,
  departureDate,
  bagOffer,
  onChange,
  onRemove,
}: PassengerCardProps) {
  const t = useTranslations("Flights.book");
  const tTypes = useTranslations("Flights.passengerTypes");
  const tRules = useTranslations("Flights.passengerRules");
  const locale = useLocale();
  const id = (field: string) => `passenger-${draft.key}-${field}`;
  const headingId = id("heading");

  function errorFor(field: DraftField) {
    const problem = problems[field];
    return problem ? (
      <FieldError id={id(`${field}-error`)}>{t(`problems.${problem}`)}</FieldError>
    ) : null;
  }

  function invalid(field: DraftField) {
    return problems[field]
      ? { "aria-invalid": true, "aria-describedby": id(`${field}-error`) }
      : {};
  }

  const bagCount = Number(draft.extraBags);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 md:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="text-lg font-semibold tracking-tight">
            {t("passengerTitle", { number: index + 1 })}
          </h2>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {type ? `${tTypes(type)} · ${tRules(type)}` : t("typeFromBirth")}
          </p>
        </div>
        {onRemove ? (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            {t("remove")}
          </Button>
        ) : null}
      </div>

      <FieldGroup className="grid gap-4 md:grid-cols-2">
        <Field data-invalid={problems.fullName ? true : undefined} className="md:col-span-2">
          <FieldLabel htmlFor={id("name")}>{t("fullName")}</FieldLabel>
          <Input
            id={id("name")}
            autoComplete="name"
            maxLength={MAX_NAME_LENGTH}
            value={draft.fullName}
            onChange={(event) => onChange({ fullName: event.target.value })}
            className="h-10"
            {...invalid("fullName")}
          />
          {errorFor("fullName") ?? <FieldDescription>{t("fullNameHint")}</FieldDescription>}
        </Field>

        <Field data-invalid={problems.dateOfBirth ? true : undefined}>
          <FieldLabel htmlFor={id("birth")}>{t("dateOfBirth")}</FieldLabel>
          <Input
            id={id("birth")}
            type="date"
            autoComplete="bday"
            max={departureDate}
            value={draft.dateOfBirth}
            onChange={(event) => onChange({ dateOfBirth: event.target.value })}
            className="h-10 font-mono dark:scheme-dark"
            {...invalid("dateOfBirth")}
          />
          {errorFor("dateOfBirth") ?? <FieldDescription>{t("dateOfBirthHint")}</FieldDescription>}
        </Field>

        <Field data-invalid={problems.documentNumber ? true : undefined}>
          <FieldLabel htmlFor={id("document")}>{t("documentNumber")}</FieldLabel>
          <Input
            id={id("document")}
            autoComplete="off"
            spellCheck={false}
            maxLength={30}
            value={draft.documentNumber}
            // Upper case as the backend stores it; the field also reads like the document.
            onChange={(event) => onChange({ documentNumber: event.target.value.toUpperCase() })}
            className="h-10 font-mono"
            dir="ltr"
            {...invalid("documentNumber")}
          />
          {errorFor("documentNumber") ?? <FieldDescription>{t("documentHint")}</FieldDescription>}
        </Field>
      </FieldGroup>

      {bagOffer ? (
        <div className="flex flex-col gap-4 border-t border-border pt-5">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">{t("extraBagsTitle")}</p>
            <p className="text-sm text-muted-foreground">
              {t.rich("extraBagsOffer", {
                price: () => (
                  <span dir="ltr" className="font-mono text-foreground">
                    {formatPrice(bagOffer.price, "USD", locale)}
                  </span>
                ),
                max: bagOffer.maxPerPassenger,
                kg: bagOffer.maxWeightKg,
              })}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={problems.extraBags ? true : undefined}>
              <FieldLabel htmlFor={id("bags")}>{t("extraBagCount")}</FieldLabel>
              <Select
                value={draft.extraBags}
                onValueChange={(extraBags) => onChange({ extraBags })}
              >
                <SelectTrigger
                  id={id("bags")}
                  className="w-full font-mono data-[size=default]:h-10"
                  {...invalid("extraBags")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: bagOffer.maxPerPassenger + 1 }, (_, count) => (
                    <SelectItem key={count} value={String(count)} className="font-mono">
                      {String(count)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {bagCount > 0 ? (
              <Field data-invalid={problems.extraBags ? true : undefined}>
                <FieldLabel htmlFor={id("weight")}>{t("bagWeight")}</FieldLabel>
                <Input
                  id={id("weight")}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={bagOffer.maxWeightKg}
                  step={0.1}
                  value={draft.bagWeight}
                  onChange={(event) => onChange({ bagWeight: event.target.value })}
                  className="h-10 font-mono"
                  {...invalid("extraBags")}
                />
              </Field>
            ) : null}
          </div>
          {errorFor("extraBags")}
        </div>
      ) : null}
    </section>
  );
}
