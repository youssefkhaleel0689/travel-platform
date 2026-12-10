"use client";

// Sign in (ACC-04, ACC-05, ACC-10). On success the backend sets the httpOnly cookies and the
// user goes back to `returnTo` (already checked by safeReturnTo). A wrong password and an
// unknown email give the same message; suspended, deactivated and locked accounts get their own.

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { login } from "../lib/api";
import { authErrorCode, type AuthErrorCode } from "../lib/errors";
import { authRoutes, withReturnTo } from "../lib/routes";
import { AuthCard, FormAlert, TextField } from "./form-parts";
import { useSession } from "./session-provider";

type FieldProblems = { email?: "required"; password?: "required" };

export function LoginForm({ returnTo }: { returnTo: string }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const { state, setUser } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problems, setProblems] = useState<FieldProblems>({});
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Signed in, now or already when the page opened: go back where the user came from.
  const signedIn = state.status === "user";
  useEffect(() => {
    if (signedIn) router.replace(returnTo);
  }, [signedIn, returnTo, router]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: FieldProblems = {};
    if (email.trim() === "") next.email = "required";
    if (password === "") next.password = "required";
    setProblems(next);
    setError(null);
    if (next.email || next.password) return;

    setSubmitting(true);
    try {
      setUser(await login({ email: email.trim(), password }));
    } catch (caught) {
      const code = authErrorCode(caught);
      setError(code);
      if (code === "INVALID_CREDENTIALS") setPassword("");
      setSubmitting(false);
    }
  };

  return (
    <AuthCard title={t("login.title")} description={t("login.description")}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldGroup>
          <TextField
            id="login-email"
            type="email"
            name="email"
            autoComplete="email"
            dir="ltr"
            label={t("fields.email")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={problems.email ? t("fieldErrors.required") : null}
          />
          <TextField
            id="login-password"
            type="password"
            name="password"
            autoComplete="current-password"
            dir="ltr"
            label={t("fields.password")}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={problems.password ? t("fieldErrors.required") : null}
          />
        </FieldGroup>

        <Link
          href={authRoutes.forgotPassword}
          className="-mt-2 self-end text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {t("login.forgotPassword")}
        </Link>

        {error ? <FormAlert>{t(`errors.${error}`)}</FormAlert> : null}

        <Button type="submit" size="lg" shape="pill" disabled={submitting || signedIn}>
          {submitting ? t("login.submitting") : t("login.submit")}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {t("login.noAccount")}{" "}
          <Link
            href={withReturnTo(authRoutes.register, returnTo)}
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t("login.registerLink")}
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
