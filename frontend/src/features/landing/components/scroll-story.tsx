"use client";

// The scroll story under the hero (PR 13, part 2), from the Figma frame: a large rounded image
// card centred on the page's background (theme tokens; the card itself is a photo, so what sits
// on it stays light), a giant outlined word over it, three facts and a route bar. The
// stage is pinned with CSS sticky while the section scrolls by; a GSAP timeline is scrubbed by
// that scroll.
//
// Three versions from the same DOM:
// - md and up without reduced motion ("md:motion-safe:" classes): a 300vh section, a sticky
//   stage, the facts stacked in one place over the card and driven by ScrollTrigger.
// - phones without reduced motion ("max-md:motion-safe:" classes): the same story on a vertical
//   stage, a 300svh section with a sticky stage holding the card, one fact area where the facts
//   take turns, and the route bar at the bottom. Same timeline, same timings.
// - reduced motion at any size: normal height, everything visible in reading order (the card,
//   the three facts, the route bar). No ScrollTrigger is created.
// gsap.matchMedia uses the same queries as the CSS, one branch each, so a timeline is created
// and reverted as the window crosses md or the motion setting changes, and the server HTML
// already has the right layout. Only transform and opacity animate.

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { DEFAULT_CRITERIA, criteriaQuery } from "@/features/flights/customer/lib/search-params";
import { Link } from "@/i18n/navigation";
import { mainNav } from "@/lib/navigation";

// Registered once, in the browser only. ignoreMobileResize: a phone's address bar showing or
// hiding resizes the window; without it every such resize would refresh the triggers and jump.
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

const IMAGE_SRC = "/landing/story-plane.jpg";

/** The same condition as Tailwind's md:motion-safe: (md is 48rem; media queries use 16px). */
const MOTION_QUERY = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";

/** The same condition as Tailwind's max-md:motion-safe: (below 48rem). */
const PHONE_MOTION_QUERY = "(max-width: 47.99rem) and (prefers-reduced-motion: no-preference)";

/** Slide distance for a fact, from the start side. */
const FACT_SHIFT = 40;

const FACTS = [
  { title: "fact1Title", detail: "fact1Detail" },
  { title: "fact2Title", detail: "fact2Detail" },
  { title: "fact3Title", detail: "fact3Detail" },
] as const;

/** When each fact comes in, and when it leaves (null: it stays). Timeline time = progress. */
const FACT_WINDOWS = [
  { start: 0.3, end: 0.55 },
  { start: 0.5, end: 0.75 },
  { start: 0.7, end: null },
] as const;

/** The route of the card label and the bar, as airport codes. */
const ROUTE = { from: "CAI", to: "RUH" } as const;

/** The flight search prefilled from CAI to RUH; the traveller picks the date there. */
const ROUTE_SEARCH = {
  pathname: mainNav.find((item) => item.key === "flights")?.href ?? "/",
  query: criteriaQuery({
    ...DEFAULT_CRITERIA,
    departureAirportId: ROUTE.from,
    arrivalAirportId: ROUTE.to,
  }),
};

/**
 * The story's timeline, scrubbed by the section's scroll: the word grows and fades, the photo
 * grows inside the card, the facts take turns, then the route bar comes in. Called inside a
 * gsap.matchMedia branch, which reverts it.
 */
function buildTimeline(section: HTMLElement) {
  const q = gsap.utils.selector(section);
  const [image] = q("[data-story=image]");
  const [word] = q("[data-story=word]");
  const facts = q("[data-story=fact]");
  const [route] = q("[data-story=route]");
  // The start side is the left in LTR and the right in RTL.
  const rtl = document.documentElement.dir === "rtl";
  const fromStart = rtl ? FACT_SHIFT : -FACT_SHIFT;
  // TopNav is 4rem, which is larger on Arabic pages (html font-size 109.375%).
  const navHeight = () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 4;

  // One unit of timeline time is the whole scroll of the section (progress 0 to 1).
  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: section,
      start: () => `top top+=${navHeight()}`,
      end: "bottom bottom",
      scrub: 0.5,
      invalidateOnRefresh: true,
    },
  });
  timeline
    .fromTo(word, { scale: 1, opacity: 1 }, { scale: 1.8, opacity: 0, duration: 0.35 }, 0)
    // The image grows inside the card; the card itself does not move.
    .fromTo(image, { scale: 1 }, { scale: 1.06, duration: 0.35 }, 0);

  // Each fact: in over 0.1, held, then out over 0.05 while the next comes in.
  facts.forEach((fact, index) => {
    const span = FACT_WINDOWS[index];
    if (!span) return;
    timeline.fromTo(
      fact,
      { x: fromStart, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.1, ease: "power1.out" },
      span.start,
    );
    if (span.end !== null) {
      timeline.to(fact, { x: -fromStart, opacity: 0, duration: 0.05 }, span.end - 0.05);
    }
  });

  timeline.fromTo(route, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.2 }, 0.8);
}

