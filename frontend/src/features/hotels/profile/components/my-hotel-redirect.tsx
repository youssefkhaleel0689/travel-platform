"use client";

// HTL-01, ACC-11: the hotel moderator's menu entry (/hotels/manage) has no hotel id. This
// asks GET /api/my-hotel which hotel the signed-in moderator is assigned to, then replaces
// the page with that hotel's dashboard (Ziad, B2), so Back does not return here. The hotel
// always comes from the backend's assignment, never from the URL.

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { errorCodeOf, isSignInError, type HotelProfileErrorCode } from "../lib/errors";
import { getMyHotel } from "../lib/queries";
import { hotelProfileRoutes, signInHref } from "../lib/routes";

type State =
  { kind: "loading" } | { kind: "signedOut" } | { kind: "error"; code: HotelProfileErrorCode };

// Retrying cannot change these: the account is not a hotel moderator, or has no hotel yet.
const FINAL: readonly HotelProfileErrorCode[] = [
  "NO_HOTEL_ASSIGNED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
];

export function MyHotelRedirect() {
  const t = useTranslations("HotelProfile");
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getMyHotel()
      .then((hotel) => {
        if (active) router.replace(hotelProfileRoutes.operations(hotel.id));
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isSignInError(error)
            ? { kind: "signedOut" }
            : { kind: "error", code: errorCodeOf(error) },
        );
      });
    return () => {
      active = false;
    };
  }, [attempt, router]);

  if (state.kind === "loading") {
    return (
      <div role="status" className="flex flex-col gap-3">
        <p className="text-muted-foreground">{t("myHotel.opening")}</p>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (state.kind === "signedOut") {
    return (
      <SignInPrompt
        title={t("states.signInTitle")}
        description={t("states.signInDescription")}
        signInLabel={t("states.signIn")}
        href={signInHref(hotelProfileRoutes.manage)}
      />
    );
  }

  if (state.code === "NO_HOTEL_ASSIGNED") {
    return (
      <ErrorState title={t("myHotel.noHotelTitle")} description={t("myHotel.noHotelDescription")} />
    );
  }

  if (state.code === "FORBIDDEN") {
    return (
      <ErrorState
        title={t("myHotel.notModeratorTitle")}
        description={t("myHotel.notModeratorDescription")}
      />
    );
  }

  return (
    <ErrorState
      title={t("states.errorTitle")}
      description={t(`errors.${state.code}`)}
      action={
        FINAL.includes(state.code) ? null : (
          <Button
            variant="outline"
            onClick={() => {
              setState({ kind: "loading" });
              setAttempt((value) => value + 1);
            }}
          >
            {t("states.tryAgain")}
          </Button>
        )
      }
    />
  );
}
