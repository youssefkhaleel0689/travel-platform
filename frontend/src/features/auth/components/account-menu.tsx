"use client";

// The account button in the TopNav (ACC-04, ACC-06): "Sign in" and "Create account" for a
// visitor; the name, email and "Sign out" for a signed-in user. Sign-in links come back to the
// current page, read from the browser at click time so the menu never subscribes to the
// pathname (Cache Components, see with-pathname.tsx).

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { LogInIcon, LogOutIcon, UserPlusIcon, UserRoundIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { currentReturnTo } from "../lib/return-to";
import { authRoutes } from "../lib/routes";
import { useSession } from "./session-provider";

export function AccountMenu() {
  const t = useTranslations("Auth.menu");
  const tRole = useTranslations("Auth.roles");
  const { state, signOut } = useSession();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const goTo = (pathname: string) => {
    const returnTo = currentReturnTo(window.location, routing.locales);
    router.push({ pathname, query: { returnTo } });
  };

  const onSignOut = () => {
    startTransition(async () => {
      try {
        await signOut();
        toast.success(t("signedOut"));
        router.replace("/");
      } catch {
        toast.error(t("signOutFailed"));
      }
    });
  };

  const signedIn = state.status === "user";

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={signedIn ? t("account") : t("signIn")}
          disabled={state.status === "loading" || isPending}
        >
          <UserRoundIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {signedIn ? (
          <>
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <bdi className="truncate font-medium text-foreground">{state.user.name}</bdi>
              <span dir="ltr" className="truncate text-start text-xs text-muted-foreground">
                {state.user.email}
              </span>
              <span className="text-xs text-muted-foreground">{tRole(state.user.role)}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onSignOut} disabled={isPending}>
              <LogOutIcon className="rtl:rotate-180" />
              {t("signOut")}
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => goTo(authRoutes.login)}>
              <LogInIcon className="rtl:rotate-180" />
              {t("signIn")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => goTo(authRoutes.register)}>
              <UserPlusIcon />
              {t("register")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
