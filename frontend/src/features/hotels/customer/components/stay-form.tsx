"use client";

// The stay on the hotel details page, when the URL has none or an invalid one: check-in,
// check-out and guests. Submitting writes them to this page's URL, so the server loads the
// rooms free for that stay (HTL-15). Same rules and messages as the search form.

import { useState, useSyncExternalStore, useTransition } from "react";
import { Loader2Icon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import { hotelRoutes } from "../lib/routes";
import { MAX_GUESTS } from "../lib/search-params";
import {
  detailsQuery,
  stayDateErrors,
  type DetailsStay,
  type StayDateErrors,
} from "./details-query";

type FormField = "checkInDate" | "checkOutDate" | "guestCount";
type FormErrors = StayDateErrors & { guestCount?: "guestCount" };

/** Today in UTC ("YYYY-MM-DD"), the date the backend checks stays against. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function subscribeNothing() {
  return () => {};
}

/** Today, read only in the browser, so the HTML never depends on the clock. */
function useTodayUtc(): string | undefined {
  return useSyncExternalStore(subscribeNothing, todayUtc, () => undefined);
}

type FormState = { checkInDate: string; checkOutDate: string; guestCount: string };

function validate(form: FormState, today: string): FormErrors {
  const errors: FormErrors = stayDateErrors(form, today);
  const guests = form.guestCount.trim();
  if (!/^\d+$/.test(guests) || Number(guests) < 1 || Number(guests) > MAX_GUESTS) {
    errors.guestCount = "guestCount";
  }
  return errors;
}

type StayFormProps = {
  hotelId: string;
  /** The stay in the URL, possibly incomplete or invalid. */
  stay: DetailsStay;
  /** Problems the server found in the URL's stay, shown at once (dates in the past...). */
  initialErrors: StayDateErrors;
  reviewsPage: number;
  /** Focus check-in on mount, when the form was just opened by "Change dates". */
  autoFocus?: boolean;
};

export function StayForm({
  hotelId,
  stay,
  initialErrors,
  reviewsPage,
  autoFocus = false,
}: StayFormProps) {
  const t = useTranslations("Hotels");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>({
    checkInDate: stay.checkInDate,
    checkOutDate: stay.checkOutDate,
    guestCount: String(stay.guestCount),
  });
  const [errors, setErrors] = useState<FormErrors>(initialErrors);
  const today = useTodayUtc();

  function update(field: FormField, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems = validate(form, todayUtc());
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    const query = detailsQuery(
      {
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        guestCount: Number(form.guestCount),
        roomCount: stay.roomCount,
      },
      reviewsPage,
    );
    startTransition(() =>
      router.push({ pathname: hotelRoutes.details(hotelId), query }, { scroll: false }),
    );
  }

  function errorOf(field: FormField) {
    const problem = errors[field];
    return problem ? (
      <FieldError id={`hotel-stay-${field}-error`}>
        {t(`search.errors.${problem}`, { max: MAX_GUESTS })}
      </FieldError>
    ) : null;
  }

  function invalidProps(field: FormField) {
    return errors[field]
      ? { "aria-invalid": true, "aria-describedby": `hotel-stay-${field}-error` }
      : {};
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label={t("details.stayFormLabel")}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,8rem)_auto] lg:items-start"
    >
      <Field data-invalid={errors.checkInDate ? true : undefined}>
        <FieldLabel htmlFor="hotel-stay-check-in">{t("search.checkIn")}</FieldLabel>
        <Input
          id="hotel-stay-check-in"
          type="date"
          autoFocus={autoFocus}
          value={form.checkInDate}
          min={today}
          onChange={(event) => update("checkInDate", event.target.value)}
          className="h-10 font-mono dark:scheme-dark"
          {...invalidProps("checkInDate")}
        />
        {errorOf("checkInDate")}
      </Field>
      <Field data-invalid={errors.checkOutDate ? true : undefined}>
        <FieldLabel htmlFor="hotel-stay-check-out">{t("search.checkOut")}</FieldLabel>
        <Input
          id="hotel-stay-check-out"
          type="date"
          value={form.checkOutDate}
          min={form.checkInDate || today}
          onChange={(event) => update("checkOutDate", event.target.value)}
          className="h-10 font-mono dark:scheme-dark"
          {...invalidProps("checkOutDate")}
        />
        {errorOf("checkOutDate")}
      </Field>
      <Field data-invalid={errors.guestCount ? true : undefined}>
        <FieldLabel htmlFor="hotel-stay-guests">{t("search.guests")}</FieldLabel>
        <Input
          id="hotel-stay-guests"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_GUESTS}
          value={form.guestCount}
          onChange={(event) => update("guestCount", event.target.value)}
          className="h-10 font-mono"
          {...invalidProps("guestCount")}
        />
        {errorOf("guestCount")}
      </Field>
      <Button type="submit" disabled={pending} className="h-10 sm:col-span-2 lg:col-span-1 lg:mt-7">
        {pending ? (
          <Loader2Icon
            data-icon="inline-start"
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <SearchIcon data-icon="inline-start" aria-hidden="true" />
        )}
        {pending ? t("search.searching") : t("details.showRooms")}
      </Button>
    </form>
  );
}
