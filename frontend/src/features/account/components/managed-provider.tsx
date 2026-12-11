"use client";

// Profile (ACC-09, ACC-11): the airline or hotel a moderator manages, read from GET
// /api/my-airline or GET /api/my-hotel. A deactivated provider is still shown, marked as such;
// a moderator without one is told to ask an administrator. Other roles see nothing.

import { useEffect, useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataLabel } from "@/components/common/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { getManagedProvider, type ManagedProvider as Provider, type Profile } from "../lib/api";
import { errorCodeOf, type AccountErrorCode } from "../lib/errors";

type ModeratorRole = "AIRLINE_MODERATOR" | "HOTEL_MODERATOR";

type Answer =
  | { request: string; kind: "loaded"; provider: Provider }
  | { request: string; kind: "unassigned" }
  | { request: string; kind: "error"; code: AccountErrorCode };

const UNASSIGNED = ["NO_AIRLINE_ASSIGNED", "NO_HOTEL_ASSIGNED"];

function isModerator(role: Profile["role"]): role is ModeratorRole {
  return role === "AIRLINE_MODERATOR" || role === "HOTEL_MODERATOR";
}

export function ManagedProvider({ profile }: { profile: Profile }) {
  if (!isModerator(profile.role)) return null;
  return (
    <ManagedProviderRow
      key={`${profile.id}:${profile.role}`}
      role={profile.role}
      // Every protected route answers 403 PASSWORD_CHANGE_REQUIRED until then (ACC-07a).
      blocked={profile.mustChangePassword}
    />
  );
}

function ManagedProviderRow({ role, blocked }: { role: ModeratorRole; blocked: boolean }) {
  const t = useTranslations("Account.summary.provider");
  const tErrors = useTranslations("Account.errors");
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const request = `${role}:${attempt}`;
  const airline = role === "AIRLINE_MODERATOR";

  useEffect(() => {
    if (blocked) return;
    let current = true;
    getManagedProvider(role).then(
      (provider) => {
        if (current) setAnswer({ request, kind: "loaded", provider });
      },
      (error: unknown) => {
        if (!current) return;
        if (error instanceof ApiError && UNASSIGNED.includes(error.code)) {
          setAnswer({ request, kind: "unassigned" });
        } else {
          setAnswer({ request, kind: "error", code: errorCodeOf(error) });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [blocked, role, request]);

  const state = answer?.request === request ? answer : null;

  let body: React.ReactNode;
  if (blocked) {
    body = <p className="text-sm text-muted-foreground">{t("afterPassword")}</p>;
  } else if (state === null) {
    body = (
      <div className="flex flex-col gap-2 pt-1" aria-busy="true">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-56" />
      </div>
    );
  } else if (state.kind === "unassigned") {
    body = (
      <p className="text-sm text-muted-foreground">
        {airline ? t("noAirline") : t("noHotel")}
      </p>
    );
  } else if (state.kind === "error") {
    body = (
      <div role="alert" className="flex flex-col items-start gap-2">
        <p className="text-sm text-destructive">{tErrors(state.code)}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
          {t("retry")}
        </Button>
      </div>
    );
  } else {
    const { provider } = state;
    body = (
      <div className="flex flex-col items-start gap-1">
        <p className="flex flex-wrap items-center gap-2">
          <bdi className="break-words font-medium">{provider.name}</bdi>
          {provider.active ? null : <Badge variant="outline">{t("deactivated")}</Badge>}
        </p>
        <p className="text-sm break-words text-muted-foreground" dir="auto">
          {provider.detail}
        </p>
        {provider.active ? null : (
          <p className="text-sm text-muted-foreground">
            {airline ? t("airlineDeactivatedHint") : t("hotelDeactivatedHint")}
          </p>
        )}
        <Button asChild variant="link" size="sm" className="h-auto px-0">
          <Link href={airline ? "/airline" : "/hotels/manage"}>
            {airline ? t("openAirline") : t("openHotel")}
            <ArrowRightIcon aria-hidden="true" className="rtl:rotate-180" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <DataLabel>{airline ? t("airline") : t("hotel")}</DataLabel>
      {body}
    </div>
  );
}
