"use client";

// Forgot password (ACC-07), step 1: ask for a reset code by email. The answer is the same
// whether or not the address has an account, so the page says "if" and never "we found you".

import { useState, type FormEvent } from "react";
import { MailCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Link } from "@/i18n/navigation";
import { requestResetCode } from "../lib/api";
import { errorCodeOf, type ResetErrorCode } from "../lib/errors";
import { looksLikeEmail } from "../lib/validation";
import { FormAlert, ResetCard, TextField } from "./reset-parts";

type EmailProblem = "required" | "invalid";

export function ForgotPasswordForm() {
  const t = useTranslations("PasswordReset");
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState<EmailProblem | null>(null);
  const [error, setError] = useState<ResetErrorCode | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    const found: EmailProblem | null = !value ? "required" : !looksLikeEmail(value) ? "invalid" : null;
    setProblem(found);
    setError(null);
    if (found) return;
    setPending(true);
    try {
      await requestResetCode(value);
      setSentTo(value);
    } catch (caught) {
      const code = errorCodeOf(caught);
      if (code === "VALIDATION_FAILED") setProblem("invalid");
      else setError(code);
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <ResetCard title={t("sent.title")}>
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-3">
            <MailCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <p role="status" className="text-sm">
              {t.rich("sent.description", {
                email: sentTo,
                bdi: (chunks) => <bdi className="font-medium">{chunks}</bdi>,
              })}
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/reset-password">{t("sent.enterCode")}</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSentTo(null);
              setEmail("");
            }}
          >
            {t("sent.again")}
          </Button>
        </div>
      </ResetCard>
    );
  }

  return (
    <ResetCard title={t("forgot.title")} description={t("forgot.description")}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldGroup>
          <TextField
            id="forgot-email"
            type="email"
            name="email"
            autoComplete="email"
            dir="ltr"
            label={t("fields.email")}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setProblem(null);
            }}
            error={problem ? t(`problems.email.${problem}`) : null}
          />
        </FieldGroup>
        {error ? <FormAlert>{t(`errors.${error}`)}</FormAlert> : null}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("forgot.submitting") : t("forgot.submit")}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/reset-password" className="font-medium text-foreground underline underline-offset-4">
            {t("forgot.haveCode")}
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
