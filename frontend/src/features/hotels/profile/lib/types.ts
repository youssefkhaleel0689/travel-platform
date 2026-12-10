// Request and response shapes of the endpoints the hotel profile pages use, copied from
// docs/api/openapi.yaml (DTO names kept so each type can be found there). The limits are
// the ones in CreateHotelDto (backend/src/hotels/schemas/hotel.schema.ts).

export const HOTEL_STATUSES = ["ACTIVE", "DEACTIVATED"] as const;
export type HotelStatus = (typeof HOTEL_STATUSES)[number];

/** HotelPhotoResponseDto (GEN-08). `url` is the path that serves the image. */
export type HotelPhoto = {
  id: string;
  url: string;
  mimeType: "image/jpeg" | "image/png";
  sizeBytes: number;
};

/** HotelResponseDto (HTL-01). Returned by every hotel endpoint. */
export type Hotel = {
  id: string;
  name: string;
  address: string;
  cityId: string;
  countryId: string;
  description: string;
  starClass: number;
  status: HotelStatus;
  deactivatedAt: string | null;
  ratingAverage: number | null;
  ratingCount: number;
  photos: HotelPhoto[];
  amenities: string[];
  createdAt: string;
  updatedAt: string;
};

/** CreateHotelDto. status, ratings, createdBy and photos are never sent: the backend refuses them. */
export type HotelInput = {
  name: string;
  address: string;
  cityId: string;
  countryId: string;
  description?: string;
  starClass: number;
  amenities?: string[];
};

/** UpdateHotelDto: only the fields that changed. */
export type HotelUpdate = Partial<HotelInput>;

/** CountryDto (GEN-12): `id` is the country code, e.g. "EG". */
export type Country = { id: string; name: string; currency: string };

/** CityDto (GEN-12): `id` is the seeded city id, e.g. "cairo". */
export type City = { id: string; name: string; countryId: string };

/** PageMetaDto: every list comes in pages of 10. */
export type PageMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type Page<T> = { items: T[]; meta: PageMeta };

/** The seeded countries and cities the form offers (GEN-12). */
export type ReferenceData = { countries: Country[]; cities: City[] };

// Field limits, the same as CreateHotelDto.
export const HOTEL_LIMITS = {
  nameMax: 100,
  addressMax: 200,
  descriptionMax: 2000,
  amenitiesMax: 30,
  amenityMax: 50,
  starMin: 1,
  starMax: 5,
  photosMax: 5,
  photoMaxBytes: 5 * 1024 * 1024,
} as const;

export const STAR_CLASSES = [1, 2, 3, 4, 5] as const;
