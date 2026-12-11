// Full-width states of the itinerary pages (GEN-04): the shared error and sign-in panels
// (src/components/common/state-panels.tsx) with the Itineraries texts, and "not found" (a
// missing itinerary, or someone else's: the API answers both with 404).

import { MapIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ErrorState as SharedErrorState,
  SignInPrompt as SharedSignInPrompt,
} from "@/components/common/state-panels";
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
    <SharedErrorState
      title={t("states.errorTitle")}
      description={t(`errors.${code}`)}
      action={action}
      className={className}
    />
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
    <SharedSignInPrompt
      title={t("signInTitle")}
      description={t("signInDescription")}
      signInLabel={t("signIn")}
      href={signInHref(returnTo)}
      className={className}
    />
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
