"use client";

// What both account pages share: the Profile / Security tabs, loading the signed-in profile,
// and its loading, signed-out and error states. Each page gets the loaded profile and a way to
// replace it after a save.

import { useCallback, useEffect, useState } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { useSession } from "@/features/auth/components/session-provider";
import { getProfile, type Profile } from "../lib/api";
import { errorCodeOf, isSignInError, type AccountErrorCode } from "../lib/errors";
import { accountRoutes, signInHref } from "../lib/routes";

export type AccountTab = keyof typeof accountRoutes;

type ProfileState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: AccountErrorCode }
  | { kind: "loaded"; profile: Profile };

type AccountShellProps = {
  tab: AccountTab;
  children: (profile: Profile, setProfile: (profile: Profile) => void) => React.ReactNode;
};

export function AccountShell({ tab, children }: AccountShellProps) {
  const t = useTranslations("Account");
  const [state, setState] = useState<ProfileState>({ kind: "loading" });

  const load = useCallback(() => {
    let active = true;
    getProfile()
      .then((profile) => {
        if (active) setState({ kind: "loaded", profile });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isSignInError(error) ? { kind: "signedOut" } : { kind: "error", code: errorCodeOf(error) },
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  // After a save, the header's account menu shows the new name too (same UserResponseDto).
  const { setUser } = useSession();
  const setProfile = useCallback(
    (profile: Profile) => {
      setState({ kind: "loaded", profile });
      setUser(profile);
    },
    [setUser],
  );

  return (
    <div className="flex flex-col gap-8">
      <AccountTabs current={tab} />
      {state.kind === "loading" ? (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("loading")}>
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : state.kind === "signedOut" ? (
        <SignInPrompt
          title={t("signIn.title")}
          description={t("signIn.description")}
          signInLabel={t("signIn.action")}
          href={signInHref(accountRoutes[tab])}
        />
      ) : state.kind === "error" ? (
        <ErrorState
          title={t("errorTitle")}
          description={t(`errors.${state.code}`)}
          action={
            <Button variant="outline" onClick={() => load()}>
              {t("retry")}
            </Button>
          }
        />
      ) : (
        children(state.profile, setProfile)
      )}
    </div>
  );
}

function AccountTabs({ current }: { current: AccountTab }) {
  const t = useTranslations("Account.tabs");
  const tabs: AccountTab[] = ["profile", "settings"];
  return (
    <nav
      aria-label={t("label")}
      className="flex w-fit max-w-full overflow-x-auto rounded-full border border-border bg-background p-1"
    >
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={accountRoutes[tab]}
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

/** A form-level error with an icon and words, never colour alone (DESIGN.md). */
export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
