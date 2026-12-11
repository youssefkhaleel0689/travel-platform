"use client";

// ACC-02: a small banner for a signed-in account whose email is not verified yet, with
// "Resend email" and a link to /verify-email. Rendered once by the site layout (Taher's
// (site)/layout.tsx), above the page. It asks GET /api/auth/email-verification once per
// signed-in account and shows nothing for guests, verified accounts or while it does not
// know. Cache Components: no pathname, cookies or clock here; it renders nothing on the
// server.

import { useEffect, useState } from "react";
import { MailWarningIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/components/session-provider";
import { Link } from "@/i18n/navigation";
import {
  EMAIL_VERIFIED_EVENT,
  VERIFY_EMAIL_PATH,
  getEmailVerification,
  type EmailVerificationStatus,
} from "../lib/api";
import { ResendButton } from "./resend-button";

export function EmailVerificationBanner() {
  const t = useTranslations("EmailVerification.banner");
  const { state } = useSession();
  // A password change comes first (PasswordChangeGate): no banner meanwhile.
  const userId = state.status === "user" && !state.user.mustChangePassword ? state.user.id : null;
  const [status, setStatus] = useState<{
    userId: string;
    value: EmailVerificationStatus;
  } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  // Set by the verify page in this tab. It wins over a status answer that arrives later,
  // which may have been read before the link was opened.
  const [verifiedHere, setVerifiedHere] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    getEmailVerification()
      .then((value) => {
        if (active) setStatus({ userId, value });
      })
      .catch(() => {
        // The banner is a hint: when the status cannot be read, it simply stays hidden.
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // The verify page tells us at once, without a reload.
  useEffect(() => {
    const onVerified = () => setVerifiedHere(true);
    window.addEventListener(EMAIL_VERIFIED_EVENT, onVerified);
    return () => window.removeEventListener(EMAIL_VERIFIED_EVENT, onVerified);
  }, []);

  if (!userId || !status || status.userId !== userId) return null;
  if (status.value.emailVerified || verifiedHere || dismissed === userId) return null;

  return (
    <div role="region" aria-label={t("label")} className="border-b border-warning/40 bg-warning/10">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-3 text-sm">
          <MailWarningIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>
            {t.rich(status.value.verificationRequired ? "textRequired" : "text", {
              email: status.value.email,
              mono: (chunks) => (
                <span dir="ltr" className="font-mono">
                  {chunks}
                </span>
              ),
            })}
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <ResendButton size="sm" variant="outline" />
          <Button asChild size="sm" variant="ghost">
            <Link href={VERIFY_EMAIL_PATH}>{t("more")}</Link>
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("dismiss")}
            onClick={() => setDismissed(userId)}
          >
            <XIcon />
          </Button>
        </div>
      </div>
    </div>
  );
}
