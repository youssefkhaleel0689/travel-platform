"use client";

// The scroll story under the hero (PR 13, part 2), from the Figma frame: a large rounded image
// card centred on the page's background (theme tokens; the card itself is a photo, so what sits
// on it stays light), a giant outlined word over it, three facts and a route bar. The
// stage is pinned with CSS sticky while the section scrolls by; a GSAP timeline is scrubbed by
// that scroll.
//
// Two versions from the same DOM:
// - md and up without reduced motion ("md:motion-safe:" classes): a 300vh section, a sticky
//   stage, the facts stacked in one place and driven by ScrollTrigger.
// - phones and reduced motion: normal height, everything visible in reading order (the card
//   with a smaller word, the three facts, the route bar). No ScrollTrigger is created.
// gsap.matchMedia uses the same query as the CSS, so the timeline is created and reverted as
// the window crosses md or the motion setting changes. Only transform and opacity animate.

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { DEFAULT_CRITERIA, criteriaQuery } from "@/features/flights/customer/lib/search-params";
import { Link } from "@/i18n/navigation";
import { mainNav } from "@/lib/navigation";

// Registered once, in the browser only.
if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

const IMAGE_SRC = "/landing/story-plane.jpg";

/** The same condition as Tailwind's md:motion-safe: (md is 48rem; media queries use 16px). */
const MOTION_QUERY = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";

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
      mm.add(MOTION_QUERY, () => {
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
      });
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
      // Full bleed under the md rail, like the hero. 300vh of scroll only in the motion version.
      className="relative w-full bg-background text-foreground md:-ms-24 md:w-[calc(100%+6rem)] md:motion-safe:h-[300vh]"
    >
      <h2 id="landing-story-title" className="sr-only">
        {t("title")}
      </h2>

      {/* The stage. md:ps-24 keeps its content centred in the area beside the rail. */}
      <div className="md:ps-24 md:motion-safe:sticky md:motion-safe:top-16 md:motion-safe:h-[calc(100svh-4rem)] md:motion-safe:overflow-hidden">
        {/* --card-w and --card-h: the card's size in the motion version, 94% of the stage's width
            and 90% of its height, centred (a small gap under the top bar). The card, the facts
            and the route bar all use them, so the facts sit over the card's start half and the
            bar in its bottom end corner. */}
        <div className="flex flex-col gap-12 px-6 py-16 md:motion-safe:relative md:motion-safe:size-full md:motion-safe:items-center md:motion-safe:justify-center md:motion-safe:p-0 md:motion-safe:[--card-h:90%] md:motion-safe:[--card-w:94%]">
          {/* The card and the word over it. */}
          {/* A container: the word is sized in container units, so it fits the card at any size.
              Phones keep a 16:9 card; the motion version fills --card-w by --card-h (any ratio,
              the photo covers it) and is a size container, so the word can use its height too. */}
          <div className="@container relative mx-auto aspect-video w-full max-w-6xl md:motion-safe:aspect-auto md:motion-safe:h-(--card-h) md:motion-safe:w-(--card-w) md:motion-safe:max-w-none md:motion-safe:@container-size">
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
                // In the motion version at most 70% of the card's height, for very wide cards.
                className="text-[22cqw] leading-none font-bold text-transparent [-webkit-text-stroke:2px_rgb(255_255_255/0.6)] md:motion-safe:text-[min(26cqw,70cqh)] [&:lang(ar)]:font-normal [&:lang(ar)]:[-webkit-text-stroke-width:1.25px]"
              >
                {t("word")}
              </span>
            </div>
          </div>

          {/* The facts: in one place over the card's start half in the motion version. */}
          {/* Over the photo there, so light text in both themes; below the card on phones, tokens. */}
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 md:motion-safe:absolute md:motion-safe:inset-y-0 md:motion-safe:start-[calc((100%-var(--card-w))/2)] md:motion-safe:mx-0 md:motion-safe:grid md:motion-safe:w-[calc(var(--card-w)/2)] md:motion-safe:max-w-none md:motion-safe:content-center md:motion-safe:ps-10 md:motion-safe:text-white">
            {FACTS.map((fact) => (
              <div
                key={fact.title}
                data-story="fact"
                // Faded by opacity only, so screen readers always read all three.
                className="flex flex-col gap-3 text-start md:motion-safe:col-start-1 md:motion-safe:row-start-1 md:motion-safe:opacity-0"
              >
                <h2 className="text-4xl font-semibold tracking-tight md:text-5xl lg:text-[3.5rem] lg:leading-tight">
                  {t(fact.title)}
                </h2>
                {/* Mono spaces Arabic words oddly: the sans font in Arabic. */}
                <p className="font-mono text-sm text-muted-foreground md:text-base md:motion-safe:text-white/70 [&:lang(ar)]:font-sans">
                  {t(fact.detail)}
                </p>
              </div>
            ))}
          </div>

          {/* The route bar, in the card's bottom end corner. */}
          <div
            data-story="route"
            className="mx-auto flex w-full max-w-6xl justify-start md:justify-end md:motion-safe:absolute md:motion-safe:end-[calc((100%-var(--card-w))/2+1.5rem)] md:motion-safe:bottom-[calc((100%-var(--card-h))/2+1.5rem)] md:motion-safe:w-auto md:motion-safe:opacity-0"
          >
            <div className="flex items-center gap-4 rounded-full border border-border bg-card py-2 ps-5 pe-2 text-card-foreground">
              <p className="text-sm">
                <span className="sr-only">
                  {t("routeLabel", { from: t("routeFrom"), to: t("routeTo") })}
                </span>
                <span aria-hidden="true" className="flex items-center gap-2">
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
