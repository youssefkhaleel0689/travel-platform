"use client";

// Create a moderator (ACC-13): name, email, role and the one airline or hotel it manages, with
// an optional temporary password (left empty, the backend generates one). The temporary
// password is shown once; the moderator must replace it at first sign-in (ACC-07a).
// The provider is picked by name from the admin lists of airlines and hotels (ProviderSelect).
// A link can still preselect one with ?role=…&providerId=….

import { useCallback, useState, type FormEvent } from "react";
import { Loader2Icon, UserPlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link } from "@/i18n/navigation";
import { MODERATOR_ROLES, createModerator, type ModeratorCreated, type ModeratorRole } from "../lib/api";
import {
  errorCodeOf,
  isForbidden,
  isSignInError,
  rejectedFields,
  type AdminAccountErrorCode,
} from "../lib/errors";
import { accountsHref, adminAccountRoutes, newModeratorHref } from "../lib/routes";
import { AccessState, FormAlert, TemporaryPasswordDialog } from "./admin-shared";
import { ProviderSelect } from "./provider-select";

type FieldName = "name" | "email" | "providerId" | "password";
type Problem =
  | "required"
  | "tooLong"
  | "emailFormat"
  | "taken"
  | "providerMissing"
  | "providerDeactivated"
  | "passwordRules"
  | "rejected";

const NAME_MAX = 100;
const EMAIL_MAX = 254;
// A light check only; the backend's own email rule decides.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type NewModeratorFormProps = {
  initialRole?: ModeratorRole;
  initialProviderId?: string;
};

