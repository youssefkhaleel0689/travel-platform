"use client";

// The airline or hotel a new moderator manages (ACC-13), picked by name instead of typed as
// an id. The list is loaded for the chosen role: GET /api/airlines or GET /api/hotels (admin
// only, every page). Deactivated providers are listed but cannot be picked, because the
// backend refuses a moderator for them (PROVIDER_DEACTIVATED).

import { useEffect, useEffectEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link } from "@/i18n/navigation";
import { getProviderOptions, type ModeratorRole, type ProviderOption } from "../lib/api";
import { errorCodeOf, isForbidden, isSignInError, type AdminAccountErrorCode } from "../lib/errors";

/** The answer for one request (role and attempt); any other request is still loading. */
type LoadState =
  | { request: string; kind: "error"; code: AdminAccountErrorCode }
  | { request: string; kind: "loaded"; options: ProviderOption[] };

type ProviderSelectProps = {
  id: string;
  role: ModeratorRole;
  value: string;
  onChange: (providerId: string) => void;
  /** The admin's session ended, or the account is not an admin. */
  onAccessLost: (kind: "signedOut" | "forbidden") => void;
  disabled?: boolean;
  invalid?: { "aria-invalid"?: true; "aria-describedby"?: string };
};

// Where an admin creates the provider first when there is none yet.
const NEW_PROVIDER_HREF = { AIRLINE_MODERATOR: "/admin/airlines/new", HOTEL_MODERATOR: "/admin/hotels/new" } as const;

export function ProviderSelect({
  id,
  role,
  value,
  onChange,
  onAccessLost,
  disabled,
  invalid,
}: ProviderSelectProps) {
  const t = useTranslations("AdminAccounts.newModerator.provider");
  const tErrors = useTranslations("AdminAccounts.errors");
  const [answer, setAnswer] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const request = `${role}:${attempt}`;
  const state = answer?.request === request ? answer : { kind: "loading" as const };
  // The parent's callbacks may change every render; the list must load once per role.
  const accessLost = useEffectEvent((kind: "signedOut" | "forbidden") => onAccessLost(kind));
  const clear = useEffectEvent(() => onChange(""));

  useEffect(() => {
    let active = true;
    getProviderOptions(role)
      .then((options) => {
        if (active) setAnswer({ request, kind: "loaded", options });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isSignInError(error)) return accessLost("signedOut");
        if (isForbidden(error)) return accessLost("forbidden");
        setAnswer({ request, kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [role, request]);

  // A provider given in the URL (?providerId=…) that is not in the list, or not pickable,
  // is dropped rather than sent: the admin picks one from the list instead.
  const options = state.kind === "loaded" ? state.options : null;
  useEffect(() => {
    if (!options || !value) return;
    if (!options.some((option) => option.id === value && option.active)) clear();
  }, [options, value]);

  // Providers can share a name and address (test data does); then the end of the id tells
  // them apart, so two entries never look the same.
  const seen = new Map<string, number>();
  for (const option of options ?? []) {
    const key = `${option.name}\u0000${option.detail}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const ambiguous = (option: ProviderOption) =>
    (seen.get(`${option.name}\u0000${option.detail}`) ?? 0) > 1;

  if (state.kind === "error") {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 text-sm text-destructive">
        <p>{t("loadFailed", { reason: tErrors(state.code) })}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  if (options && options.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
        <p>{role === "AIRLINE_MODERATOR" ? t("noAirlines") : t("noHotels")}</p>
        <Button asChild variant="outline" size="sm">
          <Link href={NEW_PROVIDER_HREF[role]}>
            {role === "AIRLINE_MODERATOR" ? t("createAirline") : t("createHotel")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <Select
      value={value}
      onValueChange={onChange}
      disabled={disabled || !options}
    >
      <SelectTrigger id={id} className="w-full data-[size=default]:h-10" {...invalid}>
        <SelectValue
          placeholder={
            options
              ? role === "AIRLINE_MODERATOR"
                ? t("pickAirline")
                : t("pickHotel")
              : t("loading")
          }
        />
      </SelectTrigger>
      {/* As wide as the field, never the longest name: long names are cut with an ellipsis. */}
      <SelectContent position="popper" className="max-h-80 w-(--radix-select-trigger-width)">
        {(options ?? []).map((option) => (
          <SelectItem
            key={option.id}
            value={option.id}
            disabled={!option.active}
            className="[&>span:last-child]:min-w-0 [&>span:last-child]:flex-1"
          >
            <span className="flex w-full min-w-0 items-baseline gap-2">
              <bdi className="max-w-full shrink-0 truncate">{option.name}</bdi>
              <span className="min-w-0 truncate text-xs text-muted-foreground" dir="auto">
                {option.active ? option.detail : t("deactivated")}
              </span>
              {ambiguous(option) ? (
                <span className="shrink-0 font-mono text-xs text-muted-foreground" dir="ltr">
                  …{option.id.slice(-6)}
                </span>
              ) : null}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
