"use client";

// ITN-05 / ITN-07: add a day (a seeded city and optional notes; its date follows from the
// start date and its position) or edit one. At most 60 days per itinerary.

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorCodeOf, invalidFields, type ItineraryErrorCode } from "../lib/errors";
import { addDay, updateDay } from "../lib/queries";
import { MAX_NOTES, type ItineraryDay } from "../lib/types";
import { FormDialog, FormDialogFooter } from "./bits";
import { usePlanner, useTripCities } from "./planner-context";

type DayFormDialogProps = {
  trigger: React.ReactElement;
  /** The day to edit; omit to add a new day at the end. */
  day?: ItineraryDay;
};

export function DayFormDialog({ trigger, day }: DayFormDialogProps) {
  const t = useTranslations("Itineraries.dayForm");
  return (
    <FormDialog
      trigger={trigger}
      title={day ? t("editTitle", { number: day.dayNumber }) : t("addTitle")}
      description={t("description")}
    >
      {(close) => <DayForm day={day} onDone={close} />}
    </FormDialog>
  );
}

function DayForm({ day, onDone }: { day?: ItineraryDay; onDone: () => void }) {
  const t = useTranslations("Itineraries.dayForm");
  const tErrors = useTranslations("Itineraries.errors");
  const { itinerary, apply } = usePlanner();
  const cities = useTripCities();
  const lastCity = itinerary.days.at(-1)?.city;
  const [city, setCity] = useState(day?.city ?? lastCity ?? cities[0]?.id ?? "");
  const [notes, setNotes] = useState(day?.notes ?? "");
  const [invalid, setInvalid] = useState<string[]>([]);
  const [formError, setFormError] = useState<ItineraryErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = [...(city ? [] : ["city"]), ...(notes.length > MAX_NOTES ? ["notes"] : [])];
    setInvalid(found);
    setFormError(null);
    if (found.length > 0) return;

    setPending(true);
    try {
      const next = day
        ? await updateDay(itinerary.id, day.id, { city, notes: notes.trim() })
        : await addDay(itinerary.id, { city, ...(notes.trim() ? { notes: notes.trim() } : {}) });
      apply(next);
      toast.success(day ? t("saved") : t("added"));
      onDone();
    } catch (error) {
      const code = errorCodeOf(error);
      setInvalid([...invalidFields(error), ...(code === "UNKNOWN_CITY" ? ["city"] : [])]);
      setFormError(code);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={invalid.includes("city") || undefined}>
          <FieldLabel htmlFor="day-city">{t("city")}</FieldLabel>
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger
              id="day-city"
              className="w-full"
              aria-invalid={invalid.includes("city") || undefined}
            >
              <SelectValue placeholder={t("cityPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {cities.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {invalid.includes("city") ? <FieldError>{t("cityError")}</FieldError> : null}
        </Field>
        <Field data-invalid={invalid.includes("notes") || undefined}>
          <FieldLabel htmlFor="day-notes">{t("notes")}</FieldLabel>
          <Textarea
            id="day-notes"
            value={notes}
            maxLength={MAX_NOTES}
            rows={4}
            onChange={(event) => setNotes(event.target.value)}
            aria-invalid={invalid.includes("notes") || undefined}
          />
          <FieldDescription>
            <span dir="ltr" className="font-mono tabular-nums">
              {notes.length}/{MAX_NOTES}
            </span>
          </FieldDescription>
          {invalid.includes("notes") ? (
            <FieldError>{t("notesError", { max: MAX_NOTES })}</FieldError>
          ) : null}
        </Field>
      </FieldGroup>
      {formError ? <FieldError>{tErrors(formError)}</FieldError> : null}
      <FormDialogFooter pending={pending} submitLabel={day ? t("save") : t("add")} />
    </form>
  );
}