export function NewModeratorForm({ initialRole, initialProviderId }: NewModeratorFormProps) {
  const t = useTranslations("AdminAccounts.newModerator");
  const tErrors = useTranslations("AdminAccounts.errors");
  const tRoles = useTranslations("AdminAccounts.roles");
  const empty = {
    name: "",
    email: "",
    role: initialRole ?? ("AIRLINE_MODERATOR" as ModeratorRole),
    providerId: initialProviderId ?? "",
    password: "",
  };
  const [values, setValues] = useState(empty);
  const [problems, setProblems] = useState<Partial<Record<FieldName, Problem>>>({});
  const [formError, setFormError] = useState<AdminAccountErrorCode | null>(null);
  const [access, setAccess] = useState<"signedOut" | "forbidden" | null>(null);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<ModeratorCreated | null>(null);
  const [temporary, setTemporary] = useState<{ email: string; password: string } | null>(null);
  const pickProvider = useCallback((providerId: string) => {
    setValues((current) => ({ ...current, providerId }));
    setProblems((current) => ({ ...current, providerId: undefined }));
  }, []);

  if (access) {
    const here = newModeratorHref(initialRole, initialProviderId);
    const qs = new URLSearchParams(here.query).toString();
    return <AccessState kind={access} returnTo={qs ? `${here.pathname}?${qs}` : here.pathname} />;
  }

  function update(field: Exclude<FieldName, "providerId"> | "role", value: string) {
    if (field === "role") {
      // Another role picks from another list, so the provider starts over.
      setValues((current) => ({ ...current, role: value as ModeratorRole, providerId: "" }));
      setProblems((current) => ({ ...current, providerId: undefined }));
      return;
    }
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function validate(): Partial<Record<FieldName, Problem>> {
    const found: Partial<Record<FieldName, Problem>> = {};
    const name = values.name.trim();
    if (!name) found.name = "required";
    else if (name.length > NAME_MAX) found.name = "tooLong";
    const email = values.email.trim();
    if (!email) found.email = "required";
    else if (email.length > EMAIL_MAX || !EMAIL.test(email)) found.email = "emailFormat";
    if (!values.providerId) found.providerId = "required";
    return found;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      const result = await createModerator({
        name: values.name.trim(),
        email: values.email.trim(),
        role: values.role,
        providerId: values.providerId,
        password: values.password || undefined,
      });
      setCreated(result);
      setTemporary({ email: result.account.email, password: result.temporaryPassword });
      setValues({ ...empty, role: values.role, providerId: "" });
      toast.success(t("created", { name: result.account.name }));
    } catch (error) {
      if (isSignInError(error)) return setAccess("signedOut");
      if (isForbidden(error)) return setAccess("forbidden");
      const code = errorCodeOf(error);
      if (code === "EMAIL_ALREADY_REGISTERED") return setProblems({ email: "taken" });
      if (code === "AIRLINE_NOT_FOUND" || code === "HOTEL_NOT_FOUND") {
        return setProblems({ providerId: "providerMissing" });
      }
      if (code === "PROVIDER_DEACTIVATED") return setProblems({ providerId: "providerDeactivated" });
      const fields = rejectedFields(error).map((field) =>
        field === "airlineId" || field === "hotelId" ? "providerId" : field,
      );
      const known = fields.filter((field): field is FieldName =>
        ["name", "email", "providerId", "password"].includes(field),
      );
      if (known.length > 0) {
        setProblems(
          Object.fromEntries(
            known.map((field) => [field, field === "password" ? "passwordRules" : "rejected"]),
          ),
        );
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  function invalid(field: FieldName) {
    return problems[field]
      ? { "aria-invalid": true as const, "aria-describedby": `moderator-${field}-error` }
      : {};
  }

  function errorOf(field: FieldName) {
    const problem = problems[field];
    return problem ? (
      <FieldError id={`moderator-${field}-error`}>{t(`problems.${problem}`)}</FieldError>
    ) : null;
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {created ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {t.rich("createdTitle", {
                name: created.account.name,
                bdi: (chunks) => <bdi>{chunks}</bdi>,
              })}
            </CardTitle>
            <CardDescription>{t("createdDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href={accountsHref({ search: created.account.email, page: 1 })}>
                {t("viewAccount")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("formTitle")}</CardTitle>
          <CardDescription>{t("formDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={onSubmit}
            className="flex flex-col gap-6"
            aria-label={t("formTitle")}
          >
            <Field data-invalid={problems.name ? true : undefined}>
              <FieldLabel htmlFor="moderator-name">{t("name")}</FieldLabel>
              <Input
                id="moderator-name"
                value={values.name}
                maxLength={NAME_MAX}
                autoComplete="off"
                disabled={pending}
                onChange={(event) => update("name", event.target.value)}
                {...invalid("name")}
              />
              {errorOf("name")}
            </Field>

            <Field data-invalid={problems.email ? true : undefined}>
              <FieldLabel htmlFor="moderator-email">{t("email")}</FieldLabel>
              <Input
                id="moderator-email"
                type="email"
                dir="ltr"
                value={values.email}
                maxLength={EMAIL_MAX}
                autoComplete="off"
                disabled={pending}
                onChange={(event) => update("email", event.target.value)}
                {...invalid("email")}
              />
              {errorOf("email")}
            </Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="moderator-role">{t("role")}</FieldLabel>
                <Select
                  value={values.role}
                  onValueChange={(value) => update("role", value)}
                  disabled={pending}
                >
                  <SelectTrigger id="moderator-role" className="w-full data-[size=default]:h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODERATOR_ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {tRoles(role)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field data-invalid={problems.providerId ? true : undefined}>
                <FieldLabel htmlFor="moderator-provider">
                  {values.role === "AIRLINE_MODERATOR" ? t("airline") : t("hotel")}
                </FieldLabel>
                <ProviderSelect
                  id="moderator-provider"
                  role={values.role}
                  value={values.providerId}
                  onChange={pickProvider}
                  onAccessLost={setAccess}
                  disabled={pending}
                  invalid={invalid("providerId")}
                />
                <FieldDescription>
                  {values.role === "AIRLINE_MODERATOR" ? t("airlineHint") : t("hotelHint")}
                </FieldDescription>
                {errorOf("providerId")}
              </Field>
            </div>

            <Field data-invalid={problems.password ? true : undefined}>
              <FieldLabel htmlFor="moderator-password">{t("password")}</FieldLabel>
              <Input
                id="moderator-password"
                type="password"
                dir="ltr"
                value={values.password}
                autoComplete="new-password"
                disabled={pending}
                onChange={(event) => update("password", event.target.value)}
                {...invalid("password")}
              />
              <FieldDescription>{t("passwordHint")}</FieldDescription>
              {errorOf("password")}
            </Field>

            {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <Loader2Icon data-icon="inline-start" className="animate-spin" />
                ) : (
                  <UserPlusIcon data-icon="inline-start" />
                )}
                {t("submit")}
              </Button>
              <Button asChild variant="ghost">
                <Link href={adminAccountRoutes.accounts}>{t("cancel")}</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <TemporaryPasswordDialog value={temporary} onClose={() => setTemporary(null)} />
    </div>
  );
}
