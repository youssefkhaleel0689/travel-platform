// Full-width states shared by the flight pages (GEN-04, GEN-16): a backend error translated
// by its code, and the prompt to sign in before a booking action (ACC-10).

import { LogInIcon, TriangleAlertIcon } from "lucide-react";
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
import type { FlightErrorCode } from "../lib/errors";
import { signInHref } from "../lib/routes";

type ErrorStateProps = {
  code: FlightErrorCode;
  /** A way out: retry, back to search. */
  action?: React.ReactNode;
  className?: string;
};

/** An error with an icon and words, never colour alone (DESIGN.md). */
export function ErrorState({ code, action, className }: ErrorStateProps) {
  const t = useTranslations("Flights");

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
  const t = useTranslations("Flights.states");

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
