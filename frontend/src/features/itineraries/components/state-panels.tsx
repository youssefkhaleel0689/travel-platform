// Full-width states shared by the itinerary pages (GEN-04): a backend error translated by
// its code, the prompt to sign in, and "not found" (a missing itinerary, or someone else's:
// the API answers both with 404).

import { LogInIcon, MapIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";
import type { ItineraryErrorCode } from "../lib/errors";
import { signInHref } from "../lib/routes";

type ErrorStateProps = {
  code: ItineraryErrorCode;
  /** A way out: retry, back to the list. */
  action?: React.ReactNode;
  className?: string;
};

/** An error with an icon and words, never colour alone (DESIGN.md). */
export function ErrorState({ code, action, className }: ErrorStateProps) {
  const t = useTranslations("Itineraries");

  return (
    <Empty role="alert" className={cn("border border-border", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlertIcon className="text-destructive" />
        </EmptyMedia>
        <EmptyTitle>{t("states.errorTitle")}</EmptyTitle>
        <EmptyDescription>{t(`errors.${code}`)}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}

type SignInPromptProps = {
  /** The page to come back to after signing in, without the locale. */
  returnTo: string;
  className?: string;
};

export function SignInPrompt({ returnTo, className }: SignInPromptProps) {
  const t = useTranslations("Itineraries.states");

  return (
    <Empty className={cn("border border-border", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LogInIcon className="rtl:rotate-180" />
        </EmptyMedia>
        <EmptyTitle>{t("signInTitle")}</EmptyTitle>
        <EmptyDescription>{t("signInDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild shape="pill">
          <Link href={signInHref(returnTo)}>{t("signIn")}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

type NotFoundStateProps = {
  /** Where "Back" goes, e.g. My itineraries. */
  backHref: string;
  backLabel: string;
};

export function NotFoundState({ backHref, backLabel }: NotFoundStateProps) {
  const t = useTranslations("Itineraries.states");

  return (
    <Empty className="border border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MapIcon />
        </EmptyMedia>
        <EmptyTitle>{t("notFoundTitle")}</EmptyTitle>
        <EmptyDescription>{t("notFoundDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline" shape="pill">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
