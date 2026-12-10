// Full-width states shared by the traveller pages (GEN-04, GEN-16): an error with an icon and
// words, and the prompt to sign in before an action that needs an account (ACC-10). The texts
// and the sign-in link come from the caller's own messages and routes.

import { LogInIcon, TriangleAlertIcon } from "lucide-react";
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

type ErrorStateProps = {
  title: React.ReactNode;
  /** The translated error, by its code; never the backend's message. */
  description: React.ReactNode;
  /** A way out: retry, back to search. */
  action?: React.ReactNode;
  className?: string;
};

/** An error with an icon and words, never colour alone (DESIGN.md). */
export function ErrorState({ title, description, action, className }: ErrorStateProps) {
  return (
    <Empty role="alert" className={cn("border border-border", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TriangleAlertIcon className="text-destructive" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}

type SignInPromptProps = {
  title: React.ReactNode;
  description: React.ReactNode;
  /** The button text, e.g. "Sign in". */
  signInLabel: React.ReactNode;
  /** The sign-in page, coming back to the current page afterwards. */
  href: React.ComponentProps<typeof Link>["href"];
  className?: string;
};

export function SignInPrompt({
  title,
  description,
  signInLabel,
  href,
  className,
}: SignInPromptProps) {
  return (
    <Empty className={cn("border border-border", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LogInIcon className="rtl:rotate-180" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild shape="pill">
          <Link href={href}>{signInLabel}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
