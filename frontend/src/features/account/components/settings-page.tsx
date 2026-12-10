"use client";

// Security: change the password (ACC-08) and deactivate the account (ACC-12).
// A password change ends every other session of the account; this device stays signed in.
// Deactivation is confirmed first (GEN-03), ends every session including this one, and is
// refused while an upcoming confirmed booking exists. It is offered to travellers only:
// admin accounts are seeded (ACC-18) and moderator accounts are managed by an admin (ACC-16).

import { useState, type FormEvent } from "react";
import { Loader2Icon, UserXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Link, useRouter } from "@/i18n/navigation";
import { useSession } from "@/features/auth/components/session-provider";
import { changePassword, deactivateAccount, type Profile } from "../lib/api";
import { errorCodeOf, rejectedFields, type AccountErrorCode } from "../lib/errors";
import { bookingListRoutes } from "../lib/routes";
import { passwordProblem, type PasswordProblem } from "../lib/validation";
import { AccountShell, FormAlert } from "./account-shell";

export function SettingsPage() {
  return (
    <AccountShell tab="settings">
      {(profile) => (
        <div className="flex max-w-2xl flex-col gap-6">
          <PasswordForm />
          {profile.role === "USER" ? <DeactivateCard profile={profile} /> : null}
        </div>
      )}
    </AccountShell>
  );
}

type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";
type Problem = "required" | PasswordProblem | "mismatch" | "wrongCurrent" | "unchanged" | "rejected";

function PasswordForm() {
  const t = useTranslations("Account.passwordForm");
  const tErrors = useTranslations("Account.errors");
  const empty = { currentPassword: "", newPassword: "", confirmPassword: "" };
  const [values, setValues] = useState(empty);
  const [problems, setProblems] = useState<Partial<Record<PasswordField, Problem>>>({});
  const [formError, setFormError] = useState<AccountErrorCode | null>(null);
  const [pending, setPending] = useState(false);

  function update(field: PasswordField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function validate(): Partial<Record<PasswordField, Problem>> {
    const found: Partial<Record<PasswordField, Problem>> = {};
    if (!values.currentPassword) found.currentPassword = "required";
    const rule = passwordProblem(values.newPassword);
    if (!values.newPassword) found.newPassword = "required";
    else if (rule) found.newPassword = rule;
    else if (values.newPassword === values.currentPassword) found.newPassword = "unchanged";
    if (values.confirmPassword !== values.newPassword) found.confirmPassword = "mismatch";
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
      await changePassword(values.currentPassword, values.newPassword);
      setValues(empty);
      toast.success(t("changed"));
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === "INVALID_CURRENT_PASSWORD") {
        setProblems({ currentPassword: "wrongCurrent" });
      } else if (code === "PASSWORD_UNCHANGED") {
        setProblems({ newPassword: "unchanged" });
      } else if (rejectedFields(error).includes("newPassword")) {
        setProblems({ newPassword: "rejected" });
      } else {
        setFormError(code);
      }
    } finally {
      setPending(false);
    }
  }

  function field(name: PasswordField, autoComplete: string, hint?: string) {
    const problem = problems[name];
    return (
      <Field data-invalid={problem ? true : undefined}>
        <FieldLabel htmlFor={`password-${name}`}>{t(name)}</FieldLabel>
        <Input
          id={`password-${name}`}
          type="password"
          dir="ltr"
          autoComplete={autoComplete}
          value={values[name]}
          disabled={pending}
          onChange={(event) => update(name, event.target.value)}
          {...(problem
            ? { "aria-invalid": true as const, "aria-describedby": `password-${name}-error` }
            : {})}
        />
        {hint ? <FieldDescription>{hint}</FieldDescription> : null}
        {problem ? (
          <FieldError id={`password-${name}-error`}>{t(`problems.${problem}`)}</FieldError>
        ) : null}
      </Field>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-label={t("title")}>
          {field("currentPassword", "current-password")}
          {field("newPassword", "new-password", t("rules"))}
          {field("confirmPassword", "new-password")}
          {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : null}
              {t("submit")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DeactivateCard({ profile }: { profile: Profile }) {
  const t = useTranslations("Account.deactivate");
  const tErrors = useTranslations("Account.errors");
  const router = useRouter();
  const { reload } = useSession();
  const [blocked, setBlocked] = useState(false);

  async function onConfirm() {
    setBlocked(false);
    try {
      await deactivateAccount();
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === "UPCOMING_BOOKINGS_EXIST") setBlocked(true);
      toast.error(tErrors(code));
      throw error;
    }
    toast.success(t("done"));
    // Every session has ended: the shell asks /auth/me again and drops to the visitor menus,
    // then the user leaves the account pages for the home page.
    await reload();
    router.replace("/");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="list-disc ps-5 text-sm text-muted-foreground">
          <li>{t("effects.signIn")}</li>
          <li>{t("effects.content")}</li>
          <li>{t("effects.bookings")}</li>
          <li>{t("effects.final")}</li>
        </ul>
        {blocked ? (
          <FormAlert>
            {t("blocked")}{" "}
            <Link href={bookingListRoutes.flights} className="underline underline-offset-4">
              {t("flightBookings")}
            </Link>
            {" · "}
            <Link href={bookingListRoutes.hotels} className="underline underline-offset-4">
              {t("hotelBookings")}
            </Link>
          </FormAlert>
        ) : null}
        <div>
          <ConfirmDialog
            title={t("confirmTitle")}
            description={t.rich("confirmDescription", {
              email: profile.email,
              bdi: (chunks) => <bdi>{chunks}</bdi>,
            })}
            confirmLabel={t("confirm")}
            onConfirm={onConfirm}
            trigger={
              <Button variant="destructive">
                <UserXIcon data-icon="inline-start" />
                {t("action")}
              </Button>
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
