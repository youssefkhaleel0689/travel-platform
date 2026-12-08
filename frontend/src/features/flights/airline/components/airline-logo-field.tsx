"use client";

// FLT-01, GEN-08: the airline logo, one JPG or PNG of at most 5 MB.
// LOCAL STUB of Fares' shared MediaUploadField (D2, contract: target type, max files,
// current values, onChange). It talks to the same endpoints and keeps the same limits;
// replace it with <MediaUploadField targetType="AIRLINE" maxFiles={1} ...> when that merges.

import { useId, useRef, useState } from "react";
import { ImageIcon, Loader2Icon, Trash2Icon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";
import { apiUrl } from "../lib/api";
import { errorCodeOf } from "../lib/errors";
import { removeAirlineLogo, uploadAirlineLogo } from "../lib/queries";
import type { Airline } from "../lib/types";
import { FormAlert } from "./states";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png"];

type AirlineLogoFieldProps = {
  airline: Airline;
  /** Called with the new logo path, or null once removed. */
  onChange: (logo: string | null) => void;
  disabled?: boolean;
};

export function AirlineLogoField({ airline, onChange, disabled }: AirlineLogoFieldProps) {
  const t = useTranslations("Airline.logo");
  const tErrors = useTranslations("Airline.errors");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Changes after each upload so the browser does not keep showing the old image.
  const [version, setVersion] = useState(0);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    if (!TYPES.includes(file.type)) {
      setProblem(tErrors("INVALID_FILE_TYPE"));
      return;
    }
    if (file.size > MAX_BYTES) {
      setProblem(tErrors("FILE_TOO_LARGE"));
      return;
    }
    setPending(true);
    try {
      const logo = await uploadAirlineLogo(airline.id, file);
      setVersion((value) => value + 1);
      onChange(logo.url);
      toast.success(t("uploaded"));
    } catch (error) {
      setProblem(tErrors(errorCodeOf(error)));
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onRemove() {
    try {
      await removeAirlineLogo(airline.id);
      onChange(null);
      toast.success(t("removed"));
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
      throw error;
    }
  }

  const busy = disabled || pending;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
        {airline.logo ? (
          // A plain <img>: the logo is served by the backend on another origin.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`${apiUrl(airline.logo)}?v=${version}`}
            alt={t("alt", { name: airline.name })}
            className="size-full object-contain"
          />
        ) : (
          <ImageIcon aria-hidden="true" className="size-8 text-muted-foreground" />
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png"
            className="sr-only"
            disabled={busy}
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {pending ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
            ) : (
              <UploadIcon data-icon="inline-start" />
            )}
            {airline.logo ? t("replace") : t("upload")}
          </Button>
          {airline.logo ? (
            <ConfirmDialog
              title={t("removeTitle")}
              description={t("removeDescription")}
              confirmLabel={t("remove")}
              onConfirm={onRemove}
              trigger={
                <Button type="button" variant="ghost" disabled={busy}>
                  <Trash2Icon data-icon="inline-start" />
                  {t("remove")}
                </Button>
              }
            />
          ) : null}
        </div>
        <FieldDescription>{t("hint")}</FieldDescription>
        {problem ? <FormAlert>{problem}</FormAlert> : null}
      </div>
    </div>
  );
}
