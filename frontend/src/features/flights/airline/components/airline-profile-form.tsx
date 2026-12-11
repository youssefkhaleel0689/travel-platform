"use client";

// FLT-01: the airline profile form, one component for two contexts: an admin creates an
// airline (mode "create"), the assigned moderator edits it (mode "edit"). The checks here
// are for usability only (GEN-13); the backend decides, and its errors are translated by
// code (GEN-02).

import { useState, type FormEvent } from "react";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorCodeOf, rejectedFields, type AirlineErrorCode } from "../lib/errors";
import { createAirline, updateAirline } from "../lib/queries";
import type { Airline, AirlineInput } from "../lib/types";
import { FormAlert } from "./states";

// Same rules as CreateAirlineDto: IATA 2 letters or digits, ICAO 3 letters, name up to 100.
const IATA = /^[A-Z0-9]{2}$/;
const ICAO = /^[A-Z]{3}$/;
const NAME_MAX = 100;

type FieldName = "name" | "iataCode" | "icaoCode";
type Problem = "required" | "tooLong" | "iataFormat" | "icaoFormat" | "taken" | "rejected";

type AirlineProfileFormProps =
  | { mode: "create"; onSaved: (airline: Airline) => void; disabled?: boolean }
  | { mode: "edit"; airline: Airline; onSaved: (airline: Airline) => void; disabled?: boolean };

export function AirlineProfileForm(props: AirlineProfileFormProps) {
  const t = useTranslations("Airline.profileForm");
  const tErrors = useTranslations("Airline.errors");
  const initial = props.mode === "edit" ? props.airline : null;

  const [values, setValues] = useState({
    name: initial?.name ?? "",
    iataCode: initial?.iataCode ?? "",
    icaoCode: initial?.icaoCode ?? "",
  });
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<AirlineErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function validate(): Partial<Record<FieldName, Problem>> {
    const found: Partial<Record<FieldName, Problem>> = {};
    const name = values.name.trim();
    if (!name) found.name = "required";
    else if (name.length > NAME_MAX) found.name = "tooLong";
    const iata = values.iataCode.trim().toUpperCase();
    if (!iata) found.iataCode = "required";
    else if (!IATA.test(iata)) found.iataCode = "iataFormat";
    const icao = values.icaoCode.trim().toUpperCase();
    if (icao && !ICAO.test(icao)) found.icaoCode = "icaoFormat";
    return found;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    const input: AirlineInput = {
      name: values.name.trim(),
      iataCode: values.iataCode.trim().toUpperCase(),
      ...(values.icaoCode.trim() ? { icaoCode: values.icaoCode.trim().toUpperCase() } : {}),
    };

    let changes: Partial<AirlineInput> = input;
    if (props.mode === "edit") {
      // Only what changed: the backend answers EMPTY_UPDATE to an empty body.
      changes = Object.fromEntries(
        Object.entries(input).filter(
          ([key, value]) => value !== (props.airline[key as FieldName] ?? ""),
        ),
      );
      if (Object.keys(changes).length === 0) {
        toast(t("nothingChanged"));
        return;
      }
    }

    setPending(true);
    try {
      const saved =
        props.mode === "create"
          ? await createAirline(input)
          : await updateAirline(props.airline.id, changes);
      toast.success(props.mode === "create" ? t("created") : t("saved"));
      props.onSaved(saved);
    } catch (error) {
      const code = errorCodeOf(error);
      const fields = rejectedFields(error).filter((field): field is FieldName =>
        ["name", "iataCode", "icaoCode"].includes(field),
      );
      if (fields.length > 0) {
        setProblems(
          Object.fromEntries(
            fields.map((field) => [field, code === "DUPLICATE_KEY" ? "taken" : "rejected"]),
          ),
        );
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  function fieldProps(field: FieldName) {
    return problems[field]
      ? { "aria-invalid": true as const, "aria-describedby": `airline-${field}-error` }
      : {};
  }

  function errorOf(field: FieldName) {
    const problem = problems[field];
    return problem ? (
      <FieldError id={`airline-${field}-error`}>{t(`problems.${problem}`)}</FieldError>
    ) : null;
  }

  const disabled = props.disabled || pending;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-label={t("label")}>
      <Field data-invalid={problems.name ? true : undefined}>
        <FieldLabel htmlFor="airline-name">{t("name")}</FieldLabel>
        <Input
          id="airline-name"
          value={values.name}
          maxLength={NAME_MAX}
          autoComplete="organization"
          disabled={disabled}
          onChange={(event) => update("name", event.target.value)}
          {...fieldProps("name")}
        />
        {errorOf("name")}
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field data-invalid={problems.iataCode ? true : undefined}>
          <FieldLabel htmlFor="airline-iata">{t("iataCode")}</FieldLabel>
          <Input
            id="airline-iata"
            dir="ltr"
            value={values.iataCode}
            maxLength={2}
            disabled={disabled}
            className="font-mono uppercase"
            onChange={(event) => update("iataCode", event.target.value)}
            {...fieldProps("iataCode")}
          />
          <FieldDescription>{t("iataHint")}</FieldDescription>
          {errorOf("iataCode")}
        </Field>

        <Field data-invalid={problems.icaoCode ? true : undefined}>
          <FieldLabel htmlFor="airline-icao">{t("icaoCode")}</FieldLabel>
          <Input
            id="airline-icao"
            dir="ltr"
            value={values.icaoCode}
            maxLength={3}
            disabled={disabled}
            className="font-mono uppercase"
            onChange={(event) => update("icaoCode", event.target.value)}
            {...fieldProps("icaoCode")}
          />
          <FieldDescription>{t("icaoHint")}</FieldDescription>
          {errorOf("icaoCode")}
        </Field>
      </div>

      {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}

      <div>
        <Button type="submit" disabled={disabled}>
          {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
          {props.mode === "create" ? t("create") : t("save")}
        </Button>
      </div>
    </form>
  );
}
