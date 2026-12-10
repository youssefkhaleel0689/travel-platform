"use client";

// Forced password change (ACC-07a). An account on a temporary password (a new moderator, or
// after an admin reset) gets 403 PASSWORD_CHANGE_REQUIRED on every protected route until it
// chooses its own password, so while /api/auth/me reports mustChangePassword the page content
// is replaced by the change-password form. Everyone else sees the page as it is.
//
// Cache Components: no pathname, cookies or suspense here. While the session is unknown (and
// during prerendering) the page renders normally.

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { changePassword } from "../lib/api";
import { authErrorCode, type AuthErrorCode } from "../lib/errors";
import { passwordProblem, type PasswordProblem } from "../lib/password";
import { AuthCard, FormAlert, TextField } from "./form-parts";
import { useSession } from "./session-provider";

export function PasswordChangeGate({ children }: { children: React.ReactNode }) {
  const { state } = useSession();
  if (state.status === "user" && state.user.mustChangePassword) {
    return <ForcedPasswordChange />;
  }
  return <>{children}</>;
}

type Problem = "required" | "mismatch" | "invalid" | PasswordProblem;
type Problems = { currentPassword?: Problem; newPassword?: Problem; confirmPassword?: Problem };

function ForcedPasswordChange() {
  const t = useTranslations("Auth");
  const { reload, signOut } = useSession();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Problems = {};
    if (currentPassword === "") next.currentPassword = "required";
    const weak = newPassword === "" ? "required" : passwordProblem(newPassword);
    if (weak) next.newPassword = weak;
    if (confirmPassword !== newPassword) next.confirmPassword = "mismatch";
    setProblems(next);
    setError(null);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword });
      toast.success(t("changePassword.changed"));
      // Asks /api/auth/me again: mustChangePassword is now false and the page comes back.
      await reload();
    } catch (caught) {
      const code = authErrorCode(caught);
      if (code === "INVALID_CURRENT_PASSWORD") setProblems({ currentPassword: "invalid" });
      if (code === "PASSWORD_UNCHANGED") setProblems({ newPassword: "invalid" });
      setError(code);
      setSubmitting(false);
    }
  };

  const onSignOut = async () => {
    try {
      await signOut();
    } catch {
      toast.error(t("menu.signOutFailed"));
    }
  };

  const problemText = (field: keyof Problems) => {
    const problem = problems[field];
    return problem ? t(`fieldErrors.${problem}`) : null;
  };

  return (
    <AuthCard title={t("changePassword.title")} description={t("changePassword.description")}>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldGroup>
          <TextField
            id="change-current-password"
            type="password"
            autoComplete="current-password"
            dir="ltr"
            label={t("fields.currentPassword")}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            error={problemText("currentPassword")}
          />
          <TextField
            id="change-new-password"
            type="password"
            autoComplete="new-password"
            dir="ltr"
            label={t("fields.newPassword")}
            description={t("fields.passwordRules")}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            error={problemText("newPassword")}
          />
          <TextField
            id="change-confirm-password"
            type="password"
            autoComplete="new-password"
            dir="ltr"
            label={t("fields.confirmPassword")}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={problemText("confirmPassword")}
          />
        </FieldGroup>

        {error ? <FormAlert>{t(`errors.${error}`)}</FormAlert> : null}

        <Button type="submit" size="lg" shape="pill" disabled={submitting}>
          {submitting ? t("changePassword.submitting") : t("changePassword.submit")}
        </Button>
        <Button type="button" variant="link" onClick={onSignOut} disabled={submitting}>
          {t("menu.signOut")}
        </Button>
      </form>
    </AuthCard>
  );
}