export function ScrollStory() {
  const t = useTranslations("Landing.story");
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    // matchMedia is made inside the context (scoped to the section); both are reverted on
    // unmount, which kills the ScrollTrigger and removes every inline style GSAP set.
    let mm: gsap.MatchMedia | undefined;
    const ctx = gsap.context(() => {
      mm = gsap.matchMedia();
      // One branch per layout, each building its own timeline: crossing md reverts one and
      // builds the other. The timeline is the same; only the CSS layout differs.
      mm.add(MOTION_QUERY, () => buildTimeline(section));
      mm.add(PHONE_MOTION_QUERY, () => buildTimeline(section));
    }, section);
    return () => {
      mm?.revert();
      ctx.revert();
    };
  }, []);

  // Each code is its own LTR run; the row follows the page direction, so in Arabic CAI is on
  // the right and the (mirrored) arrow points left, towards RUH.
  const routeCodes = (
    <span className="inline-flex items-center gap-1.5 font-mono">
      <span dir="ltr">{ROUTE.from}</span>
      <ArrowRight className="size-3.5 rtl:rotate-180" />
      <span dir="ltr">{ROUTE.to}</span>
    </span>
  );

  return (
    <section
      ref={sectionRef}
      aria-labelledby="landing-story-title"
      // Full bleed under the md rail, like the hero. 300vh of scroll only in the motion version;
      // phones use svh, so the address bar showing or hiding does not change it.
      className="relative w-full bg-background text-foreground md:-ms-24 md:w-[calc(100%+6rem)] md:motion-safe:h-[300vh] max-md:motion-safe:h-[300svh]"
    >
      <h2 id="landing-story-title" className="sr-only">
        {t("title")}
      </h2>

      {/* The stage. md:ps-24 keeps its content centred in the area beside the rail. On phones
          with motion, the same sticky stage under the top bar. */}
      <div className="max-md:motion-safe:sticky max-md:motion-safe:top-16 max-md:motion-safe:h-[calc(100svh-4rem)] max-md:motion-safe:overflow-hidden md:ps-24 md:motion-safe:sticky md:motion-safe:top-16 md:motion-safe:h-[calc(100svh-4rem)] md:motion-safe:overflow-hidden">
        {/* --card-w and --card-h: the card's resting size in the motion version, from the Figma
            "FLY" frame: a 1.87:1 card centred in the stage with open background around it.
            md: 90vw wide, but never wider than the stage beside the 6rem rail minus a 1.5rem
            gutter each side, and at most 80svh tall; lg and up: min(70vw, 1584px), at most 79svh
            tall (the width shrinks with it, so the ratio holds). The height always follows the width. The card, the facts
            and the route bar all use them, so the facts sit over the card's start half and the
            bar in its bottom end corner. The card never changes size while scrolling (only the
            photo and the word inside it scale), so the timeline needs no change. */}
        {/* Phones with motion: a column filling the stage, the card on top, the fact area taking
            the rest, the route bar at the bottom. */}
        <div className="flex flex-col gap-12 px-6 py-16 max-md:motion-safe:h-full max-md:motion-safe:gap-6 max-md:motion-safe:py-6 md:motion-safe:relative md:motion-safe:size-full md:motion-safe:items-center md:motion-safe:justify-center md:motion-safe:p-0 md:motion-safe:[--card-h:calc(var(--card-w)/1.87)] md:motion-safe:[--card-w:min(90vw,calc(100vw-9rem),calc(80svh*1.87))] lg:motion-safe:[--card-w:min(70vw,1584px,calc(79svh*1.87))]">
          {/* The card and the word over it. */}
          {/* A container: the word is sized in container units, so it fits the card at any size.
              Phones keep a 16:9 card (16:10 in the phone motion version, which leaves room for the
              facts and the bar on a 640px-tall screen); the desktop motion version is --card-w by --card-h (1.87:1; the photo
              covers it) and is a size container, so the word can use its height too. */}
          <div className="@container relative mx-auto aspect-video w-full max-w-6xl shrink-0 max-md:motion-safe:aspect-[16/10] md:motion-safe:aspect-auto md:motion-safe:h-(--card-h) md:motion-safe:w-(--card-w) md:motion-safe:max-w-none md:motion-safe:@container-size">
            <div className="absolute inset-0 overflow-hidden rounded-2xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                data-story="image"
                src={IMAGE_SRC}
                alt={t("imageAlt")}
                className="size-full object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-black/20" />
              <p className="absolute start-4 top-4 text-xs tracking-widest text-white/70 uppercase md:start-6 md:top-6">
                <span className="sr-only">{t("cardLabel")}</span>
                <span aria-hidden="true">{routeCodes}</span>
              </p>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <span
                data-story="word"
                // Sized from the card's width (cqw); scaled from its own centre by the timeline.
                // Arabic: Noto Sans Arabic at 700 is wide and its joined letters overlap, so the
                // stroke shows on the overlaps; it gets weight 400 and a 1.25px stroke instead.
                // On the photo in both themes, so a light stroke (it was the dark theme's grey).
                // In the motion version 26% of the card's width, as before (at 1.87:1 the 70%-of-height
                // cap never wins), so the word keeps its proportion to the smaller card.
                // One line always (whitespace-nowrap, break-keep): the word is one unit, never split
                // per letter. On phones 22cqw fits the widest translation: "FLIEG" is about 2.8em
                // wide at weight 700, so about 62% of the card, "FLY" and "سافر" less.
                className="whitespace-nowrap break-keep text-[22cqw] leading-none font-bold text-transparent [-webkit-text-stroke:2px_rgb(255_255_255/0.6)] md:motion-safe:text-[min(26cqw,70cqh)] [&:lang(ar)]:font-normal [&:lang(ar)]:[-webkit-text-stroke-width:1.25px]"
              >
                {t("word")}
              </span>
            </div>
          </div>

          {/* The facts: in one place over the card's start half in the motion version. */}
          {/* Over the photo there, so light text in both themes; below the card on phones, tokens.
              Phones with motion: one area under the card where the facts take turns. */}
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 max-md:motion-safe:grid max-md:motion-safe:min-h-0 max-md:motion-safe:flex-1 max-md:motion-safe:content-center md:motion-safe:absolute md:motion-safe:inset-y-0 md:motion-safe:start-[calc((100%-var(--card-w))/2)] md:motion-safe:mx-0 md:motion-safe:grid md:motion-safe:w-[calc(var(--card-w)/2)] md:motion-safe:max-w-none md:motion-safe:content-center md:motion-safe:ps-[clamp(1.5rem,calc(var(--card-w)*0.03),2.5rem)] md:motion-safe:text-white">
            {FACTS.map((fact) => (
              <div
                key={fact.title}
                data-story="fact"
                // Faded by opacity only, so screen readers always read all three.
                className="flex flex-col gap-3 text-start max-md:motion-safe:col-start-1 max-md:motion-safe:row-start-1 max-md:motion-safe:opacity-0 md:motion-safe:col-start-1 md:motion-safe:row-start-1 md:motion-safe:opacity-0"
              >
                {/* Motion version: sized from the card's width (4%, at most the old 3.5rem), so the
                    titles keep their place on the smaller card. */}
                <h2 className="text-4xl font-semibold tracking-tight max-md:motion-safe:text-3xl md:text-5xl lg:text-[3.5rem] lg:leading-tight md:motion-safe:text-[clamp(1.5rem,calc(var(--card-w)*0.04),3.5rem)] md:motion-safe:leading-tight">
                  {t(fact.title)}
                </h2>
                {/* Mono spaces Arabic words oddly: the sans font in Arabic. */}
                {/* Motion version: scales with the card too, never under 12px. */}
                <p className="font-mono text-sm text-muted-foreground md:text-base md:motion-safe:text-[clamp(0.75rem,calc(var(--card-w)*0.014),1rem)] md:motion-safe:text-white/70 [&:lang(ar)]:font-sans">
                  {t(fact.detail)}
                </p>
              </div>
            ))}
          </div>

          {/* The route bar, in the card's bottom end corner. */}
          <div
            data-story="route"
            className="mx-auto flex w-full max-w-6xl justify-start max-md:motion-safe:opacity-0 md:justify-end md:motion-safe:absolute md:motion-safe:end-[calc((100%-var(--card-w))/2+1.5rem)] md:motion-safe:bottom-[calc((100%-var(--card-h))/2+1.5rem)] md:motion-safe:w-auto md:motion-safe:opacity-0"
          >
            {/* max-w-full and a wrapping row: at 360px (Arabic text is about 9% larger) the
                words go to two lines instead of pushing the bar off the screen. */}
            <div className="flex max-w-full items-center gap-4 rounded-full border border-border bg-card py-2 ps-5 pe-2 text-card-foreground">
              <p className="min-w-0 text-sm">
                <span className="sr-only">
                  {t("routeLabel", { from: t("routeFrom"), to: t("routeTo") })}
                </span>
                <span aria-hidden="true" className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{t("routeFrom")}</span>
                  <span dir="ltr" className="font-mono text-muted-foreground">
                    {ROUTE.from}
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground rtl:rotate-180" />
                  <span>{t("routeTo")}</span>
                  <span dir="ltr" className="font-mono text-muted-foreground">
                    {ROUTE.to}
                  </span>
                </span>
              </p>
              <Button asChild variant="brand" shape="pill">
                <Link href={ROUTE_SEARCH}>{t("routeCta")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
