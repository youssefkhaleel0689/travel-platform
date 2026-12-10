"use client";

// Role-aware route guard (ACC-11) for whole areas: /airline/* (AIRLINE_MODERATOR) and /admin/*
// (ADMIN). A visitor goes to the sign-in page and comes back afterwards; a signed-in user with
// another role sees an access-denied state. This only spares people pages they cannot use:
// the backend checks the role again on every call and stays authoritative.
//
// Cache Components: the pathname is read from the browser only when redirecting (in an
// effect), never with usePathname(), so the gate does not suspend the pages it wraps. Until
// the session is known (and in the prerendered HTML) it shows a skeleton, with the page
// rendered but hidden (see below).

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ShieldXIcon, TriangleAlertIcon } from "lucide-react";
import { PageContainer } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import type { Role } from "@/lib/navigation";
import type { AuthErrorCode } from "../lib/errors";
import { currentReturnTo } from "../lib/return-to";
import { authRoutes } from "../lib/routes";
import { useSession } from "./session-provider";

type RoleGateProps = {
  /** The roles that may open the area. */
  allow: readonly Role[];
  children: React.ReactNode;
};

export function RoleGate({ allow, children }: RoleGateProps) {
  const { state, role, reload } = useSession();
  const router = useRouter();

  // Signed out: sign in, then come back here. Not right after "Sign out", which goes home.
  const mustSignIn = state.status === "guest" && !state.signedOut;
  useEffect(() => {
    if (!mustSignIn) return;
    const returnTo = currentReturnTo(window.location, routing.locales);
    router.replace({ pathname: authRoutes.login, query: { returnTo } });
  }, [mustSignIn, router]);

  const allowed = state.status === "user" && allow.includes(role);

  return (
    <>
      {allowed ? null : state.status === "user" ? (
        <AccessDenied />
      ) : state.status === "error" ? (
        <SessionError code={state.code} onRetry={reload} />
      ) : (
        <GateSkeleton />
      )}
      {/* The page always stays in the rendered tree: Next.js validates every segment for
          instant navigation, and a layout that drops {children} (or hides it in a hidden
          <Activity>, which is not server-rendered) fails that check. It is display:none until
          the role is confirmed. Its own API calls may still run meanwhile and get the
          backend's 401/403, which is harmless: the backend decides, not this gate. */}
      <div className={allowed ? "contents" : "hidden"}>{children}</div>
    </>
  );
}

function GateSkeleton() {
  return (
    <PageContainer aria-busy="true">
      <Skeleton className="h-12 w-2/3 rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </PageContainer>
  );
}

function AccessDenied() {
  const t = useTranslations("Auth.guard");
  return (
    <PageContainer>
      <Empty role="alert" className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ShieldXIcon />
          </EmptyMedia>
          <EmptyTitle>{t("deniedTitle")}</EmptyTitle>
          <EmptyDescription>{t("deniedDescription")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild shape="pill">
            <Link href="/">{t("home")}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </PageContainer>
  );
}

type SessionErrorProps = { code: AuthErrorCode; onRetry: () => Promise<void> };

function SessionError({ code, onRetry }: SessionErrorProps) {
  const t = useTranslations("Auth");
  return (
    <PageContainer>
      <Empty role="alert" className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlertIcon className="text-destructive" />
          </EmptyMedia>
          <EmptyTitle>{t("guard.errorTitle")}</EmptyTitle>
          <EmptyDescription>{t(`errors.${code}`)}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={() => void onRetry()}>
            {t("guard.tryAgain")}
          </Button>
        </EmptyContent>
      </Empty>
    </PageContainer>
  );
}
