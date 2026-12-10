"use client";

// ITN-12 / GEN-08: images of an activity (JPG or PNG, 5 MB each, at most 5).
//
// Stand-in for Fares's shared MediaUploadField (Frontend Delivery Plan v2.1, contract:
// target type, max files, current values, onChange). It takes the same props, so when his
// component merges, swap the import in day-timeline.tsx and delete this file.

import { useRef, useState } from "react";
import { ImagePlusIcon, Loader2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { apiUrl } from "../lib/api";
import { errorCodeOf } from "../lib/errors";
import { deleteActivityImage, uploadActivityImage } from "../lib/queries";
import {
  IMAGE_TYPES,
  MAX_ACTIVITY_IMAGES,
  MAX_IMAGE_BYTES,
  type ActivityImage,
} from "../lib/types";

type MediaUploadFieldProps = {
  targetType: "ACTIVITY";
  targetId: string;
  maxFiles: number;
  value: ActivityImage[];
  onChange: (images: ActivityImage[]) => void;
  /** Read-only: thumbnails only (public view). */
  readOnly?: boolean;
  /** Names the images for screen readers, e.g. the activity's name. */
  label: string;
};

export function MediaUploadField({
  targetId,
  maxFiles = MAX_ACTIVITY_IMAGES,
  value,
  onChange,
  readOnly = false,
  label,
}: MediaUploadFieldProps) {
  const t = useTranslations("Itineraries.images");
  const tErrors = useTranslations("Itineraries.errors");
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  if (readOnly && value.length === 0) return null;

  async function onFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const room = maxFiles - value.length;
    if (files.length > room) toast.error(t("tooMany", { max: maxFiles }));

    const accepted = files.slice(0, Math.max(0, room)).filter((file) => {
      if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
        toast.error(tErrors("INVALID_FILE_TYPE"), { description: file.name });
        return false;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(tErrors("FILE_TOO_LARGE"), { description: file.name });
        return false;
      }
      return true;
    });
    if (accepted.length === 0) return;

    setUploading(true);
    let images = value;
    for (const file of accepted) {
      try {
        const image = await uploadActivityImage(targetId, file);
        images = [...images, image];
        onChange(images);
      } catch (error) {
        toast.error(t("uploadFailed"), {
          description: `${file.name}: ${tErrors(errorCodeOf(error))}`,
        });
      }
    }
    setUploading(false);
  }

  async function remove(image: ActivityImage) {
    try {
      await deleteActivityImage(targetId, image.id);
      onChange(value.filter((item) => item.id !== image.id));
      toast.success(t("removed"));
    } catch (error) {
      toast.error(t("removeFailed"), { description: tErrors(errorCodeOf(error)) });
      throw error;
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul className="flex flex-wrap gap-2" aria-label={t("listLabel", { name: label })}>
        {value.map((image, index) => (
          <li key={image.id} className="relative">
            {/* Served by the backend with the owner's cookie (private itineraries), so next/image's optimizer cannot fetch it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={apiUrl(image.url)}
              alt={t("alt", { name: label, number: index + 1 })}
              loading="lazy"
              className="size-20 rounded-lg border border-border object-cover"
            />
            {readOnly ? null : (
              <ConfirmDialog
                title={t("removeTitle")}
                description={t("removeDescription")}
                confirmLabel={t("remove")}
                onConfirm={() => remove(image)}
                trigger={
                  <Button
                    variant="secondary"
                    size="icon-xs"
                    shape="pill"
                    className="absolute -end-1.5 -top-1.5 border border-border"
                    aria-label={t("removeLabel", { number: index + 1 })}
                  >
                    <XIcon />
                  </Button>
                }
              />
            )}
          </li>
        ))}
      </ul>
      {readOnly || value.length >= maxFiles ? null : (
        <>
          <input
            ref={input}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFiles}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            aria-busy={uploading || undefined}
            onClick={() => input.current?.click()}
          >
            {uploading ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin motion-reduce:animate-none" />
            ) : (
              <ImagePlusIcon data-icon="inline-start" />
            )}
            {uploading ? t("uploading") : t("add", { count: value.length, max: maxFiles })}
          </Button>
        </>
      )}
    </div>
  );
}
