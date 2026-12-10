"use client";

// Forgot password (ACC-07), step 2: the code from the email and a new password. The code can
// arrive in the link (?token=...) or be pasted. On success the backend ends every session of the
// account, so the person signs in again with the new password.

import { useState, type FormEvent } from "react";
import { CircleCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Link } from "@/i18n/navigation";
import { resetPassword } from "../lib/api";
import { errorCodeOf, rejectedFields, type ResetErrorCode } from "../lib/errors";
import { cleanCode, isResetCode, passwordProblem, type PasswordProblem } from "../lib/validation";
import { FormAlert, ResetCard, TextField } from "./reset-parts";

type Field = "code" | "newPassword" | "confirmPassword";
type Problem = "required" | "invalidCode" | "expiredCode" | PasswordProblem | "mismatch" | "rejected";

export function ResetPasswordForm({ initialCode }: { initialCode: string }) {
  const t = useTranslations("PasswordReset");
  const [values, setValues] = useState({ code: initialCode, newPassword: "", confirmPassword: "" });
  const [problems, setProblems] = useState<Partial<Record<Field, Problem>>>({});
  const [error, setError] = useState<ResetErrorCode | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = cleanCode(values.code);
    const found: Partial<Record<Field, Problem>> = {};
    if (!code) found.code = "required";
    else if (!isResetCode(code)) found.code = "invalidCode";
    const rule = passwordProblem(values.newPassword);
    if (!values.newPassword) found.newPassword = "required";
    else if (rule) found.newPassword = rule;
    if (!values.confirmPassword) found.confirmPassword = "required";
    else if (values.confirmPassword !== values.newPassword) found.confirmPassword = "mismatch";
    setProblems(found);
    setError(null);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      await resetPassword(code, values.newPassword);
      setDone(true);
    } catch (caught) {
      const errorCode = errorCodeOf(caught);
      if (errorCode === "INVALID_TOKEN") {
        setProblems({ code: "expiredCode" });
      } else if (errorCode === "VALIDATION_FAILED") {
        const fields = rejectedFields(caught);
        const next: Partial<Record<Field, Problem>> = {};
        if (fields.includes("token")) next.code = "invalidCode";
        if (fields.includes("newPassword")) next.newPassword = "rejected";
        if (Object.keys(next).length > 0) setProblems(next);
        else setError(errorCode);
      } else {
        setError(errorCode);
      }
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <ResetCard title={t("done.title")}>
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-3">
            <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <p role="status" className="text-sm">
              {t("done.description")}
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/login">{t("done.signIn")}</Link>
          </Button>
        </div>
      </ResetCard>
    );
  }

  const problemText = (field: Field) => {
    const problem = problems[field];
    return problem ? t(`problems.${problem}`) : null;
  };

  return (
    <ResetCard title={t("reset.title")} description={t("reset.description")}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldGroup>
          <TextField
            id="reset-code"
            name="code"
            autoComplete="one-time-code"
            spellCheck={false}
            dir="ltr"
            className="h-10 font-mono"
            label={t("fields.code")}
            description={t("fields.codeHint")}
            value={values.code}
            onChange={(event) => update("code", event.target.value)}
            error={problemText("code")}
          />
          <TextField
            id="reset-new-password"
            type="password"
            name="new-password"
            autoComplete="new-password"
            dir="ltr"
            label={t("fields.newPassword")}
            description={t("fields.passwordHint")}
            value={values.newPassword}
            onChange={(event) => update("newPassword", event.target.value)}
            error={problemText("newPassword")}
          />
          <TextField
            id="reset-confirm-password"
            type="password"
            name="confirm-password"
            autoComplete="new-password"
            dir="ltr"
            label={t("fields.confirmPassword")}
            value={values.confirmPassword}
            onChange={(event) => update("confirmPassword", event.target.value)}
            error={problemText("confirmPassword")}
          />
        </FieldGroup>
        {problems.code === "expiredCode" ? (
          <p className="text-sm text-muted-foreground">
            <Link href="/forgot-password" className="font-medium text-foreground underline underline-offset-4">
              {t("reset.newCode")}
            </Link>
          </p>
        ) : null}
        {error ? <FormAlert>{t(`errors.${error}`)}</FormAlert> : null}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("reset.submitting") : t("reset.submit")}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/forgot-password" className="font-medium text-foreground underline underline-offset-4">
            {t("reset.noCode")}
          </Link>
          {" · "}
          <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
            {t("backToSignIn")}
          </Link>
        </p>
      </form>
    </ResetCard>
  );
}
