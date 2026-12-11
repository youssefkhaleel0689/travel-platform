"use client";

// BON-02: the heart on a hotel or a public itinerary. Filled when saved; one request per click,
// shown at once and undone if the request fails (FavouritesProvider). A visitor gets a link to
// sign in that comes back to this page; other roles see nothing.

import { HeartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { currentReturnTo } from "@/features/auth/lib/return-to";
import { authRoutes } from "@/features/auth/lib/routes";
import { Link, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { FavouriteType } from "../lib/types";
import { useFavourites } from "./favourites-provider";

type FavouriteToggleProps = {
  type: FavouriteType;
  targetId: string;
  /** The hotel's name or the itinerary's title, for the button's accessible name. */
  name: string;
  className?: string;
};

export function FavouriteToggle({ type, targetId, name, className }: FavouriteToggleProps) {
  const t = useTranslations("Favourites.toggle");
  const favourites = useFavourites();
  const router = useRouter();

  if (favourites.status === "hidden") return null;

  if (favourites.status === "guest") {
    return (
      <Button asChild variant="outline" size="icon-lg" shape="pill" className={className}>
        <Link
          href={authRoutes.login}
          aria-label={t("signIn", { name })}
          title={t("signIn", { name })}
          // The page to come back to is read from the browser at click time, as in the account
          // menu, so the heart never subscribes to the pathname (Cache Components).
          onClick={(event) => {
            event.preventDefault();
            const returnTo = currentReturnTo(window.location, routing.locales);
            router.push({ pathname: authRoutes.login, query: { returnTo } });
          }}
        >
          <HeartIcon aria-hidden="true" />
        </Link>
      </Button>
    );
  }

  const saved = favourites.isSaved(type, targetId);
  const pending = favourites.isPending(type, targetId);

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-lg"
      shape="pill"
      className={className}
      aria-pressed={saved}
      aria-label={t("save", { name })}
      title={saved ? t("savedHint") : t("saveHint")}
      disabled={pending}
      onClick={() => favourites.toggle(type, targetId)}
    >
      <HeartIcon aria-hidden="true" className={cn(saved && "fill-current text-brand")} />
    </Button>
  );
}
