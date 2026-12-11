"use client";

// Create a traveller account (ACC-01). The backend always makes a USER account and signs it in
// at once (httpOnly cookies), so the user goes straight back to `returnTo`.

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { register } from "../lib/api";
import { authErrorCode, invalidFields, type AuthErrorCode } from "../lib/errors";
import { passwordProblem, type PasswordProblem } from "../lib/password";
import { authRoutes, withReturnTo } from "../lib/routes";
import { AuthCard, FormAlert, TextField } from "./form-parts";
import { useSession } from "./session-provider";

type Problem = "required" | "invalidEmail" | "taken" | "invalid" | PasswordProblem;
type FieldName = "name" | "email" | "password" | "acceptTerms";
type Problems = Partial<Record<FieldName, Problem>>;

// Only a rough check: the backend decides what a valid email is.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm({ returnTo }: { returnTo: string }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const { state, setUser } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const signedIn = state.status === "user";
  useEffect(() => {
    if (signedIn) router.replace(returnTo);
  }, [signedIn, returnTo, router]);

  const check = (): Problems => {
    const next: Problems = {};
    if (name.trim() === "") next.name = "required";
    if (email.trim() === "") next.email = "required";
    else if (!EMAIL_SHAPE.test(email.trim())) next.email = "invalidEmail";
    const weak = password === "" ? "required" : passwordProblem(password);
    if (weak) next.password = weak;
    if (!acceptTerms) next.acceptTerms = "required";
    return next;
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = check();
    setProblems(next);
    setError(null);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      setUser(
        await register({ name: name.trim(), email: email.trim(), password, acceptTerms: true }),
      );
    } catch (caught) {
      const code = authErrorCode(caught);
      const fields = invalidFields(caught);
      const fromServer: Problems = {};
      for (const field of ["name", "email", "password", "acceptTerms"] as const) {
        if (fields.has(field)) fromServer[field] = "invalid";
      }
      if (code === "EMAIL_ALREADY_REGISTERED") fromServer.email = "taken";
      setProblems(fromServer);
      setError(code);
      setSubmitting(false);
    }
  };

  const problemText = (field: FieldName) => {
    const problem = problems[field];
    return problem ? t(`fieldErrors.${problem}`) : null;
  };

  return (
    <AuthCard title={t("register.title")} description={t("register.description")}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldGroup>
          <TextField
            id="register-name"
            name="name"
            autoComplete="name"
            maxLength={100}
            label={t("fields.name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={problemText("name")}
          />
          <TextField
            id="register-email"
            type="email"
            name="email"
            autoComplete="email"
            dir="ltr"
            maxLength={254}
            label={t("fields.email")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={problemText("email")}
          />
          <TextField
            id="register-password"
            type="password"
            name="new-password"
            autoComplete="new-password"
            dir="ltr"
            label={t("fields.password")}
            description={t("fields.passwordRules")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={problemText("password")}
          />
          <Field orientation="horizontal" data-invalid={problems.acceptTerms ? true : undefined}>
            <Checkbox
              id="register-terms"
              checked={acceptTerms}
              onCheckedChange={(checked) => setAcceptTerms(checked === true)}
              aria-invalid={problems.acceptTerms ? true : undefined}
              aria-describedby={problems.acceptTerms ? "register-terms-error" : undefined}
            />
            <FieldLabel htmlFor="register-terms" className="font-normal">
              {t("fields.acceptTerms")}
            </FieldLabel>
          </Field>
          {problems.acceptTerms ? (
            <FieldError id="register-terms-error">{t("fieldErrors.acceptTerms")}</FieldError>
          ) : null}
        </FieldGroup>

        {error ? <FormAlert>{t(`errors.${error}`)}</FormAlert> : null}

        <Button type="submit" size="lg" shape="pill" disabled={submitting || signedIn}>
          {submitting ? t("register.submitting") : t("register.submit")}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {t("register.haveAccount")}{" "}
          <Link
            href={withReturnTo(authRoutes.login, returnTo)}
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t("register.loginLink")}
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
