"use client";

// FLT-03 (create) and FLT-05 (edit): flight number, airports and the departure and arrival
// date-times, each entered on its own airport's local clock (GEN-06); the backend stores
// them in UTC. The backend checks the rules (identical airports, past departure, arrival not
// after departure, duplicate flight number on the same date) and its answer is shown under
// the field it concerns. Once a seat is booked or held, the airports are locked (FLT-05).

import { useState, type FormEvent } from "react";
import { LockIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError } from "../lib/api";
import { errorCodeOf, type AirlineErrorCode } from "../lib/errors";
import { createFlight, updateFlight } from "../lib/queries";
import type { Airport, CreateFlightInput, Flight, UpdateFlightInput } from "../lib/types";
import { FormAlert } from "./states";

const FLIGHT_NUMBER = /^[A-Z0-9]{2,10}$/;

type FieldName = keyof CreateFlightInput;
type Problem = { kind: "local"; key: "required" | "flightNumber" | "sameAirports" } | {
  kind: "server";
  code: AirlineErrorCode;
};

// Which field a rule error from the backend belongs to, when it names none itself.
const FIELD_OF_CODE: Partial<Record<AirlineErrorCode, FieldName>> = {
  SAME_AIRPORTS: "arrivalAirportId",
  DEPARTURE_IN_PAST: "departureLocalInput",
  ARRIVAL_NOT_AFTER_DEPARTURE: "arrivalLocalInput",
};

type FlightFormProps = {
  airports: Airport[];
  onSaved: (flight: Flight) => void;
} & ({ mode: "create" } | { mode: "edit"; flight: Flight; airportsLocked: boolean });

