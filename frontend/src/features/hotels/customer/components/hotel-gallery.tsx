// The hotel's photos (HTL-02): the first one large, the others beside it on wide screens and
// below it on phones. Photos come from the backend (hotelPhotoSrc); a neutral tile stands in
// when there are none.

import { BedDoubleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { hotelPhotoSrc } from "../lib/queries";
import type { HotelPhoto } from "../lib/types";

type HotelGalleryProps = {
  hotelName: string;
  photos: HotelPhoto[];
};

export function HotelGallery({ hotelName, photos }: HotelGalleryProps) {
  const t = useTranslations("Hotels.details");

  // PR 11: the immersive tour of the hotel opens from here; this gallery stays its fallback.
  if (photos.length === 0) {
    return (
      <div className="flex aspect-[21/9] w-full flex-col items-center justify-center gap-2 rounded-xl bg-muted text-muted-foreground">
        <BedDoubleIcon aria-hidden="true" className="size-10" />
        <p className="text-sm">{t("noPhotos")}</p>
      </div>
    );
  }

  return (
    <ul
      aria-label={t("photosTitle")}
      className="grid grid-cols-2 gap-2 md:grid-cols-4 md:grid-rows-2"
    >
      {photos.map((photo, index) => (
        <li
          key={photo.id}
          className={cn(
            "overflow-hidden rounded-lg bg-muted",
            index === 0
              ? "col-span-2 aspect-[16/10] md:row-span-2 md:aspect-auto"
              : "aspect-[4/3]",
          )}
        >
          {/* The photos are served by the backend (API_URL), which next/image is not
              configured for: a plain img, as on the search card. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hotelPhotoSrc(photo.url)}
            alt={t("photoAlt", { name: hotelName, number: index + 1 })}
            loading={index === 0 ? "eager" : "lazy"}
            decoding="async"
            className="size-full object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
