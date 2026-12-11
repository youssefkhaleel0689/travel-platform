"use client";

// The home page hero (PR 13, part 1): a full-screen looping video of a trip to Cairo, the
// greeting drawn like a signature, the tagline and two calls to action. A signed-in traveller
// sees a summary of their trips in place of the tagline (PR 14), from the dashboard's data.
//
// Cache Components: nothing here reads the time, cookies or headers during rendering. The
// browser-only facts (reduced motion, Save-Data) come from useSyncExternalStore with a server
// snapshot of "no video", so the prerendered HTML shows the poster and the video replaces it
// after hydration without a mismatch.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { mainNav } from "@/lib/navigation";
import { useTripSummary } from "./dashboard/traveller-data";
import { SignatureGreeting } from "./signature-greeting";

const VIDEO_SRC = "/landing/hero.mp4";
const POSTER_SRC = "/landing/hero-poster.jpg";

type PlaceKey = "landing" | "hotel" | "shopping" | "pyramids";

/** Which shot of hero.mp4 is on screen at a given second (4 shots with crossfades, 17 s). */
function placeAt(seconds: number): PlaceKey {
  if (seconds < 4.5) return "landing";
  if (seconds < 8.5) return "hotel";
  if (seconds < 12.5) return "shopping";
  return "pyramids";
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** navigator.connection is not in every browser (nor fully in the DOM types). */
type NavigatorWithConnection = Navigator & { connection?: { saveData?: boolean } };

function subscribeVideoAllowed(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Video only without reduced motion and without Save-Data. */
function videoAllowedSnapshot(): boolean {
  const saveData = (navigator as NavigatorWithConnection).connection?.saveData === true;
  return !saveData && !window.matchMedia(REDUCED_MOTION).matches;
}

/** The server (and the first hydration pass) renders the poster. */
function videoAllowedServerSnapshot(): boolean {
  return false;
}

/** One link of the shell navigation, so the hero never hard-codes a route. */
function navHref(key: "flights" | "itineraries"): string {
  return mainNav.find((item) => item.key === key)?.href ?? "/";
}

export function LandingHero() {
  const t = useTranslations("Landing");
  const summary = useTripSummary();
  const videoAllowed = useSyncExternalStore(
    subscribeVideoAllowed,
    videoAllowedSnapshot,
    videoAllowedServerSnapshot,
  );
  const videoRef = useRef<HTMLVideoElement>(null);
  /** The video failed to load or autoplay was blocked: keep the poster. */
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  /** The video fired "playing" once: the greeting starts drawing then. */
  const [playing, setPlaying] = useState(false);
  const [place, setPlace] = useState<PlaceKey>("landing");

  const showVideo = videoAllowed && !failed;

  // autoPlay alone does not say when the browser blocks it; play() does (its promise rejects).
  useEffect(() => {
    const video = videoRef.current;
    if (!showVideo || !video) return;
    let cancelled = false;
    video.play().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [showVideo]);

  const togglePlayback = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setPaused(false);
      video.play().catch(() => setFailed(true));
    } else {
      video.pause();
      setPaused(true);
    }
  }, []);

  return (
    // md and up: the (site) layout pads <main> with md:ps-24 for the SideNav rail. The hero
    // reaches back under the rail (md:-ms-24, 6rem wider) and pads its content by the same
    // 6rem, so the greeting stays centred in the visible area. The rail (fixed, z-40) paints
    // above the video: isolate keeps the hero's -z layers inside this section.
    <section className="relative isolate flex min-h-[calc(100svh-4rem)] w-full flex-col items-center justify-center overflow-hidden bg-black px-6 py-24 text-center text-white md:-ms-24 md:w-[calc(100%+6rem)] md:ps-30">
      {showVideo ? (
        <video
          ref={videoRef}
          className="absolute inset-0 -z-20 size-full object-cover"
          src={VIDEO_SRC}
          poster={POSTER_SRC}
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          onTimeUpdate={(event) => setPlace(placeAt(event.currentTarget.currentTime))}
          onError={() => setFailed(true)}
        />
      ) : (
        // Decorative: the same still the video starts from.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={POSTER_SRC} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
      )}
      {/* The scrim keeps the white text readable on every shot. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/45" />

      <div className="flex max-w-full flex-col items-center gap-6">
        <SignatureGreeting start={!showVideo || playing} />
        <p className="text-lg text-white/70 md:text-xl">
          {summary ? t("summary", summary) : t("tagline")}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" shape="pill">
            <Link href={navHref("flights")}>{t("ctaFlights")}</Link>
          </Button>
          <Button asChild variant="outline" size="lg" shape="pill">
            <Link href={navHref("itineraries")}>{t("ctaPlan")}</Link>
          </Button>
        </div>
      </div>

      {showVideo ? (
        // bottom-24 on phones clears the fixed bottom tab bar (SideNav); md:start-30 clears the
        // desktop rail (6rem) plus the usual 1.5rem gutter.
        <div className="absolute inset-x-6 bottom-24 flex items-center justify-between gap-4 md:start-30 md:bottom-6">
          <span aria-live="off" dir="auto" className="font-mono text-xs tracking-wide text-white/80 uppercase">
            {t(`labels.${place}`)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            shape="pill"
            className="text-white hover:bg-white/15 hover:text-white dark:hover:bg-white/15"
            // A toggle keeps one name; aria-pressed says whether it is on (the video is paused).
            // The tooltip says what a click does now.
            aria-label={t("pause")}
            aria-pressed={paused}
            title={paused ? t("play") : t("pause")}
            onClick={togglePlayback}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
