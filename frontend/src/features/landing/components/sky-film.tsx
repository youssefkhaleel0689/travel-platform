"use client";

// The home page's opening film (PR 13, part 3): a tall section whose sticky stage shows a 3D
// flight while the scroll moves the camera: from a cockpit above the clouds, through a white
// cloud (a layer in the page, under which the scene switches), into an Economy seat, up through
// the opening roof, out to the plane small in a sunset sky. Three title beats come and go over
// it; the model credits close it.
//
// - md and up without reduced motion, with WebGL ("film"): a 600svh section, a sticky stage,
//   the scene (sky-film-scene.tsx, loaded with next/dynamic and ssr: false, so three.js stays
//   out of the page's first JavaScript) and the titles driven by the eased scroll progress.
// - otherwise ("still"): one screen-high still (the story picture) with the first and last
//   titles, and no 3D at all.
// The layout follows CSS (md:motion-safe: and the section's data-film), so the server HTML is
// already right for phones and desktops; only a missing WebGL switches it after hydration.
// One requestAnimationFrame loop, running only while the section is on screen and the eased
// value still moves, writes the progress for the camera and the CSS variables of the titles and
// the white layer (no React state per frame) and asks the scene for a new frame.

import { useCallback, useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import { ArrowDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { ModelCredits } from "@/features/flights/customer/components/cabin-explorer/model-credits";
import {
  BEATS,
  DUSK_BACKDROP,
  beatAt,
  follow,
  scrollCueAt,
  sectionProgress,
  whiteoutAt,
} from "./sky-film-path";

const SkyFilmScene = dynamic(() => import("./sky-film-scene"), { ssr: false, loading: () => null });

const STILL_SRC = "/landing/story-plane.jpg";

/**
 * The still's slow "Ken Burns" drift on phones: transform only, so the compositor runs it. The
 * stage clips the overflow; at 1.08 the picture has 4% to spare on each side, more than the 1.5%
 * shift, so no edge ever shows.
 */
const STILL_DRIFT_KEYFRAMES =
  "@keyframes sky-still-drift{from{transform:scale(1) translate3d(0,0,0)}to{transform:scale(1.08) translate3d(-1.5%,-1%,0)}}";

/** The same condition as Tailwind's md:motion-safe: (md is 48rem; media queries use 16px). */
const FILM_QUERY = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";

// WebGL does not change while the page is open: checked once, on the client.
let webGLSupport: boolean | null = null;
function hasWebGL(): boolean {
  if (webGLSupport === null) {
    try {
      const canvas = document.createElement("canvas");
      webGLSupport = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
      webGLSupport = false;
    }
  }
  return webGLSupport;
}
const subscribeNever = () => () => {};

function subscribeFilmQuery(onChange: () => void): () => void {
  const media = window.matchMedia(FILM_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const filmQueryMatches = () => window.matchMedia(FILM_QUERY).matches;

/** Below this change the eased progress is at rest (about 1/20 of a pixel of scroll). */
const SETTLED = 1e-5;

/**
 * The stage's CSS variables at p = 0: the first beat in, the others not yet, no white, and the
 * credits (in the last beat) hidden, so their links cannot be reached while they are invisible.
 */
const START_VARS = {
  "--b1": 1,
  "--b1y": 0,
  "--b2": 0,
  "--b2y": 1,
  "--b3": 0,
  "--b3y": 1,
  "--b3v": "hidden",
  "--cue": 1,
  "--white": 0,
} as CSSProperties;

/** Writes the stage's CSS variables for progress p. */
function writeStageVars(stage: HTMLElement, p: number): void {
  for (const [name, timing] of Object.entries(BEATS)) {
    const { shown, rise } = beatAt(p, timing);
    const short = name.replace("beat", "--b");
    stage.style.setProperty(short, shown.toFixed(4));
    stage.style.setProperty(`${short}y`, rise.toFixed(4));
  }
  stage.style.setProperty("--b3v", beatAt(p, BEATS.beat3).shown > 0.01 ? "visible" : "hidden");
  stage.style.setProperty("--cue", scrollCueAt(p).toFixed(4));
  stage.style.setProperty("--white", whiteoutAt(p).toFixed(4));
}

// The film-only classes. Each title comes out of focus (8px blur to 0, a 12px rise) and leaves
// by going soft, from its CSS variables; written out in full so Tailwind finds them.
const FILM_BEAT1 =
  "md:motion-safe:group-data-[film=on]/film:opacity-(--b1) md:motion-safe:group-data-[film=on]/film:blur-[calc((1-var(--b1))*8px)] md:motion-safe:group-data-[film=on]/film:translate-y-[calc(var(--b1y)*12px)]";
const FILM_BEAT2 =
  "md:motion-safe:group-data-[film=on]/film:opacity-(--b2) md:motion-safe:group-data-[film=on]/film:blur-[calc((1-var(--b2))*8px)] md:motion-safe:group-data-[film=on]/film:translate-y-[calc(var(--b2y)*12px)]";
const FILM_BEAT3 =
  "md:motion-safe:group-data-[film=on]/film:opacity-(--b3) md:motion-safe:group-data-[film=on]/film:blur-[calc((1-var(--b3))*8px)] md:motion-safe:group-data-[film=on]/film:translate-y-[calc(var(--b3y)*12px)]";

const HEADLINE =
  "text-5xl leading-[1.05] font-semibold tracking-tight text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.55)] md:text-7xl lg:text-[5.5rem]";

export function SkyFilm() {
  const t = useTranslations("Landing.film");
  // The server assumes WebGL (the CSS picks film or still by screen and motion settings); a
  // browser without it switches to the still after hydration.
  const webGL = useSyncExternalStore(subscribeNever, hasWebGL, () => true);
  const filmQuery = useSyncExternalStore(subscribeFilmQuery, filmQueryMatches, () => false);
  const filmActive = webGL && filmQuery;

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  /** The eased progress, read by the scene in its frames. */
  const progressRef = useRef(0);
  /** The scene's invalidate (a new frame on demand), once the scene is there. */
  const invalidateRef = useRef<(() => void) | null>(null);

  const handleInvalidate = useCallback((invalidate: (() => void) | null) => {
    invalidateRef.current = invalidate;
    invalidate?.();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!filmActive || !section || !stage) return;

    // TopNav is 4rem, which is larger on Arabic pages (html font-size 109.375%).
    const navHeight = () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 4;
    const scrollTarget = () => {
      const rect = section.getBoundingClientRect();
      return sectionProgress(rect.top, rect.height, window.innerHeight, navHeight());
    };
    const write = (p: number) => {
      progressRef.current = p;
      writeStageVars(stage, p);
      invalidateRef.current?.();
    };

    let frame = 0;
    let last = 0;
    let visible = false;
    // A page opened (or restored) halfway down starts where it is, without easing in.
    let current = scrollTarget();
    write(current);

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const target = scrollTarget();
      let next = follow(current, target, dt);
      if (Math.abs(target - next) < SETTLED) next = target;
      if (next !== current) {
        current = next;
        write(current);
      }
      // Keep going only while the value moves; scroll and resize start it again.
      frame = visible && current !== target ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (frame !== 0 || !visible) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    // Off screen, nothing runs: no frames for the titles, no new frames for the scene.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      if (visible) {
        kick();
      } else if (frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    observer.observe(section);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [filmActive]);

  return (
    <section
      ref={sectionRef}
      data-film={webGL ? "on" : "off"}
      // Full bleed under the md rail, like the hero. 600svh of scroll only for the film.
      className="group/film relative w-full text-white md:-ms-24 md:w-[calc(100%+6rem)] md:motion-safe:data-[film=on]:h-[600svh]"
      // The dusk of the scene's first frame, so the swap to the loaded scene does not show.
      style={{ backgroundColor: DUSK_BACKDROP }}
    >
      <div
        ref={stageRef}
        style={START_VARS}
        className="relative h-[calc(100svh-4rem)] overflow-hidden md:motion-safe:group-data-[film=on]/film:sticky md:motion-safe:group-data-[film=on]/film:top-16"
      >
        {/* The still: phones, reduced motion, no WebGL. Lazy, so the film never downloads it.
            On phones, with motion allowed, it drifts slowly (21 s each way, alternate). */}
        <style>{STILL_DRIFT_KEYFRAMES}</style>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={STILL_SRC}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover max-md:motion-safe:animate-[sky-still-drift_21s_ease-in-out_infinite_alternate] md:motion-safe:group-data-[film=on]/film:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-black/55 md:motion-safe:group-data-[film=on]/film:hidden"
        />

        {filmActive ? (
          <div aria-hidden="true" className="absolute inset-0">
            <SkyFilmScene progress={progressRef} onInvalidate={handleInvalidate} />
          </div>
        ) : null}
        {/* The film only: a soft shade at the top and bottom keeps the white titles readable
            over bright sky and clouds, then the white "cloud" the scene switches under. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-linear-to-b from-black/45 via-transparent via-40% to-black/45 md:motion-safe:group-data-[film=on]/film:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-white opacity-(--white) md:motion-safe:group-data-[film=on]/film:block"
        />

        {/* Beat 1: visible from the first paint. */}
        <div className={`absolute start-6 end-6 top-[14%] flex max-w-4xl flex-col gap-4 md:start-30 ${FILM_BEAT1}`}>
          <p className="text-xs font-medium tracking-[0.2em] text-white/70 uppercase md:text-sm">
            {t("label1")}
          </p>
          <h1 className={HEADLINE}>{t("title1")}</h1>
        </div>

        {/* Beat 2: the film only. */}
        <div className={`absolute start-6 end-6 top-[42%] hidden max-w-4xl md:start-30 md:motion-safe:group-data-[film=on]/film:block ${FILM_BEAT2}`}>
          <h2 className={HEADLINE}>{t("title2")}</h2>
        </div>

        {/* Beat 3: stays at the end of the film; always shown in the still. */}
        <div className={`absolute start-6 end-6 bottom-28 flex max-w-4xl flex-col gap-4 md:start-30 md:bottom-[14%] ${FILM_BEAT3}`}>
          <h2 className={HEADLINE}>{t("title3")}</h2>
          <p className="text-base text-white/75 md:text-lg">{t("note")}</p>
          {/* The film only (the still shows no models); hidden with the beat. */}
          <ModelCredits className="hidden text-xs text-white/60 md:motion-safe:group-data-[film=on]/film:block md:motion-safe:group-data-[film=on]/film:[visibility:var(--b3v)]" />
        </div>

        {/* The scroll cue: the film only, gone after the first few pixels of scroll. */}
        <div
          aria-hidden="true"
          className="absolute start-6 bottom-6 hidden items-center gap-2 text-xs tracking-[0.2em] text-white/70 uppercase opacity-(--cue) md:start-30 md:motion-safe:group-data-[film=on]/film:flex"
        >
          <ArrowDown className="size-4" />
          {t("scroll")}
        </div>
      </div>
    </section>
  );
}
