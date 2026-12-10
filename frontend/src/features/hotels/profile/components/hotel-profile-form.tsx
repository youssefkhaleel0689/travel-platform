"use client";

// HTL-01: the hotel profile form, one component for two contexts: an admin creates a hotel
// (mode "create"), the hotel's assigned moderator edits it (mode "edit"). Fields: name,
// address, country and city (seeded, GEN-12), description, star class, amenities and, in
// edit mode, photos (GEN-08). The checks here are for usability only (GEN-13); the backend
// decides, and its errors are translated by code (GEN-02).

import { useState, type FormEvent } from "react";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { errorCodeOf, rejectedFields, type HotelProfileErrorCode } from "../lib/errors";
import { createHotel, updateHotel } from "../lib/queries";
import { useReferenceData } from "../lib/reference-data";
import {
  HOTEL_LIMITS,
  STAR_CLASSES,
  type Hotel,
  type HotelInput,
  type HotelUpdate,
} from "../lib/types";
import { AmenitiesField } from "./amenities-field";
import { HotelPhotosField } from "./hotel-photos-field";
import { FormAlert } from "./states";

type FieldName =
  "name" | "address" | "countryId" | "cityId" | "description" | "starClass" | "amenities";

const FIELD_NAMES: readonly FieldName[] = [
  "name",
  "address",
  "countryId",
  "cityId",
  "description",
  "starClass",
  "amenities",
];

type Problem = "required" | "tooLong" | "unknownReference" | "mismatch" | "rejected";

type Values = {
  name: string;
  address: string;
  countryId: string;
  cityId: string;
  description: string;
  /** "" until chosen; Radix Select holds strings. */
  starClass: string;
  amenities: string[];
};

type HotelProfileFormProps =
  | { mode: "create"; onSaved: (hotel: Hotel) => void; disabled?: boolean }
  | {
      mode: "edit";
      hotel: Hotel;
      /** After "Save changes": the hotel as the backend stored it. */
      onSaved: (hotel: Hotel) => void;
      /** After each photo upload or removal, which apply at once (no "Save" needed). */
      onPhotosChange: (hotel: Hotel) => void;
      disabled?: boolean;
    };

function initialValues(hotel: Hotel | null): Values {
  return {
    name: hotel?.name ?? "",
    address: hotel?.address ?? "",
    countryId: hotel?.countryId ?? "",
    cityId: hotel?.cityId ?? "",
    description: hotel?.description ?? "",
    starClass: hotel ? String(hotel.starClass) : "",
    amenities: hotel?.amenities ?? [],
  };
}

/** Only what changed: the backend keeps every field that is not sent. */
function changesOf(input: HotelInput, hotel: Hotel): HotelUpdate {
  const changes: HotelUpdate = {};
  if (input.name !== hotel.name) changes.name = input.name;
  if (input.address !== hotel.address) changes.address = input.address;
  if (input.countryId !== hotel.countryId) changes.countryId = input.countryId;
  if (input.cityId !== hotel.cityId) changes.cityId = input.cityId;
  if ((input.description ?? "") !== hotel.description) changes.description = input.description;
  if (input.starClass !== hotel.starClass) changes.starClass = input.starClass;
  const amenities = input.amenities ?? [];
  if (amenities.join("\n") !== hotel.amenities.join("\n")) changes.amenities = amenities;
  return changes;
}

