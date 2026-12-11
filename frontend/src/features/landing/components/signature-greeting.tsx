"use client";

// The hero greeting, drawn like a signature: the outline of the text is traced (a white stroke
// whose dash offset runs to 0), then the letters fill in. The visible SVG is decorative; the
// real heading is the sr-only h2 with the same words (the page's h1 is the film's first title).
//
// The time of day is read only in the browser (useSyncExternalStore, server snapshot
// "welcome"), so the prerender never calls new Date() and hydration does not mismatch.

import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/features/auth/components/session-provider";

type GreetingKey = "welcome" | "morning" | "afternoon" | "evening";

/** 5 to 11 morning, 12 to 17 afternoon, otherwise evening. */
function greetingForHour(hour: number): GreetingKey {
  if (hour >= 5 && hour <= 11) return "morning";
  if (hour >= 12 && hour <= 17) return "afternoon";
  return "evening";
}

/** Check again each minute, so an open tab moves from morning to afternoon. */
function subscribeHour(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

function hourGreetingSnapshot(): GreetingKey {
  return greetingForHour(new Date().getHours());
}

function welcomeServerSnapshot(): GreetingKey {
  return "welcome";
}

/**
 * The first word of the stored name, its first letter upper-cased for display only
 * ("youssef" becomes "Youssef"). Scripts without case, such as Arabic, are unchanged.
 */
function displayFirstName(name: string, locale: string): string {
  const [first = "", ...rest] = Array.from(name.trim().split(/\s+/)[0] ?? "");
  return first.toLocaleUpperCase(locale) + rest.join("");
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const HOVER_POINTER = "(hover: hover) and (pointer: fine)";

/** SVG user units: the text is laid out at 72, and the SVG is scaled by its CSS height. */
const FONT_SIZE = 72;
/**
 * Dash length for the trace. Browsers dash each glyph outline on its own and a <text> has no
 * measurable path length, so this is longer than the outline of any one glyph at 72 units.
 */
const DASH = 1200;
const STROKE_WIDTH = 1.6;
const DRAW_MS = 1500;
const FILL_MS = 400;
/** Room around the measured text for the stroke and for accents above or below the line. */
const PAD = 8;

type Props = {
  /** Start drawing: the hero video fired "playing", or there is no video. */
  start: boolean;
};

export function SignatureGreeting({ start }: Props) {
  const t = useTranslations("Landing");
  const locale = useLocale();
  const { state } = useSession();
  const greetingKey = useSyncExternalStore(subscribeHour, hourGreetingSnapshot, welcomeServerSnapshot);

  const greeting = t(`greeting.${greetingKey}`);
  const firstName = state.status === "user" ? displayFirstName(state.user.name, locale) : "";
  const text = firstName ? t("greeting.withName", { greeting, name: firstName }) : greeting;
  const rtl = locale === "ar";

  const svgRef = useRef<SVGSVGElement>(null);
  const textRef = useRef<SVGTextElement>(null);
  /** The first drawing has run (or was skipped for reduced motion). */
  const drawnRef = useRef(false);
  /** A drain and redraw is running: a second hover does not restart it. */
  const busyRef = useRef(false);

  // Fit the viewBox to the text, so the SVG is as wide as its words. Set on the element, not
  // as state: the rendered viewBox prop is a constant wide fallback that React never re-applies.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const node = textRef.current;
    if (!svg || !node) return;
    const fit = () => {
      const box = node.getBBox();
      if (box.width === 0) return;
      svg.setAttribute(
        "viewBox",
        `${box.x - PAD} ${box.y - PAD} ${box.width + PAD * 2} ${box.height + PAD * 2}`,
      );
    };
    fit();
    // The page fonts may arrive after the first measure.
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) fit();
    });
    return () => {
      cancelled = true;
    };
  }, [text]);

  const draw = useCallback((from: "empty" | "full") => {
    const node = textRef.current;
    if (!node) return Promise.resolve();
    if (window.matchMedia(REDUCED_MOTION).matches) {
      node.style.strokeDashoffset = "0";
      node.style.fillOpacity = "1";
      return Promise.resolve();
    }
    const trace = (fromOffset: number, toOffset: number) =>
      node.animate([{ strokeDashoffset: fromOffset }, { strokeDashoffset: toOffset }], {
        duration: DRAW_MS,
        easing: "ease-in-out",
        fill: "forwards",
      }).finished;
    const fill = (fromOpacity: number, toOpacity: number) =>
      node.animate([{ fillOpacity: fromOpacity }, { fillOpacity: toOpacity }], {
        duration: FILL_MS,
        easing: "ease-out",
        fill: "forwards",
      }).finished;
    // Drain first (empty the fill, then un-trace), then draw as the first time.
    const drain =
      from === "full" ? fill(1, 0).then(() => trace(0, DASH)) : Promise.resolve(undefined);
    return drain
      .then(() => trace(DASH, 0))
      .then(() => fill(0, 1))
      .then(() => undefined)
      // An animation cancelled by unmount rejects; nothing to do then.
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!start || drawnRef.current) return;
    drawnRef.current = true;
    busyRef.current = true;
    void draw("empty").then(() => {
      busyRef.current = false;
    });
  }, [start, draw]);

  const redraw = useCallback(() => {
    if (!drawnRef.current || busyRef.current) return;
    if (!window.matchMedia(HOVER_POINTER).matches) return;
    if (window.matchMedia(REDUCED_MOTION).matches) return;
    busyRef.current = true;
    void draw("full").then(() => {
      busyRef.current = false;
    });
  }, [draw]);

  return (
    <div onPointerEnter={redraw} className="flex max-w-full justify-center">
      <h2 className="sr-only">{text}</h2>
      <svg
        ref={svgRef}
        aria-hidden="true"
        focusable="false"
        viewBox={`-600 ${-FONT_SIZE} 1200 ${FONT_SIZE * 1.4}`}
        overflow="visible"
        // About 44px text on phones and 72px on desktop: the viewBox is the line box (about 1.25
        // of the font size) plus the padding, so these heights scale 72 units to those sizes.
        className="h-16 w-auto max-w-full md:h-[6.5rem]"
      >
        <text
          ref={textRef}
          x={0}
          y={0}
          direction={rtl ? "rtl" : "ltr"}
          // middle is the same for both directions, so Arabic stays centred too.
          textAnchor="middle"
          fontSize={FONT_SIZE}
          fontWeight={600}
          fill="white"
          fillOpacity={0}
          stroke="white"
          strokeWidth={STROKE_WIDTH}
          strokeDasharray={DASH}
          strokeDashoffset={DASH}
          strokeLinejoin="round"
          className="font-sans"
        >
          {text}
        </text>
      </svg>
    </div>
  );
}
