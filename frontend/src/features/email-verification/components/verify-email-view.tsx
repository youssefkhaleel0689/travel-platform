"use client";

// ACC-02: /verify-email.
// - With ?token= (the link from the email, when EMAIL_VERIFICATION_LINK_BASE points here): calls
//   the existing GET /api/auth/verify-email once and says whether it worked. The backend gives
//   one answer, INVALID_TOKEN, for a link that is wrong, expired (30 minutes) or already used.
// - Without a token (the banner and the EMAIL_NOT_VERIFIED message link here): the signed-in
//   account's status, with "Resend email".

import { useEffect, useState } from "react";
import { CircleCheckIcon, Loader2Icon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/features/auth/components/session-provider";
import { Link } from "@/i18n/navigation";
import {
  EMAIL_VERIFIED_EVENT,
  VERIFY_EMAIL_PATH,
  getEmailVerification,
  verifyEmail,
  type EmailVerificationStatus,
} from "../lib/api";
import { verificationErrorCode, type VerificationErrorCode } from "../lib/errors";
import { ResendButton } from "./resend-button";

export function VerifyEmailView({ token, hadToken }: { token: string | null; hadToken: boolean }) {
  if (token) return <TokenCheck token={token} />;
  // A link whose token is cut or altered: no request can make it valid.
  if (hadToken) return <InvalidLink code="INVALID_TOKEN" />;
  return <StatusPanel />;
}

type TokenState =
  { kind: "checking" } | { kind: "verified" } | { kind: "failed"; code: VerificationErrorCode };

function TokenCheck({ token }: { token: string }) {
  const t = useTranslations("EmailVerification");
  const [state, setState] = useState<TokenState>({ kind: "checking" });

  useEffect(() => {
    let active = true;
    verifyEmail(token)
      .then(() => {
        if (!active) return;
        setState({ kind: "verified" });
        window.dispatchEvent(new Event(EMAIL_VERIFIED_EVENT));
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "failed", code: verificationErrorCode(error) });
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (state.kind === "checking") {
    return (
      <p className="flex items-center gap-2 text-sm" role="status">
        <Loader2Icon
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        {t("checking")}
      </p>
    );
  }
  if (state.kind === "verified") {
    return (
      <Outcome
        icon={<CircleCheckIcon aria-hidden="true" className="size-6 text-success" />}
        title={t("verifiedTitle")}
        description={t("verifiedDescription")}
        action={
          <Button asChild>
            <Link href="/">{t("continue")}</Link>
          </Button>
        }
      />
    );
  }
  return <InvalidLink code={state.code} />;
}

function InvalidLink({ code }: { code: VerificationErrorCode }) {
  const t = useTranslations("EmailVerification");
  const { state: session } = useSession();
  return (
    <ErrorState
      title={t("failedTitle")}
      description={t(`errors.${code}`)}
      action={
        session.status === "user" ? (
          <ResendButton />
        ) : (
          <Button asChild variant="outline">
            <Link
              href={{
                pathname: "/login",
                query: { returnTo: VERIFY_EMAIL_PATH },
              }}
            >
              {t("signInToResend")}
            </Link>
          </Button>
        )
      }
    />
  );
}

type StatusState =
  | { kind: "loading" }
  | { kind: "loaded"; status: EmailVerificationStatus }
  | { kind: "failed"; code: VerificationErrorCode };

function StatusPanel() {
  const t = useTranslations("EmailVerification");
  const { state: session } = useSession();
  const userId = session.status === "user" ? session.user.id : null;
  const [state, setState] = useState<StatusState>({ kind: "loading" });

  useEffect(() => {
    if (!userId) return;
    let active = true;
    getEmailVerification()
      .then((status) => {
        if (active) setState({ kind: "loaded", status });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "failed", code: verificationErrorCode(error) });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (session.status === "loading") return <Skeleton className="h-48 rounded-xl" />;
  if (session.status !== "user") {
    return (
      <SignInPrompt
        title={t("signInTitle")}
        description={t("signInDescription")}
        signInLabel={t("signIn")}
        href={{ pathname: "/login", query: { returnTo: VERIFY_EMAIL_PATH } }}
      />
    );
  }
  if (state.kind === "loading") return <Skeleton className="h-48 rounded-xl" />;
  if (state.kind === "failed") {
    return <ErrorState title={t("statusErrorTitle")} description={t(`errors.${state.code}`)} />;
  }
  if (state.status.emailVerified) {
    return (
      <Outcome
        icon={<CircleCheckIcon aria-hidden="true" className="size-6 text-success" />}
        title={t("alreadyVerifiedTitle")}
        description={t("alreadyVerifiedDescription", {
          email: state.status.email,
        })}
      />
    );
  }
  return (
    <Outcome
      icon={<MailIcon aria-hidden="true" className="size-6 text-warning" />}
      title={t("pendingTitle")}
      description={t.rich("pendingDescription", {
        email: state.status.email,
        mono: (chunks) => (
          <span dir="ltr" className="font-mono">
            {chunks}
          </span>
        ),
      })}
      action={<ResendButton />}
      note={t("pendingNote")}
    />
  );
}

function Outcome({
  icon,
  title,
  description,
  action,
  note,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  action?: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <section className="flex max-w-xl flex-col gap-4 rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        {icon}
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
      {action ? <div>{action}</div> : null}
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </section>
  );
}
