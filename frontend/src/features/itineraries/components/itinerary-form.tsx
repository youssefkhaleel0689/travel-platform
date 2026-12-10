"use client";

// ITN-01: create an itinerary (title up to 100 characters, one or more seeded countries, a
// start date; private by default) or edit those details of an existing one.

import { useEffect, useState } from "react";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import {
  errorCodeOf,
  invalidFields,
  isNotFoundError,
  isSignInError,
  type ItineraryErrorCode,
} from "../lib/errors";
import { createItinerary, getItinerary, updateItinerary } from "../lib/queries";
import { useReferenceData } from "../lib/reference-data";
import { itineraryRoutes } from "../lib/routes";
import { MAX_TITLE, type Country } from "../lib/types";
import { ErrorState, NotFoundState, SignInPrompt } from "./state-panels";

type Values = { title: string; countries: string[]; startDate: string };
type FieldName = keyof Values;

const EMPTY: Values = { title: "", countries: [], startDate: "" };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validate(values: Values): FieldName[] {
  const invalid: FieldName[] = [];
  const title = values.title.trim();
  if (!title || title.length > MAX_TITLE) invalid.push("title");
  if (values.countries.length === 0) invalid.push("countries");
  if (!DATE.test(values.startDate)) invalid.push("startDate");
  return invalid;
}

type ItineraryFormProps = { mode: "create" } | { mode: "edit"; itineraryId: string };

