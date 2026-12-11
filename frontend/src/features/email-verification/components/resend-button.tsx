"use client";

// ACC-02: asks for a new verification link. The backend answers the same whether a link was
// sent or the email was already verified, and allows one email a minute (429).

import { useState } from "react";
import { Loader2Icon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resendVerification } from "../lib/api";
import { verificationErrorCode } from "../lib/errors";

export function ResendButton({
  size = "default",
  variant = "default",
}: {
  size?: "sm" | "default";
  variant?: "default" | "outline" | "secondary";
}) {
  const t = useTranslations("EmailVerification");
  const [sending, setSending] = useState(false);

  async function resend() {
    setSending(true);
    try {
      await resendVerification();
      toast.success(t("resent"));
    } catch (error) {
      toast.error(t(`errors.${verificationErrorCode(error)}`));
    } finally {
      setSending(false);
    }
  }

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      disabled={sending}
      onClick={() => void resend()}
    >
      {sending ? (
        <Loader2Icon data-icon="inline-start" className="animate-spin motion-reduce:animate-none" />
      ) : (
        <MailIcon data-icon="inline-start" />
      )}
      {sending ? t("resending") : t("resend")}
    </Button>
  );
}
