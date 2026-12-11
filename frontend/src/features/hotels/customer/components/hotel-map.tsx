"use client";

// The hotels of the current results page on a Mapbox 3D map (HTL-11, PR 10). An extra view of
// the list: if the token is missing or the map fails before it loads, a short message replaces
// it and the list keeps working. Every `new mapboxgl.Map()` is a billed map load, so the map is
// created once per mount and only its markers and camera change with the results.
// Loaded through next/dynamic with ssr: false (results-board.tsx): mapbox-gl reads `window`.

import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { MapPinOffIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { formatPrice } from "../lib/format";
import type { HotelLocation } from "../lib/types";

/** A hotel that has a map position. */
export type MappedHotel = {
  hotelId: string;
  name: string;
  pricePerNight: string;
  location: HotelLocation;
};

type HotelMapProps = {
  /** The hotels of the current page that have a location. */
  hotels: MappedHotel[];
  selectedHotelId: string | null;
  onSelect: (hotelId: string) => void;
  /** Sets the map's size; the map fills it. */
  className?: string;
};

// Read only here, never printed. Next inlines NEXT_PUBLIC_ values at build time.
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

const STYLE = "mapbox://styles/mapbox/standard";
const PITCH = 55;
/** A single hotel, and a clicked marker: close enough to see the street. */
const STREET_ZOOM = 15.5;
/** Several hotels: never closer than this, so the neighbourhood stays readable. */
const MAX_FIT_ZOOM = 15;
const FIT_PADDING = 64;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

// Marker classes, tokens only. Set once when the button is created, before mapboxgl.Marker adds
// its own (mapboxgl-marker and the anchor class, which position it); never reassigned, so those
// stay. The selected look follows data-selected. Tailwind finds these because they are plain strings.
const MARKER_CLASSES = [
  "cursor-pointer rounded-full border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums shadow-sm transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  "border-border bg-card text-card-foreground hover:bg-accent",
  "data-[selected=true]:z-10 data-[selected=true]:border-brand data-[selected=true]:bg-brand data-[selected=true]:text-brand-foreground data-[selected=true]:hover:bg-brand",
].join(" ");

function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION).matches;
}

function lngLat(location: HotelLocation): [number, number] {
  return [location.longitude, location.latitude];
}

/** Hotels and their positions as one string, so a new array with the same hotels is no change. */
function signatureOf(hotels: MappedHotel[]): string {
  return hotels
    .map((h) => `${h.hotelId}@${h.location.longitude},${h.location.latitude}:${h.pricePerNight}`)
    .join("|");
}

/** Shows every hotel: fit the bounds, or centre a single hotel at street level. */
function frameHotels(map: mapboxgl.Map, hotels: MappedHotel[], instant: boolean) {
  if (hotels.length === 0) return;
  let camera: mapboxgl.EasingOptions | null | undefined;
  if (hotels.length === 1) {
    camera = { center: lngLat(hotels[0].location), zoom: STREET_ZOOM, pitch: PITCH };
  } else {
    const bounds = new mapboxgl.LngLatBounds();
    for (const hotel of hotels) bounds.extend(lngLat(hotel.location));
    camera = map.cameraForBounds(bounds, {
      padding: FIT_PADDING,
      maxZoom: MAX_FIT_ZOOM,
      pitch: PITCH,
    });
  }
  if (!camera) return;
  if (instant || prefersReducedMotion()) map.jumpTo(camera);
  else map.flyTo({ ...camera, essential: false });
}

/** Selection only through attributes: the element's classes belong partly to mapbox-gl. */
function markSelected(button: HTMLButtonElement, selected: boolean) {
  button.dataset.selected = String(selected);
  button.setAttribute("aria-pressed", String(selected));
}