export function ItineraryForm(props: ItineraryFormProps) {
  const reference = useReferenceData();
  const itineraryId = props.mode === "edit" ? props.itineraryId : null;
  const [initial, setInitial] = useState<
    | { kind: "loading" }
    | { kind: "ready"; values: Values }
    | { kind: "signedOut" }
    | { kind: "notFound" }
    | { kind: "error"; code: ItineraryErrorCode }
  >(itineraryId ? { kind: "loading" } : { kind: "ready", values: EMPTY });

  useEffect(() => {
    if (!itineraryId) return;
    let active = true;
    getItinerary(itineraryId)
      .then((itinerary) => {
        if (!active) return;
        setInitial({
          kind: "ready",
          values: {
            title: itinerary.title,
            countries: itinerary.countries,
            startDate: itinerary.startDate.slice(0, 10),
          },
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) setInitial({ kind: "signedOut" });
        else if (isNotFoundError(error)) setInitial({ kind: "notFound" });
        else setInitial({ kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [itineraryId]);

  const t = useTranslations("Itineraries");
  const returnTo = itineraryId ? itineraryRoutes.edit(itineraryId) : itineraryRoutes.create;

  if (initial.kind === "signedOut") return <SignInPrompt returnTo={returnTo} />;
  if (initial.kind === "notFound")
    return <NotFoundState backHref={itineraryRoutes.list} backLabel={t("common.backToList")} />;
  if (initial.kind === "error") return <ErrorState code={initial.code} />;
  if (reference.kind === "error") return <ErrorState code={errorCodeOf(reference.error)} />;
  if (initial.kind === "loading" || reference.kind === "loading") return <FormSkeleton />;

  return (
    <FormFields
      itineraryId={itineraryId}
      initial={initial.values}
      countries={reference.data.countries}
    />
  );
}

function FormFields({
  itineraryId,
  initial,
  countries,
}: {
  itineraryId: string | null;
  initial: Values;
  countries: Country[];
}) {
  const t = useTranslations("Itineraries.form");
  const tErrors = useTranslations("Itineraries.errors");
  const router = useRouter();
  const [values, setValues] = useState<Values>(initial);
  const [invalid, setInvalid] = useState<FieldName[]>([]);
  const [formError, setFormError] = useState<ItineraryErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  const isInvalid = (name: FieldName) => invalid.includes(name);

  function update<K extends FieldName>(name: K, value: Values[K]) {
    setValues((current) => ({ ...current, [name]: value }));
    setInvalid((current) => current.filter((item) => item !== name));
  }

  function toggleCountry(id: string, checked: boolean) {
    update(
      "countries",
      checked ? [...values.countries, id] : values.countries.filter((item) => item !== id),
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values);
    setInvalid(found);
    setFormError(null);
    if (found.length > 0) return;

    setPending(true);
    const input = {
      title: values.title.trim(),
      countries: values.countries,
      startDate: values.startDate,
    };
    try {
      const saved = itineraryId
        ? await updateItinerary(itineraryId, input)
        : await createItinerary(input);
      toast.success(itineraryId ? t("saved") : t("created"));
      router.push(itineraryRoutes.planner(saved.id));
    } catch (error) {
      const code = errorCodeOf(error);
      const fields = invalidFields(error).filter((name): name is FieldName =>
        ["title", "countries", "startDate"].includes(name),
      );
      if (code === "UNKNOWN_COUNTRY") fields.push("countries");
      setInvalid(fields);
      setFormError(code);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-2xl flex-col gap-8">
      <FieldGroup>
        <Field data-invalid={isInvalid("title") || undefined}>
          <FieldLabel htmlFor="itinerary-title">{t("title")}</FieldLabel>
          <Input
            id="itinerary-title"
            value={values.title}
            maxLength={MAX_TITLE}
            autoComplete="off"
            aria-invalid={isInvalid("title") || undefined}
            onChange={(event) => update("title", event.target.value)}
            placeholder={t("titlePlaceholder")}
          />
          <FieldDescription>
            <span dir="ltr" className="font-mono tabular-nums">
              {values.title.length}/{MAX_TITLE}
            </span>
          </FieldDescription>
          {isInvalid("title") ? <FieldError>{t("titleError", { max: MAX_TITLE })}</FieldError> : null}
        </Field>

        <FieldSet data-invalid={isInvalid("countries") || undefined}>
          <FieldLegend variant="label">{t("countries")}</FieldLegend>
          <FieldDescription>{t("countriesHint")}</FieldDescription>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {countries.map((country) => {
              const id = `country-${country.id}`;
              return (
                <Field key={country.id} orientation="horizontal">
                  <Checkbox
                    id={id}
                    checked={values.countries.includes(country.id)}
                    onCheckedChange={(checked) => toggleCountry(country.id, checked === true)}
                    aria-invalid={isInvalid("countries") || undefined}
                  />
                  <FieldLabel htmlFor={id} className="font-normal">
                    {country.name}
                  </FieldLabel>
                </Field>
              );
            })}
          </div>
          {isInvalid("countries") ? <FieldError>{t("countriesError")}</FieldError> : null}
        </FieldSet>

        <Field data-invalid={isInvalid("startDate") || undefined}>
          <FieldLabel htmlFor="itinerary-start">{t("startDate")}</FieldLabel>
          <Input
            id="itinerary-start"
            type="date"
            dir="ltr"
            value={values.startDate}
            aria-invalid={isInvalid("startDate") || undefined}
            onChange={(event) => update("startDate", event.target.value)}
            className="w-full font-mono sm:w-56"
          />
          <FieldDescription>{t("startDateHint")}</FieldDescription>
          {isInvalid("startDate") ? <FieldError>{t("startDateError")}</FieldError> : null}
        </Field>
      </FieldGroup>

      {formError ? <FieldError>{tErrors(formError)}</FieldError> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" shape="pill" disabled={pending} aria-busy={pending || undefined}>
          {pending ? (
            <Loader2Icon
              data-icon="inline-start"
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : null}
          {itineraryId ? t("save") : t("create")}
        </Button>
        <Button asChild variant="ghost" shape="pill">
          <Link href={itineraryId ? itineraryRoutes.planner(itineraryId) : itineraryRoutes.list}>
            {t("cancel")}
          </Link>
        </Button>
        <span role="status" className="sr-only">
          {pending ? t("saving") : null}
        </span>
      </div>
    </form>
  );
}

export function FormSkeleton() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Skeleton className="h-16 rounded-lg" />
      <Skeleton className="h-40 rounded-lg" />
      <Skeleton className="h-16 w-56 rounded-lg" />
    </div>
  );
}
