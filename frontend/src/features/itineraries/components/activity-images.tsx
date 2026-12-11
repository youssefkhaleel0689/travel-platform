"use client";

// ITN-12 / GEN-08: images of an activity (JPG or PNG, 5 MB each, at most 5).
//
// The owner edits them with Fares's shared MediaUploadField (#114, in day-timeline.tsx): same
// endpoints (POST and DELETE /api/activities/:id/images), same limits. Everyone else sees the
// thumbnails below, as the shared field has no read-only mode.

import { useTranslations } from "next-intl";
import type { UploadedMedia } from "@/features/shared/media/types";
import { apiUrl } from "../lib/api";
import type { ActivityImage } from "../lib/types";

/** The shared field's shape of one image. The backend only stores JPG or PNG. */
export function toUploadedMedia(image: ActivityImage): UploadedMedia {
  return {
    id: image.id,
    url: image.url,
    mimeType: image.mimeType === "image/png" ? "image/png" : "image/jpeg",
    sizeBytes: image.sizeBytes,
  };
}

/** Read-only thumbnails (public view); nothing when there are no images. */
export function ActivityImageList({ images, label }: { images: ActivityImage[]; label: string }) {
  const t = useTranslations("Itineraries.images");
  if (images.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("listLabel", { name: label })}>
      {images.map((image, index) => (
        <li key={image.id}>
          {/* Served by the backend with the owner's cookie (private itineraries), so next/image's optimizer cannot fetch it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={apiUrl(image.url)}
            alt={t("alt", { name: label, number: index + 1 })}
            loading="lazy"
            className="size-20 rounded-lg border border-border object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
