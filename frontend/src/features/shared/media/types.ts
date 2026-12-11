export type MediaTarget =
  | { type: "POST"; id: string }
  | { type: "ACTIVITY"; id: string }
  | { type: "HOTEL"; id: string }
  | { type: "AIRLINE"; id: string };

export type UploadedMedia = {
  id: string;
  url: string;
  mimeType: "image/jpeg" | "image/png";
  sizeBytes: number;
};

export const MEDIA_LIMITS: Record<MediaTarget["type"], number> = {
  POST: 5,
  ACTIVITY: 5,
  HOTEL: 5,
  AIRLINE: 1,
};
