"use client";

// FLT-04, FLT-05: add a cabin to a flight, or change its seats, price and free baggage.
// Each category (Economy, Premium Economy, Business, First) at most once per flight; seats a
// whole number > 0 and never below the seats already booked or held; price > 0 (USD).
// A price change does not touch existing bookings: they keep their own price.

import { useState, type FormEvent } from "react";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { addCabin, updateCabin } from "../lib/queries";
import type { CabinCategory, CabinInventory, Flight, UpdateCabinInput } from "../lib/types";
import { FormAlert } from "./states";

const MAX_PRICE = 1_000_000;
const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;
const ONE_DECIMAL = /^\d+(\.\d)?$/;

type FieldName = "category" | "totalSeats" | "price" | "freeBaggageCount" | "maxBagWeightKg";
type Problem =
  | { kind: "local"; key: "required" | "seats" | "seatsBelow" | "price" | "bags" | "weight" }
  | { kind: "server"; code: AirlineErrorCode };

type CabinDialogProps = {
  flight: Flight;
  /** The cabin to edit; leave out to add one. */
  cabin?: CabinInventory;
  /** Categories the flight does not have yet (for adding). */
  freeCategories: CabinCategory[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (flight: Flight) => void;
};

export function CabinDialog(props: CabinDialogProps) {
  const t = useTranslations("Airline.cabinDialog");
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{props.cabin ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so every opening starts from the saved values. */}
        {props.open ? <CabinForm {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function CabinForm({ flight, cabin, freeCategories, onOpenChange, onSaved }: CabinDialogProps) {
  const t = useTranslations("Airline.cabinDialog");
  const tCabins = useTranslations("Flights.cabins");
  const tErrors = useTranslations("Airline.errors");
  const inUse = cabin ? cabin.bookedSeats + cabin.heldSeats : 0;

  const [values, setValues] = useState({
    category: cabin?.category ?? freeCategories[0] ?? "",
    totalSeats: cabin ? String(cabin.totalSeats) : "",
    price: cabin?.price ?? "",
    freeBaggageCount: cabin ? String(cabin.freeBaggageCount) : "1",
    maxBagWeightKg: cabin ? String(cabin.maxBagWeightKg) : "23",
  });
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<AirlineErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function validate() {
    const found: Partial<Record<FieldName, Problem>> = {};
    const local = (key: Extract<Problem, { kind: "local" }>["key"]): Problem => ({
      kind: "local",
      key,
    });
    if (!values.category) found.category = local("required");
    const seats = Number(values.totalSeats);
    if (!values.totalSeats.trim()) found.totalSeats = local("required");
    else if (!Number.isInteger(seats) || seats < 1) found.totalSeats = local("seats");
    else if (seats < inUse) found.totalSeats = local("seatsBelow");
    const price = Number(values.price);
    if (!values.price.trim()) found.price = local("required");
    else if (!TWO_DECIMALS.test(values.price.trim()) || price <= 0 || price > MAX_PRICE)
      found.price = local("price");
    const bags = Number(values.freeBaggageCount);
    if (!values.freeBaggageCount.trim() || !Number.isInteger(bags) || bags < 0)
      found.freeBaggageCount = local("bags");
    const weight = Number(values.maxBagWeightKg);
    if (!ONE_DECIMAL.test(values.maxBagWeightKg.trim()) || weight < 0.1)
      found.maxBagWeightKg = local("weight");
    return { found, seats, price, bags, weight };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const { found, seats, price, bags, weight } = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    let request: Promise<Flight>;
    if (cabin) {
      const body: UpdateCabinInput = {};
      if (seats !== cabin.totalSeats) body.totalSeats = seats;
      if (price !== Number(cabin.price)) body.price = price;
      if (bags !== cabin.freeBaggageCount) body.freeBaggageCount = bags;
      if (weight !== cabin.maxBagWeightKg) body.maxBagWeightKg = weight;
      if (Object.keys(body).length === 0) {
        toast(t("nothingChanged"));
        return;
      }
      request = updateCabin(flight.id, cabin.category, body);
    } else {
      request = addCabin(flight.id, {
        category: values.category as CabinCategory,
        totalSeats: seats,
        price,
        freeBaggageCount: bags,
        maxBagWeightKg: weight,
      });
    }

    setPending(true);
    try {
      const saved = await request;
      toast.success(cabin ? t("saved") : t("added"));
      onSaved(saved);
      onOpenChange(false);
    } catch (error) {
      const code = errorCodeOf(error);
      const fields =
        error instanceof ApiError
          ? error.fieldErrors
              .map((item) => item.field)
              .filter((field): field is FieldName => field in values)
          : [];
      if (code === "SEATS_BELOW_BOOKED") fields.push("totalSeats");
      if (code === "CABIN_ALREADY_EXISTS") fields.push("category");
      if (fields.length > 0) {
        setProblems(Object.fromEntries(fields.map((field) => [field, { kind: "server", code }])));
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  const message = (problem: Problem) =>
    problem.kind === "local" ? t(`problems.${problem.key}`, { inUse }) : tErrors(problem.code);
  const invalid = (field: FieldName) =>
    problems[field] ? { "aria-invalid": true as const, "aria-describedby": `cabin-${field}-error` } : {};
  const errorOf = (field: FieldName) => {
    const problem = problems[field];
    return problem ? <FieldError id={`cabin-${field}-error`}>{message(problem)}</FieldError> : null;
  };

  function numberField(field: Exclude<FieldName, "category">, label: string, hint?: string) {
    return (
      <Field data-invalid={problems[field] ? true : undefined}>
        <FieldLabel htmlFor={`cabin-${field}`}>{label}</FieldLabel>
        <Input
          id={`cabin-${field}`}
          dir="ltr"
          inputMode="decimal"
          value={values[field]}
          disabled={pending}
          className="font-mono"
          onChange={(event) => update(field, event.target.value)}
          {...invalid(field)}
        />
        {hint ? <FieldDescription>{hint}</FieldDescription> : null}
        {errorOf(field)}
      </Field>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      <Field data-invalid={problems.category ? true : undefined}>
        <FieldLabel htmlFor="cabin-category">{t("category")}</FieldLabel>
        <Select
          value={values.category}
          disabled={pending || Boolean(cabin)}
          onValueChange={(value) => update("category", value)}
        >
          <SelectTrigger id="cabin-category" className="w-full" {...invalid("category")}>
            <SelectValue placeholder={t("chooseCategory")} />
          </SelectTrigger>
          <SelectContent>
            {(cabin ? [cabin.category] : freeCategories).map((category) => (
              <SelectItem key={category} value={category}>
                {tCabins(category)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errorOf("category")}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        {numberField(
          "totalSeats",
          t("totalSeats"),
          inUse > 0 ? t("seatsInUse", { inUse }) : undefined,
        )}
        {numberField("price", t("price"), cabin ? t("priceRule") : undefined)}
        {numberField("freeBaggageCount", t("freeBags"))}
        {numberField("maxBagWeightKg", t("bagWeight"), t("bagWeightHint"))}
      </div>
      {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
          {cabin ? t("save") : t("add")}
        </Button>
      </DialogFooter>
    </form>
  );
}
