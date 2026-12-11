// One hotel in the search results (HTL-11, HTL-12): its first photo, name, star class,
// address and city, guest rating, the nightly price of its cheapest qualifying room, the free
// rooms, and a link to its rooms for the searched stay. BON-02: the heart saves it to the
// traveller's favourites (needs a FavouritesProvider around the list, see results-board.tsx).

import { BedDoubleIcon, ChevronRightIcon, StarIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FavouriteToggle } from "@/features/favourites/components/favourite-toggle";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { formatPrice, hasRating } from "../lib/format";
import { hotelPhotoSrc } from "../lib/queries";
import type { HotelSearchItem } from "../lib/types";

type HotelResultCardProps = {
  hotel: HotelSearchItem;
  /** The city's name, when the seeded list has it; the slug otherwise. */
  cityName: string;
  /** The hotel's page with the searched stay, so it can list rooms for those dates. */
  detailsHref: React.ComponentProps<typeof Link>["href"];
  /** Its marker is selected on the map (PR 10): the card gets a ring. */
  selected?: boolean;
  onMouseEnter?: () => void;
  onFocus?: () => void;
};

export function HotelResultCard({
  hotel,
  cityName,
  detailsHref,
  selected = false,
  onMouseEnter,
  onFocus,
}: HotelResultCardProps) {
  const t = useTranslations("Hotels.results");
  const locale = useLocale();
  const titleId = `hotel-${hotel.hotelId}-title`;
  // hasRating decides, never ratingAverage alone (README: null in search, 0 in reviews).
  const rating = hasRating(hotel.ratingCount) ? hotel.ratingAverage : null;

  return (
    <article
      aria-labelledby={titleId}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row md:gap-5 md:p-5",
        selected && "ring-2 ring-brand ring-offset-2 ring-offset-background",
      )}
    >
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg bg-muted sm:w-48 lg:w-56">
        {hotel.photo ? (
          // The photo is served by the backend (API_URL), which next/image is not configured
          // for; the name next to it says what it shows, so it is decorative (alt="").
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={hotelPhotoSrc(hotel.photo.url)}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <div aria-hidden="true" className="flex size-full items-center justify-center">
            <BedDoubleIcon className="size-8 text-muted-foreground" />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <h3 id={titleId} className="text-lg font-semibold tracking-tight">
            <bdi>{hotel.name}</bdi>
          </h3>
          <FavouriteToggle type="HOTEL" targetId={hotel.hotelId} name={hotel.name} className="shrink-0" />
        </div>
        <p className="flex items-center gap-0.5">
          <span className="sr-only">{t("stars", { count: hotel.starClass })}</span>
          {Array.from({ length: hotel.starClass }, (_, index) => (
            <StarIcon
              key={index}
              aria-hidden="true"
              className="size-3.5 fill-current text-foreground"
            />
          ))}
        </p>
        <p className="text-sm text-muted-foreground">
          <bdi>{hotel.address}</bdi>
          <span aria-hidden="true"> · </span>
          <bdi>{cityName}</bdi>
        </p>
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          {rating !== null ? (
            <>
              <span className="flex items-center gap-1 font-medium">
                <StarIcon aria-hidden="true" className="size-3.5 fill-current" />
                <span aria-hidden="true" dir="ltr" className="font-mono">
                  {formatRating(rating, locale)}
                </span>
                <span className="sr-only">
                  {t("ratingValue", { rating: formatRating(rating, locale) })}
                </span>
              </span>
              <span className="text-muted-foreground">
                {t("reviews", { count: hotel.ratingCount })}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">{t("noReviews")}</span>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("freeRooms", { count: hotel.freeRoomCount })}
        </p>
      </div>

      <div className="flex items-end justify-between gap-4 border-t border-border pt-4 sm:flex-col sm:justify-between sm:border-t-0 sm:border-s sm:ps-5 sm:pt-0">
        <div className="flex flex-col sm:items-end">
          <span className="text-xs text-muted-foreground">{t("fromPrice")}</span>
          <span className="font-mono text-2xl font-semibold tabular-nums">
            <span dir="ltr">{formatPrice(hotel.pricePerNight, "USD", locale)}</span>
          </span>
          <span className="text-xs text-muted-foreground">{t("perNight")}</span>
        </div>
        <Button asChild variant="secondary" shape="pill" className="shrink-0">
          <Link href={detailsHref}>
            {t("seeRooms")}
            <ChevronRightIcon data-icon="inline-end" className="rtl:rotate-180" />
          </Link>
        </Button>
      </div>
    </article>
  );
}

/** 4.6 -> "4.6"; Latin digits in every locale, like the prices. */
function formatRating(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(value);
}
