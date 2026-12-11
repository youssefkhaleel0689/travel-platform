"use client";

// Profile (ACC-09): the account's email, role, status, managed airline or hotel (moderators)
// and registration date, and a form for
// name, phone and preferred currency. Only what changed is sent; clearing phone or currency
// sends null. The preferred currency applies to itinerary budgets only (PAY-04): bookings,
// payments and refunds stay in USD.

import { useEffect, useState, type FormEvent } from "react";
import { Loader2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { DataLabel } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCurrencies, updateProfile, type Profile, type ProfileChanges } from "../lib/api";
import { errorCodeOf, rejectedFields, type AccountErrorCode } from "../lib/errors";
import { NAME_MAX, isValidPhone, normalizePhone } from "../lib/validation";
import { AccountShell, FormAlert } from "./account-shell";
import { ManagedProvider } from "./managed-provider";

/** Select has no empty value, so "no preferred currency" gets its own. */
const NO_CURRENCY = "none";

export function ProfilePage() {
  return (
    <AccountShell tab="profile">
      {(profile, setProfile) => (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <AccountSummary profile={profile} />
          <ProfileForm profile={profile} onSaved={setProfile} />
        </div>
      )}
    </AccountShell>
  );
}

function AccountSummary({ profile }: { profile: Profile }) {
  const t = useTranslations("Account.summary");
  const locale = useLocale();
  const registered = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    numberingSystem: "latn",
  }).format(new Date(profile.createdAt));

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <bdi className="break-words">{profile.name}</bdi>
        </CardTitle>
        <CardDescription>
          <span dir="ltr" className="break-all">{profile.email}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <DataLabel>{t("role")}</DataLabel>
          <p>{t(`roles.${profile.role}`)}</p>
        </div>
        <div>
          <DataLabel>{t("status")}</DataLabel>
          <p>{t(`statuses.${profile.status}`)}</p>
        </div>
        <ManagedProvider profile={profile} />
        <div>
          <DataLabel>{t("registered")}</DataLabel>
          <p>
            <time dateTime={profile.createdAt}>{registered}</time>
          </p>
        </div>
        <p className="text-sm text-muted-foreground">{t("emailHint")}</p>
      </CardContent>
    </Card>
  );
}

type FieldName = "name" | "phone" | "preferredCurrency";
type Problem = "required" | "tooLong" | "phoneFormat" | "rejected" | "unsupportedCurrency";

type ProfileFormProps = {
  profile: Profile;
  onSaved: (profile: Profile) => void;
};

function ProfileForm({ profile, onSaved }: ProfileFormProps) {
  const t = useTranslations("Account.profileForm");
  const tErrors = useTranslations("Account.errors");
  const [currencies, setCurrencies] = useState<string[] | null>(null);
  const [values, setValues] = useState({
    name: profile.name,
    phone: profile.phone ?? "",
    preferredCurrency: profile.preferredCurrency ?? NO_CURRENCY,
  });
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<AccountErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrencies()
      .then((codes) => {
        if (active) setCurrencies(codes);
      })
      .catch((error: unknown) => {
        if (!active) return;
        // Without the list the current choice stays selectable, so the rest still saves.
        setCurrencies([]);
        setFormError(errorCodeOf(error));
      });
    return () => {
      active = false;
    };
  }, []);

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function validate(): Partial<Record<FieldName, Problem>> {
    const found: Partial<Record<FieldName, Problem>> = {};
    const name = values.name.trim();
    if (!name) found.name = "required";
    else if (name.length > NAME_MAX) found.name = "tooLong";
    const phone = normalizePhone(values.phone);
    if (phone && !isValidPhone(phone)) found.phone = "phoneFormat";
    return found;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    const name = values.name.trim();
    const phone = normalizePhone(values.phone) || null;
    const preferredCurrency =
      values.preferredCurrency === NO_CURRENCY ? null : values.preferredCurrency;

    // Only what changed: PATCH /api/users/me also rejects fields it does not accept.
    const changes: ProfileChanges = {};
    if (name !== profile.name) changes.name = name;
    if (phone !== profile.phone) changes.phone = phone;
    if (preferredCurrency !== profile.preferredCurrency) {
      changes.preferredCurrency = preferredCurrency;
    }
    if (Object.keys(changes).length === 0) {
      toast(t("nothingChanged"));
      return;
    }

    setPending(true);
    try {
      const saved = await updateProfile(changes);
      toast.success(t("saved"));
      setValues({
        name: saved.name,
        phone: saved.phone ?? "",
        preferredCurrency: saved.preferredCurrency ?? NO_CURRENCY,
      });
      onSaved(saved);
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === "UNSUPPORTED_CURRENCY") {
        setProblems({ preferredCurrency: "unsupportedCurrency" });
        return;
      }
      const fields = rejectedFields(error).filter((field): field is FieldName =>
        ["name", "phone", "preferredCurrency"].includes(field),
      );
      if (fields.length > 0) {
        setProblems(Object.fromEntries(fields.map((field) => [field, "rejected"])));
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  function invalid(field: FieldName) {
    return problems[field]
      ? { "aria-invalid": true as const, "aria-describedby": `profile-${field}-error` }
      : {};
  }

  function errorOf(field: FieldName) {
    const problem = problems[field];
    return problem ? (
      <FieldError id={`profile-${field}-error`}>{t(`problems.${problem}`)}</FieldError>
    ) : null;
  }

  // The saved currency stays in the list even if it is no longer seeded, so it is never
  // silently replaced.
  const currencyOptions = Array.from(
    new Set([...(currencies ?? []), ...(profile.preferredCurrency ? [profile.preferredCurrency] : [])]),
  ).sort();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-label={t("title")}>
          <Field data-invalid={problems.name ? true : undefined}>
            <FieldLabel htmlFor="profile-name">{t("name")}</FieldLabel>
            <Input
              id="profile-name"
              value={values.name}
              maxLength={NAME_MAX}
              autoComplete="name"
              disabled={pending}
              onChange={(event) => update("name", event.target.value)}
              {...invalid("name")}
            />
            {errorOf("name")}
          </Field>

          <Field data-invalid={problems.phone ? true : undefined}>
            <FieldLabel htmlFor="profile-phone">{t("phone")}</FieldLabel>
            <Input
              id="profile-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              value={values.phone}
              disabled={pending}
              className="font-mono"
              onChange={(event) => update("phone", event.target.value)}
              {...invalid("phone")}
            />
            <FieldDescription>{t("phoneHint")}</FieldDescription>
            {errorOf("phone")}
          </Field>

          <Field data-invalid={problems.preferredCurrency ? true : undefined}>
            <FieldLabel htmlFor="profile-currency">{t("currency")}</FieldLabel>
            <Select
              value={values.preferredCurrency}
              onValueChange={(value) => update("preferredCurrency", value)}
              disabled={pending || currencies === null}
            >
              <SelectTrigger
                id="profile-currency"
                className="w-full data-[size=default]:h-10"
                {...invalid("preferredCurrency")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CURRENCY}>{t("noCurrency")}</SelectItem>
                {currencyOptions.map((code) => (
                  <SelectItem key={code} value={code} className="font-mono">
                    {code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>{t("currencyHint")}</FieldDescription>
            {errorOf("preferredCurrency")}
          </Field>

          {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}

          <div>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
              {t("save")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
