// The shared states (src/components/common/state-panels.tsx) with the Flights texts and the
// flight sign-in route, so the flight pages keep their imports and props (GEN-04, GEN-16,
// ACC-10).

import { useTranslations } from "next-intl";
import {
  ErrorState as SharedErrorState,
  SignInPrompt as SharedSignInPrompt,
} from "@/components/common/state-panels";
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
  const t = useTranslations("Flights.states");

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
