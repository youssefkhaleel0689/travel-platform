"use client";

// Deactivate or reactivate an airline or hotel (ACC-15). Deactivating hides it from search and
// new bookings; its confirmed bookings stay valid, and its moderators and every traveller with
// an upcoming booking with it are notified (GEN-01). Both directions are confirmed first
// (GEN-03). There is no endpoint that lists airlines or hotels, so the provider is named by
// its id; its moderators' suspension is on the accounts page.

import { useState, type FormEvent } from "react";
import { Building2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DataLabel } from "@/components/common/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PROVIDER_TYPES, setProviderActive, type ProviderStatus, type ProviderType } from "../lib/api";
import { errorCodeOf, isForbidden, isSignInError, type AdminAccountErrorCode } from "../lib/errors";
import { isObjectId } from "../lib/query";
import { adminAccountRoutes } from "../lib/routes";
import { AccessState, FormAlert } from "./admin-shared";

type Intent = "deactivate" | "reactivate";

export function ProvidersPanel() {
  const t = useTranslations("AdminAccounts.providers");
  const tErrors = useTranslations("AdminAccounts.errors");
  const locale = useLocale();
  const [type, setType] = useState<ProviderType>("airline");
  const [id, setId] = useState("");
  const [idProblem, setIdProblem] = useState<"required" | "idFormat" | "notFound" | null>(null);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [formError, setFormError] = useState<AdminAccountErrorCode | null>(null);
  const [access, setAccess] = useState<"signedOut" | "forbidden" | null>(null);
  const [result, setResult] = useState<ProviderStatus | null>(null);

  if (access) return <AccessState kind={access} returnTo={adminAccountRoutes.providers} />;

  function ask(next: Intent) {
    return (event: FormEvent) => {
      event.preventDefault();
      setFormError(null);
      const trimmed = id.trim();
      if (!trimmed) return setIdProblem("required");
      if (!isObjectId(trimmed)) return setIdProblem("idFormat");
      setIdProblem(null);
      setIntent(next);
    };
  }

  async function run() {
    if (!intent) return;
    try {
      const status = await setProviderActive(type, id.trim(), intent === "reactivate");
      setResult(status);
      setIntent(null);
      toast.success(t(intent === "deactivate" ? "deactivated" : "reactivated", { name: status.name }));
    } catch (error) {
      if (isSignInError(error)) {
        setIntent(null);
        setAccess("signedOut");
        return;
      }
      if (isForbidden(error)) {
        setIntent(null);
        setAccess("forbidden");
        return;
      }
      const code = errorCodeOf(error);
      if (code === "AIRLINE_NOT_FOUND" || code === "HOTEL_NOT_FOUND") {
        // Nothing to retry in the dialog: close it and point at the ID field.
        setIntent(null);
        setIdProblem("notFound");
        toast.error(tErrors(code));
        return;
      }
      setFormError(code);
      toast.error(tErrors(code));
      throw error;
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={ask("deactivate")} className="flex flex-col gap-6">
            <div className="grid gap-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <Field>
                <FieldLabel htmlFor="provider-type">{t("type")}</FieldLabel>
                <Select value={type} onValueChange={(value) => setType(value as ProviderType)}>
                  <SelectTrigger id="provider-type" className="w-full data-[size=default]:h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVIDER_TYPES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`types.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field data-invalid={idProblem ? true : undefined}>
                <FieldLabel htmlFor="provider-id">{t("id")}</FieldLabel>
                <Input
                  id="provider-id"
                  dir="ltr"
                  value={id}
                  maxLength={24}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono"
                  onChange={(event) => {
                    setId(event.target.value);
                    setIdProblem(null);
                  }}
                  {...(idProblem
                    ? { "aria-invalid": true as const, "aria-describedby": "provider-id-error" }
                    : {})}
                />
                <FieldDescription>{t("idHint")}</FieldDescription>
                {idProblem ? (
                  <FieldError id="provider-id-error">{t(`problems.${idProblem}`)}</FieldError>
                ) : null}
              </Field>
            </div>
            <ul className="list-disc ps-5 text-sm text-muted-foreground">
              <li>{t("effects.hidden")}</li>
              <li>{t("effects.bookings")}</li>
              <li>{t("effects.notified")}</li>
            </ul>
            {formError ? <FormAlert>{tErrors(formError)}</FormAlert> : null}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant="destructive">
                {t("deactivate")}
              </Button>
              <Button type="button" variant="outline" onClick={ask("reactivate")}>
                {t("reactivate")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {result ? (
        <Card aria-live="polite">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-3">
              <Building2Icon aria-hidden="true" className="size-5 text-muted-foreground" />
              <bdi>{result.name}</bdi>
              <Badge variant="outline">{t(`statuses.${result.status}`)}</Badge>
            </CardTitle>
            <CardDescription>{t(`types.${result.type}`)}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <DataLabel>{t("id")}</DataLabel>
              <p dir="ltr" className="text-start font-mono text-sm break-all">
                {result.id}
              </p>
            </div>
            <div>
              <DataLabel>{t("notified")}</DataLabel>
              <p className="font-mono">
                {new Intl.NumberFormat(locale, { numberingSystem: "latn" }).format(
                  result.notifiedUsers,
                )}
              </p>
            </div>
            {result.deactivatedAt ? (
              <div>
                <DataLabel>{t("deactivatedAt")}</DataLabel>
                <p>
                  <time dateTime={result.deactivatedAt}>
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                      numberingSystem: "latn",
                    }).format(new Date(result.deactivatedAt))}
                  </time>
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={intent !== null}
        onOpenChange={(open) => {
          if (!open) setIntent(null);
        }}
        variant={intent === "reactivate" ? "default" : "destructive"}
        title={intent ? t(`confirm.${intent}.title`, { type: t(`types.${type}`) }) : ""}
        description={intent ? t(`confirm.${intent}.description`) : ""}
        confirmLabel={intent ? t(`confirm.${intent}.action`) : ""}
        onConfirm={run}
      />
    </div>
  );
}
