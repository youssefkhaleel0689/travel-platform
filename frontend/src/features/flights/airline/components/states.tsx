// Full-width states of the airline pages (GEN-04, GEN-16): loading, signed out, and a
// backend error translated by its code, with an icon and words (never colour alone).

import { LogInIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { signInHref } from "@/features/flights/customer/lib/routes";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { AirlineErrorCode } from "../lib/errors";
import type { LoadState } from "./use-load";

type ErrorStateProps = {
  code: AirlineErrorCode;
  onRetry?: () => void;
  className?: string;
};

export function AirlineErrorState({ code, onRetry, className }: ErrorStateProps) {
  const t = useTranslations("Airline");
  // Retrying cannot help when the account simply has no access.
  const retryable = !["FORBIDDEN", "NO_AIRLINE_ASSIGNED", "FLIGHT_NOT_FOUND"].includes(code);

  return (
    <Empty role="alert" className={cn("border border-border", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlertIcon className="text-destructive" />
        </EmptyMedia>
        <EmptyTitle>{t("states.errorTitle")}</EmptyTitle>
        <EmptyDescription>{t(`errors.${code}`)}</EmptyDescription>
      </EmptyHeader>
      {onRetry && retryable ? (
        <EmptyContent>
          <Button variant="outline" onClick={onRetry}>
            {t("states.tryAgain")}
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}

type LoadGateProps<T> = {
  state: LoadState<T>;
  /** The page to return to after signing in, without the locale. */
  returnTo: string;
  onRetry: () => void;
  /** Skeleton height while loading. */
  skeletonClassName?: string;
  children: (data: T) => React.ReactNode;
};

/** Renders the loaded data, or the loading, signed-out or error state. */
export function LoadGate<T>({
  state,
  returnTo,
  onRetry,
  skeletonClassName = "h-64",
  children,
}: LoadGateProps<T>) {
  if (state.kind === "loading") {
    return <Skeleton className={cn("w-full rounded-xl", skeletonClassName)} />;
  }
  if (state.kind === "signedOut") return <AirlineSignInPrompt returnTo={returnTo} />;
  if (state.kind === "error") return <AirlineErrorState code={state.code} onRetry={onRetry} />;
  return <>{children(state.data)}</>;
}

/** The prompt to sign in first (ACC-10), coming back to `returnTo` afterwards. */
export function AirlineSignInPrompt({ returnTo }: { returnTo: string }) {
  const t = useTranslations("Airline.states");
  return (
    <Empty className="border border-border">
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

/** A form-level error under a form's fields: icon and words. */
export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
