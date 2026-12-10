"use client";

// Pieces every admin account page uses: the area tabs, the signed-out and not-an-admin states,
// a form-level error, and the dialog that shows a temporary password once.

import { useState } from "react";
import { CheckIcon, CopyIcon, ShieldOffIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";
import type { AdminAccountErrorCode } from "../lib/errors";
import { adminAccountRoutes, signInHref } from "../lib/routes";

export type AdminTab = keyof typeof adminAccountRoutes;

export function AdminTabs({ current }: { current: AdminTab }) {
  const t = useTranslations("AdminAccounts.tabs");
  const tabs: AdminTab[] = ["accounts", "newModerator", "providers"];
  return (
    <nav
      aria-label={t("label")}
      className="flex w-fit max-w-full overflow-x-auto rounded-full border border-border bg-background p-1"
    >
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={adminAccountRoutes[tab]}
          aria-current={tab === current ? "page" : undefined}
          className={cn(
            "flex h-8 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
            "focus-visible:ring-3 focus-visible:ring-ring/50",
            tab === current
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(tab)}
        </Link>
      ))}
    </nav>
  );
}

/** What a page shows instead of its content when the call was refused for who is signed in. */
export function AccessState({
  kind,
  returnTo,
}: {
  kind: "signedOut" | "forbidden";
  returnTo: string;
}) {
  const t = useTranslations("AdminAccounts.access");
  if (kind === "signedOut") {
    return (
      <SignInPrompt
        title={t("signInTitle")}
        description={t("signInDescription")}
        signInLabel={t("signIn")}
        href={signInHref(returnTo)}
      />
    );
  }
  return (
    <Empty className="border border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ShieldOffIcon />
        </EmptyMedia>
        <EmptyTitle>{t("forbiddenTitle")}</EmptyTitle>
        <EmptyDescription>{t("forbiddenDescription")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function LoadError({ code, onRetry }: { code: AdminAccountErrorCode; onRetry: () => void }) {
  const t = useTranslations("AdminAccounts");
  return (
    <ErrorState
      title={t("errorTitle")}
      description={t(`errors.${code}`)}
      action={
        <Button variant="outline" onClick={onRetry}>
          {t("retry")}
        </Button>
      }
    />
  );
}

/** A form-level error with an icon and words, never colour alone (DESIGN.md). */
export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

type TemporaryPasswordDialogProps = {
  /** null closes the dialog. */
  value: { email: string; password: string } | null;
  onClose: () => void;
};

/**
 * Shows a temporary password once (ACC-07a, ACC-13). It is not stored anywhere in the browser:
 * once this dialog closes the admin cannot see it again, only reset it again.
 */
export function TemporaryPasswordDialog({ value, onClose }: TemporaryPasswordDialogProps) {
  const t = useTranslations("AdminAccounts.temporaryPassword");
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value.password);
      setCopied(true);
    } catch {
      // Clipboard refused (permissions, insecure context): the password is still on screen.
      setCopied(false);
    }
  }

  return (
    <Dialog
      open={value !== null}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t.rich("description", {
              email: value?.email ?? "",
              bdi: (chunks) => <bdi>{chunks}</bdi>,
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted p-3">
          <code dir="ltr" className="flex-1 font-mono text-base break-all select-all">
            {value?.password}
          </code>
          <Button variant="ghost" size="icon" onClick={copy} aria-label={t("copy")}>
            {copied ? <CheckIcon /> : <CopyIcon />}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {copied ? t("copied") : t("once")}
        </p>
        <DialogFooter>
          <Button onClick={onClose}>{t("done")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
