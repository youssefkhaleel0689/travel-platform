"use client";

// HTL-01, GEN-08: the hotel photos, up to 5 JPG or PNG images of at most 5 MB each.
// LOCAL STUB of Fares' shared MediaUploadField (D2, contract: target type, max files,
// current values, onChange). It talks to the same endpoints and keeps the same limits;
// replace it with <MediaUploadField targetType="HOTEL" maxFiles={5} ...> when that merges.
// Only the hotel's assigned moderator can upload or remove photos (the backend checks it).

import { useId, useRef, useState } from "react";
import { ImageIcon, ImagePlusIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";
import { apiUrl } from "../lib/api";
import { errorCodeOf } from "../lib/errors";
import { removeHotelPhoto, uploadHotelPhoto } from "../lib/queries";
import { HOTEL_LIMITS, type Hotel } from "../lib/types";
import { FormAlert } from "./states";

const TYPES = ["image/jpeg", "image/png"];

type HotelPhotosFieldProps = {
  hotel: Hotel;
  /** Called with the hotel the backend returned after each upload or removal. */
  onChange: (hotel: Hotel) => void;
  disabled?: boolean;
};

export function HotelPhotosField({ hotel, onChange, disabled }: HotelPhotosFieldProps) {
  const t = useTranslations("HotelProfile.photos");
  const tErrors = useTranslations("HotelProfile.errors");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const count = hotel.photos.length;
  const full = count >= HOTEL_LIMITS.photosMax;

  async function onFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    setProblem(null);

    // Checked here for usability only (GEN-13): the backend checks the real file type too.
    const room = HOTEL_LIMITS.photosMax - count;
    if (files.length > room) {
      setProblem(t("tooMany", { count: room }));
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    const wrongType = files.find((file) => !TYPES.includes(file.type));
    const tooLarge = files.find((file) => file.size > HOTEL_LIMITS.photoMaxBytes);
    if (wrongType || tooLarge) {
      setProblem(tErrors(wrongType ? "INVALID_FILE_TYPE" : "FILE_TOO_LARGE"));
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    // One request per photo, in order; each answer is the whole hotel with its photos.
    setPending(true);
    let uploaded = 0;
    try {
      for (const file of files) {
        onChange(await uploadHotelPhoto(hotel.id, file));
        uploaded += 1;
      }
      toast.success(t("uploaded", { count: uploaded }));
    } catch (error) {
      if (uploaded > 0) toast.success(t("uploaded", { count: uploaded }));
      setProblem(tErrors(errorCodeOf(error)));
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onRemove(photoId: string) {
    try {
      onChange(await removeHotelPhoto(hotel.id, photoId));
      toast.success(t("removed"));
    } catch (error) {
      toast.error(tErrors(errorCodeOf(error)));
      throw error;
    }
  }

  const busy = disabled || pending;

  return (
    <div className="flex flex-col gap-3">
      {count === 0 ? (
        <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-background p-6 text-center">
          <ImageIcon aria-hidden="true" className="size-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {hotel.photos.map((photo, index) => (
            <li
              key={photo.id}
              className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-background"
            >
              {/* A plain <img>: the photo is served by the backend on another origin. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={apiUrl(photo.url)}
                alt={t("alt", { index: index + 1, name: hotel.name })}
                className="size-full object-cover"
              />
              <div className="absolute end-2 top-2">
                <ConfirmDialog
                  title={t("removeTitle")}
                  description={t("removeDescription")}
                  confirmLabel={t("remove")}
                  onConfirm={() => onRemove(photo.id)}
                  trigger={
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon-sm"
                      disabled={busy}
                      aria-label={t("removeLabel", { index: index + 1 })}
                    >
                      <Trash2Icon />
                    </Button>
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png"
          multiple
          className="sr-only"
          disabled={busy || full}
          onChange={(event) => void onFiles(event.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          disabled={busy || full}
          onClick={() => inputRef.current?.click()}
        >
          {pending ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <ImagePlusIcon data-icon="inline-start" />
          )}
          {pending ? t("uploading") : t("add")}
        </Button>
        <span dir="ltr" className="font-mono text-sm text-muted-foreground tabular-nums">
          {count} / {HOTEL_LIMITS.photosMax}
        </span>
      </div>
      <FieldDescription>{full ? t("full") : t("hint")}</FieldDescription>
      {problem ? <FormAlert>{problem}</FormAlert> : null}
    </div>
  );
}
