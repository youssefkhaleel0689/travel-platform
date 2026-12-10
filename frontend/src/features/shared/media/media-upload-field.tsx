"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlusIcon, LoaderCircleIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { API_URL, ApiError } from "@/lib/api";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { MEDIA_LIMITS, type MediaTarget, type UploadedMedia } from "./types";

type MediaUploadFieldProps = {
  target: MediaTarget;
  value: UploadedMedia[];
  onChange: (media: UploadedMedia[]) => void;
  label?: string;
  maxFiles?: number;
  disabled?: boolean;
};

type HotelPhoto = UploadedMedia;
type HotelResponse = { photos: HotelPhoto[] };

const MAX_BYTES = 5 * 1024 * 1024;

function endpoint(target: MediaTarget) {
  const id = encodeURIComponent(target.id);
  if (target.type === "POST") return `/api/posts/${id}/images`;
  if (target.type === "ACTIVITY") return `/api/activities/${id}/images`;
  if (target.type === "HOTEL") return `/api/hotels/${id}/photos`;
  return `/api/airlines/${id}/logo`;
}

async function upload(target: MediaTarget, file: File): Promise<UploadedMedia[]> {
  const body = new FormData();
  body.append("file", file);
  const path = endpoint(target);
  const response = await fetch(`${API_URL}${path}`, {
    method: target.type === "AIRLINE" ? "PUT" : "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
    body,
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { code?: unknown; message?: unknown } | null;
    const code = typeof payload?.code === "string" ? payload.code : "UNKNOWN_ERROR";
    throw new ApiError(response.status, code, [], path);
  }
  if (target.type === "HOTEL") {
    const result = (await response.json()) as HotelResponse;
    return result.photos;
  }
  const item = (await response.json()) as UploadedMedia;
  return [item];
}

async function remove(target: MediaTarget, mediaId: string): Promise<UploadedMedia[] | null> {
  const id = encodeURIComponent(target.id);
  const media = encodeURIComponent(mediaId);
  let path = "";
  if (target.type === "POST") path = `/api/posts/${id}/images/${media}`;
  if (target.type === "ACTIVITY") path = `/api/activities/${id}/images/${media}`;
  if (target.type === "HOTEL") path = `/api/hotels/${id}/photos/${media}`;
  if (target.type === "AIRLINE") path = `/api/airlines/${id}/logo`;
  const response = await fetch(`${API_URL}${path}`, {
    method: "DELETE",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { code?: unknown } | null;
    throw new ApiError(response.status, typeof payload?.code === "string" ? payload.code : "UNKNOWN_ERROR", [], path);
  }
  if (target.type === "POST" || target.type === "ACTIVITY") return null;
  if (target.type === "HOTEL") return ((await response.json()) as HotelResponse).photos;
  return [];
}

export function MediaUploadField({
  target,
  value,
  onChange,
  label,
  maxFiles = MEDIA_LIMITS[target.type],
  disabled = false,
}: MediaUploadFieldProps) {
  const t = useTranslations("Community.media");
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const canAdd = target.type === "AIRLINE" || value.length < maxFiles;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!(["image/jpeg", "image/png"] as string[]).includes(file.type)) {
      toast.error(t("invalidType"));
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error(t("tooLarge"));
      return;
    }
    setBusy(true);
    try {
      const updated = await upload(target, file);
      onChange(target.type === "POST" || target.type === "ACTIVITY" ? [...value, ...updated] : updated);
      toast.success(t("uploaded"));
    } catch (error) {
      toast.error(t(error instanceof ApiError ? `errors.${error.code}` : "errors.UNKNOWN_ERROR"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function handleRemove(item: UploadedMedia) {
    setBusy(true);
    try {
      const updated = await remove(target, item.id);
      onChange(updated ?? value.filter((entry) => entry.id !== item.id));
      toast.success(t("removed"));
    } catch (error) {
      toast.error(t(error instanceof ApiError ? `errors.${error.code}` : "errors.UNKNOWN_ERROR"));
      throw error;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Field>
      <FieldLabel>{label ?? t("label")}</FieldLabel>
      <FieldDescription>{t("description", { count: maxFiles })}</FieldDescription>
      {value.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={t("currentImages")}>
          {value.map((item) => (
            <li key={item.id} className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-card">
              {item.url ? (
                <Image src={`${API_URL}${item.url}`} alt="" fill unoptimized sizes="(max-width: 640px) 50vw, 220px" className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">{t("refreshAfterUpload")}</div>
              )}
              <ConfirmDialog
                title={t("removeTitle")}
                description={t("removeDescription")}
                confirmLabel={t("remove")}
                cancelLabel={t("cancel")}
                onConfirm={() => handleRemove(item)}
                trigger={
                  <Button type="button" variant="destructive" size="icon-sm" aria-label={t("removeImage")} disabled={busy || disabled} className="absolute end-2 top-2">
                    <Trash2Icon />
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      ) : null}
      <input ref={input} type="file" accept="image/jpeg,image/png" className="sr-only" disabled={busy || disabled || !canAdd} onChange={(event) => void handleFile(event.target.files?.[0])} />
      <Button type="button" variant="outline" className="w-fit" disabled={busy || disabled || !canAdd} onClick={() => input.current?.click()}>
        {busy ? <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" /> : value.length ? <UploadIcon /> : <ImagePlusIcon />}
        {t("choose", { remaining: Math.max(0, maxFiles - value.length) })}
      </Button>
      <FieldError />
    </Field>
  );
}