export function HotelProfileForm(props: HotelProfileFormProps) {
  const t = useTranslations("HotelProfile.form");
  const tErrors = useTranslations("HotelProfile.errors");
  const reference = useReferenceData();
  const hotel = props.mode === "edit" ? props.hotel : null;

  const [values, setValues] = useState<Values>(() => initialValues(hotel));
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<HotelProfileErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  const data = reference.state.kind === "loaded" ? reference.state.data : null;
  const citiesOfCountry = data?.cities.filter((city) => city.countryId === values.countryId) ?? [];

  function update<K extends keyof Values>(field: K, value: Values[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function onCountryChange(countryId: string) {
    setValues((current) => {
      // A city of the old country no longer fits: the backend would answer CITY_COUNTRY_MISMATCH.
      const keepCity = data?.cities.some(
        (city) => city.id === current.cityId && city.countryId === countryId,
      );
      return { ...current, countryId, cityId: keepCity ? current.cityId : "" };
    });
    setProblems((current) => ({ ...current, countryId: undefined, cityId: undefined }));
  }

  function validate(): Partial<Record<FieldName, Problem>> {
    const found: Partial<Record<FieldName, Problem>> = {};
    const name = values.name.trim();
    if (!name) found.name = "required";
    else if (name.length > HOTEL_LIMITS.nameMax) found.name = "tooLong";
    const address = values.address.trim();
    if (!address) found.address = "required";
    else if (address.length > HOTEL_LIMITS.addressMax) found.address = "tooLong";
    if (!values.countryId) found.countryId = "required";
    if (!values.cityId) found.cityId = "required";
    if (values.description.trim().length > HOTEL_LIMITS.descriptionMax) {
      found.description = "tooLong";
    }
    if (!values.starClass) found.starClass = "required";
    return found;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    const input: HotelInput = {
      name: values.name.trim(),
      address: values.address.trim(),
      countryId: values.countryId,
      cityId: values.cityId,
      description: values.description.trim(),
      starClass: Number(values.starClass),
      amenities: values.amenities,
    };

    let changes: HotelUpdate = input;
    if (props.mode === "edit") {
      changes = changesOf(input, props.hotel);
      if (Object.keys(changes).length === 0) {
        toast(t("nothingChanged"));
        return;
      }
    }

    setPending(true);
    try {
      const saved =
        props.mode === "create"
          ? await createHotel(input)
          : await updateHotel(props.hotel.id, changes);
      toast.success(props.mode === "create" ? t("created") : t("saved"));
      props.onSaved(saved);
    } catch (error) {
      const code = errorCodeOf(error);
      const fields = rejectedFields(error).filter((field): field is FieldName =>
        (FIELD_NAMES as readonly string[]).includes(field),
      );
      if (fields.length > 0) {
        const problem: Problem =
          code === "CITY_COUNTRY_MISMATCH"
            ? "mismatch"
            : code === "INVALID_REFERENCE"
              ? "unknownReference"
              : "rejected";
        setProblems(Object.fromEntries(fields.map((field) => [field, problem])));
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  function invalidProps(field: FieldName) {
    return problems[field]
      ? { "aria-invalid": true as const, "aria-describedby": `hotel-${field}-error` }
      : {};
  }

  function errorOf(field: FieldName, max?: number) {
    const problem = problems[field];
    return problem ? (
      <FieldError id={`hotel-${field}-error`}>
        {t(`problems.${problem}`, { max: max ?? 0 })}
      </FieldError>
    ) : null;
  }

  const disabled = props.disabled || pending;
  const referenceReady = data !== null;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-8" aria-label={t("label")}>
      <FieldSet>
        <FieldLegend>{t("sections.details")}</FieldLegend>
        <div className="flex flex-col gap-6">
          <Field data-invalid={problems.name ? true : undefined}>
            <FieldLabel htmlFor="hotel-name">{t("name")}</FieldLabel>
            <Input
              id="hotel-name"
              dir="auto"
              className="h-10"
              value={values.name}
              maxLength={HOTEL_LIMITS.nameMax}
              autoComplete="organization"
              disabled={disabled}
              onChange={(event) => update("name", event.target.value)}
              {...invalidProps("name")}
            />
            {errorOf("name", HOTEL_LIMITS.nameMax)}
          </Field>

          <Field data-invalid={problems.starClass ? true : undefined}>
            <FieldLabel htmlFor="hotel-star-class">{t("starClass")}</FieldLabel>
            <Select
              value={values.starClass}
              disabled={disabled}
              onValueChange={(starClass) => update("starClass", starClass)}
            >
              <SelectTrigger
                id="hotel-star-class"
                className="w-full data-[size=default]:h-10 sm:w-60"
                {...invalidProps("starClass")}
              >
                <SelectValue placeholder={t("chooseStarClass")} />
              </SelectTrigger>
              <SelectContent>
                {STAR_CLASSES.map((stars) => (
                  <SelectItem key={stars} value={String(stars)}>
                    {t("stars", { count: stars })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errorOf("starClass")}
          </Field>

          <Field data-invalid={problems.description ? true : undefined}>
            <FieldLabel htmlFor="hotel-description">{t("description")}</FieldLabel>
            <Textarea
              id="hotel-description"
              dir="auto"
              value={values.description}
              rows={5}
              maxLength={HOTEL_LIMITS.descriptionMax}
              disabled={disabled}
              onChange={(event) => update("description", event.target.value)}
              {...invalidProps("description")}
            />
            <FieldDescription>
              {t("descriptionHint", {
                count: values.description.length,
                max: HOTEL_LIMITS.descriptionMax,
              })}
            </FieldDescription>
            {errorOf("description", HOTEL_LIMITS.descriptionMax)}
          </Field>
        </div>
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t("sections.location")}</FieldLegend>
        <div className="flex flex-col gap-6">
          <Field data-invalid={problems.address ? true : undefined}>
            <FieldLabel htmlFor="hotel-address">{t("address")}</FieldLabel>
            <Input
              id="hotel-address"
              dir="auto"
              className="h-10"
              value={values.address}
              maxLength={HOTEL_LIMITS.addressMax}
              autoComplete="street-address"
              disabled={disabled}
              onChange={(event) => update("address", event.target.value)}
              {...invalidProps("address")}
            />
            {errorOf("address", HOTEL_LIMITS.addressMax)}
          </Field>

          {reference.state.kind === "error" ? (
            <div className="flex flex-wrap items-center gap-3">
              <FormAlert>{tErrors(errorCodeOf(reference.state.error))}</FormAlert>
              <Button type="button" variant="outline" size="sm" onClick={reference.retry}>
                {t("retryReference")}
              </Button>
            </div>
          ) : null}

          <div className="grid gap-6 sm:grid-cols-2">
            <Field data-invalid={problems.countryId ? true : undefined}>
              <FieldLabel htmlFor="hotel-country">{t("country")}</FieldLabel>
              {referenceReady ? (
                <Select
                  value={values.countryId}
                  disabled={disabled}
                  onValueChange={onCountryChange}
                >
                  <SelectTrigger
                    id="hotel-country"
                    className="w-full data-[size=default]:h-10"
                    {...invalidProps("countryId")}
                  >
                    <SelectValue placeholder={t("chooseCountry")} />
                  </SelectTrigger>
                  <SelectContent>
                    {data.countries.map((country) => (
                      <SelectItem key={country.id} value={country.id}>
                        <bdi>{country.name}</bdi>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Skeleton className="h-10 w-full rounded-lg" />
              )}
              {errorOf("countryId")}
            </Field>

            <Field data-invalid={problems.cityId ? true : undefined}>
              <FieldLabel htmlFor="hotel-city">{t("city")}</FieldLabel>
              {referenceReady ? (
                <Select
                  value={values.cityId}
                  disabled={disabled || !values.countryId}
                  onValueChange={(cityId) => update("cityId", cityId)}
                >
                  <SelectTrigger
                    id="hotel-city"
                    className="w-full data-[size=default]:h-10"
                    {...invalidProps("cityId")}
                  >
                    <SelectValue
                      placeholder={values.countryId ? t("chooseCity") : t("chooseCountryFirst")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {citiesOfCountry.map((city) => (
                      <SelectItem key={city.id} value={city.id}>
                        <bdi>{city.name}</bdi>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Skeleton className="h-10 w-full rounded-lg" />
              )}
              {referenceReady && values.countryId && citiesOfCountry.length === 0 ? (
                <FieldDescription>{t("noCities")}</FieldDescription>
              ) : null}
              {errorOf("cityId")}
            </Field>
          </div>
        </div>
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t("amenities")}</FieldLegend>
        <Field data-invalid={problems.amenities ? true : undefined}>
          <FieldLabel htmlFor="hotel-amenity" className="sr-only">
            {t("amenityLabel")}
          </FieldLabel>
          <AmenitiesField
            id="hotel-amenity"
            value={values.amenities}
            disabled={disabled}
            onChange={(amenities) => update("amenities", amenities)}
            error={problems.amenities ? t(`problems.${problems.amenities}`, { max: 0 }) : null}
          />
        </Field>
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t("photos")}</FieldLegend>
        {props.mode === "edit" ? (
          <HotelPhotosField
            hotel={props.hotel}
            disabled={props.disabled}
            onChange={props.onPhotosChange}
          />
        ) : (
          <FieldDescription>{t("photosCreateHint")}</FieldDescription>
        )}
      </FieldSet>

      {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}

      <div>
        <Button type="submit" disabled={disabled || !referenceReady}>
          {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
          {props.mode === "create" ? t("create") : t("save")}
        </Button>
      </div>
    </form>
  );
}