export function HotelMap({ hotels, selectedHotelId, onSelect, className }: HotelMapProps) {
  const t = useTranslations("Hotels.map");
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef(new Map<string, { marker: mapboxgl.Marker; button: HTMLButtonElement }>());
  /** False until the first framing, which jumps instead of flying in from nowhere. */
  const framedRef = useRef(false);
  // Rendered only in the browser (ssr: false), so WebGL can be checked on the first render.
  const [failed, setFailed] = useState(() => !TOKEN || !mapboxgl.supported());

  const signature = signatureOf(hotels);
  // Mapbox Standard's light follows the site's theme (dark until next-themes knows).
  const { resolvedTheme } = useTheme();
  const lightPreset = resolvedTheme === "light" ? "day" : "night";
  const currentPreset = useEffectEvent(() => lightPreset);

  const fail = useEffectEvent(() => setFailed(true));

  // One map per mount. Removed on unmount; never recreated when the results change.
  useEffect(() => {
    const container = containerRef.current;
    if (failed || !container) return;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container,
        accessToken: TOKEN,
        style: STYLE,
        config: {
          // Mapbox Standard's import is called "basemap"; its light follows the theme.
          basemap: { lightPreset: currentPreset(), show3dObjects: true },
        },
        pitch: PITCH,
        center: [0, 20],
        zoom: 1.5,
        // Labels in the page's language where the tiles have it (Arabic labels are shaped
        // right-to-left by mapbox-gl itself).
        language: locale,
        // Keep Mapbox's logo and attribution (terms of use).
        attributionControl: true,
      });
    } catch {
      // WebGL failed after all (supported() above said yes). Shown after this effect.
      queueMicrotask(fail);
      return;
    }

    const markers = markersRef.current;
    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const { marker } of markers.values()) marker.remove();
      markers.clear();
      map.remove();
      mapRef.current = null;
      framedRef.current = false;
    }

    let loaded = false;
    map.on("load", () => {
      loaded = true;
    });
    map.on("error", () => {
      // After the first load a tile or icon can fail on its own; the map still works.
      if (loaded) return;
      // Not removed inside its own event: mapbox-gl may still be using it in this call.
      queueMicrotask(dispose);
      fail();
    });

    mapRef.current = map;
    return dispose;
    // locale never changes for a mounted map (another language is another page), and failed
    // only turns true after the map is gone, so this still runs once per mount.
  }, [locale, failed]);

  // A theme change while the map is open: the same map, a new light.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => map.setConfigProperty("basemap", "lightPreset", lightPreset);
    if (map.isStyleLoaded()) {
      apply();
      return;
    }
    map.once("style.load", apply);
    return () => {
      map.off("style.load", apply);
    };
  }, [lightPreset]);

  const onMarkerClick = useEffectEvent((hotelId: string) => {
    const map = mapRef.current;
    const hotel = hotels.find((item) => item.hotelId === hotelId);
    if (map && hotel) {
      const camera = {
        center: lngLat(hotel.location),
        zoom: Math.max(map.getZoom(), STREET_ZOOM),
      };
      if (prefersReducedMotion()) map.jumpTo(camera);
      else map.easeTo(camera);
    }
    onSelect(hotelId);
  });

  const syncMarkers = useEffectEvent(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = markersRef.current;
    for (const { marker } of markers.values()) marker.remove();
    markers.clear();

    for (const hotel of hotels) {
      const price = formatPrice(hotel.pricePerNight, "USD", locale);
      const button = document.createElement("button");
      button.type = "button";
      button.dir = "ltr";
      button.textContent = price;
      button.setAttribute("aria-label", t("marker", { name: hotel.name, price }));
      button.className = MARKER_CLASSES;
      markSelected(button, hotel.hotelId === selectedHotelId);
      button.addEventListener("click", () => onMarkerClick(hotel.hotelId));

      const marker = new mapboxgl.Marker({ element: button, anchor: "bottom" })
        .setLngLat(lngLat(hotel.location))
        .addTo(map);
      markers.set(hotel.hotelId, { marker, button });
    }

    frameHotels(map, hotels, !framedRef.current);
    framedRef.current = true;
  });

  // New page or filter: new markers and camera, same map.
  useEffect(() => {
    syncMarkers();
  }, [signature]);

  const showSelected = useEffectEvent(() => {
    const map = mapRef.current;
    for (const [hotelId, { button }] of markersRef.current) {
      markSelected(button, hotelId === selectedHotelId);
    }
    const hotel = hotels.find((item) => item.hotelId === selectedHotelId);
    if (!map || !hotel) return;
    // A card hovered or focused in the list: bring its marker into view only when it is
    // off-screen, so moving along the list does not swing the camera around.
    const position = lngLat(hotel.location);
    if (map.getBounds().contains(position)) return;
    if (prefersReducedMotion()) map.jumpTo({ center: position });
    else map.easeTo({ center: position });
  });

  useEffect(() => {
    showSelected();
  }, [selectedHotelId, signature]);

  if (failed) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-xl border border-border p-4 text-sm text-muted-foreground"
      >
        <MapPinOffIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>{t("unavailable")}</span>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={t("label")}
      className={cn("overflow-hidden rounded-xl border border-border bg-muted", className)}
    >
      <div ref={containerRef} className="size-full" />
    </div>
  );
}