export function FlightForm(props: FlightFormProps) {
  const t = useTranslations("Airline.flightForm");
  const tErrors = useTranslations("Airline.errors");
  const initial = props.mode === "edit" ? props.flight : null;
  const locked = props.mode === "edit" && props.airportsLocked;

  const [values, setValues] = useState<CreateFlightInput>({
    flightNumber: initial?.flightNumber ?? "",
    departureAirportId: initial?.departureAirportId ?? "",
    arrivalAirportId: initial?.arrivalAirportId ?? "",
    departureLocalInput: initial?.departureLocalInput ?? "",
    arrivalLocalInput: initial?.arrivalLocalInput ?? "",
  });
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<AirlineErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  const zoneOf = (airportId: string) =>
    props.airports.find((airport) => airport.id === airportId)?.timeZone;

  function update(change: Partial<CreateFlightInput>) {
    setValues((current) => ({ ...current, ...change }));
    setProblems((current) => {
      const next = { ...current };
      for (const key of Object.keys(change)) delete next[key as FieldName];
      return next;
    });
  }

  function validate(): Partial<Record<FieldName, Problem>> {
    const found: Partial<Record<FieldName, Problem>> = {};
    const required = (field: FieldName) => {
      if (!values[field].trim()) found[field] = { kind: "local", key: "required" };
    };
    if (props.mode === "create") {
      required("flightNumber");
      const number = values.flightNumber.trim().toUpperCase().replace(/\s+/g, "");
      if (number && !FLIGHT_NUMBER.test(number))
        found.flightNumber = { kind: "local", key: "flightNumber" };
    }
    required("departureAirportId");
    required("arrivalAirportId");
    required("departureLocalInput");
    required("arrivalLocalInput");
    if (
      values.departureAirportId &&
      values.departureAirportId === values.arrivalAirportId &&
      !found.arrivalAirportId
    ) {
      found.arrivalAirportId = { kind: "local", key: "sameAirports" };
    }
    return found;
  }

  /** What the edit sends: changed fields, plus the local time of a changed airport. */
  function changes(flight: Flight): UpdateFlightInput {
    const result: UpdateFlightInput = {};
    const departureAirportChanged = values.departureAirportId !== flight.departureAirportId;
    const arrivalAirportChanged = values.arrivalAirportId !== flight.arrivalAirportId;
    if (departureAirportChanged) result.departureAirportId = values.departureAirportId;
    if (arrivalAirportChanged) result.arrivalAirportId = values.arrivalAirportId;
    if (departureAirportChanged || values.departureLocalInput !== flight.departureLocalInput)
      result.departureLocalInput = values.departureLocalInput;
    if (arrivalAirportChanged || values.arrivalLocalInput !== flight.arrivalLocalInput)
      result.arrivalLocalInput = values.arrivalLocalInput;
    return result;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    let request: Promise<Flight>;
    if (props.mode === "create") {
      request = createFlight({
        ...values,
        flightNumber: values.flightNumber.trim().toUpperCase().replace(/\s+/g, ""),
      });
    } else {
      const body = changes(props.flight);
      if (Object.keys(body).length === 0) {
        toast(t("nothingChanged"));
        return;
      }
      request = updateFlight(props.flight.id, body);
    }

    setPending(true);
    try {
      const saved = await request;
      const timesChanged =
        props.mode === "edit" &&
        (saved.departureAtUtc !== props.flight.departureAtUtc ||
          saved.arrivalAtUtc !== props.flight.arrivalAtUtc);
      toast.success(
        props.mode === "create" ? t("created") : timesChanged ? t("savedNotified") : t("saved"),
      );
      props.onSaved(saved);
    } catch (error) {
      const code = errorCodeOf(error);
      const named =
        error instanceof ApiError
          ? error.fieldErrors
              .map((item) => item.field)
              .filter((field): field is FieldName => field in values)
          : [];
      const fields = named.length > 0 ? named : FIELD_OF_CODE[code] ? [FIELD_OF_CODE[code]] : [];
      if (code === "FLIGHT_ALREADY_EXISTS") {
        fields.push(props.mode === "create" ? "flightNumber" : "departureLocalInput");
      }
      if (fields.length > 0) {
        setProblems(Object.fromEntries(fields.map((field) => [field, { kind: "server", code }])));
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  function messageOf(problem: Problem) {
    return problem.kind === "local" ? t(`problems.${problem.key}`) : tErrors(problem.code);
  }

  function invalid(field: FieldName) {
    return problems[field]
      ? { "aria-invalid": true as const, "aria-describedby": `flight-${field}-error` }
      : {};
  }

  function errorOf(field: FieldName) {
    const problem = problems[field];
    return problem ? (
      <FieldError id={`flight-${field}-error`}>{messageOf(problem)}</FieldError>
    ) : null;
  }

  const airportOptions = props.airports.map((airport) => (
    <SelectItem key={airport.id} value={airport.id}>
      <span dir="ltr" className="font-mono font-medium">
        {airport.id}
      </span>
      <span className="truncate text-muted-foreground">{airport.name}</span>
    </SelectItem>
  ));

  function airportField(field: "departureAirportId" | "arrivalAirportId", label: string) {
    return (
      <Field data-invalid={problems[field] ? true : undefined}>
        <FieldLabel htmlFor={`flight-${field}`}>{label}</FieldLabel>
        <Select
          value={values[field]}
          disabled={pending || locked}
          onValueChange={(value) => update({ [field]: value })}
        >
          <SelectTrigger
            id={`flight-${field}`}
            className="w-full data-[size=default]:h-10"
            {...invalid(field)}
          >
            <SelectValue placeholder={t("chooseAirport")} />
          </SelectTrigger>
          <SelectContent>{airportOptions}</SelectContent>
        </Select>
        {errorOf(field)}
      </Field>
    );
  }

  function timeField(
    field: "departureLocalInput" | "arrivalLocalInput",
    airportId: string,
    label: string,
  ) {
    const zone = zoneOf(airportId);
    return (
      <Field data-invalid={problems[field] ? true : undefined}>
        <FieldLabel htmlFor={`flight-${field}`}>{label}</FieldLabel>
        <Input
          id={`flight-${field}`}
          type="datetime-local"
          dir="ltr"
          value={values[field]}
          disabled={pending}
          className="h-10 font-mono dark:scheme-dark"
          onChange={(event) => update({ [field]: event.target.value.slice(0, 16) })}
          {...invalid(field)}
        />
        <FieldDescription>
          {airportId && zone
            ? t("localClockOf", { airport: airportId, zone })
            : t("localClockHint")}
        </FieldDescription>
        {errorOf(field)}
      </Field>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-label={t("label")}>
      {props.mode === "create" ? (
        <Field data-invalid={problems.flightNumber ? true : undefined} className="max-w-xs">
          <FieldLabel htmlFor="flight-flightNumber">{t("flightNumber")}</FieldLabel>
          <Input
            id="flight-flightNumber"
            dir="ltr"
            value={values.flightNumber}
            maxLength={12}
            disabled={pending}
            className="font-mono uppercase"
            onChange={(event) => update({ flightNumber: event.target.value })}
            {...invalid("flightNumber")}
          />
          <FieldDescription>{t("flightNumberHint")}</FieldDescription>
          {errorOf("flightNumber")}
        </Field>
      ) : null}

      {locked ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("airportsLocked")}
        </p>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        {airportField("departureAirportId", t("from"))}
        {airportField("arrivalAirportId", t("to"))}
        {timeField("departureLocalInput", values.departureAirportId, t("departure"))}
        {timeField("arrivalLocalInput", values.arrivalAirportId, t("arrival"))}
      </div>

      {props.mode === "edit" ? (
        <p className="text-sm text-muted-foreground">{t("notifyRule")}</p>
      ) : null}

      {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
          {props.mode === "create" ? t("create") : t("save")}
        </Button>
      </div>
    </form>
  );
}
