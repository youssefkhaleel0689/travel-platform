"use client";

// App shell top navigation: fixed header (wordmark, notification slot, language menu,
// hamburger) and a full-screen menu panel that wipes open with a GSAP clip-path timeline.
// Adapted from the 21st.dev "immersive full screen nav" (Hyperiux); links come from
// src/lib/navigation.ts, never hard-coded here.

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import gsap from "gsap";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getNavItems, isNavItemActive, type Role } from "@/lib/navigation";
import { LocaleSwitcher } from "./locale-switcher";
import { useFocusTrap } from "./use-focus-trap";
import { WithPathname } from "./with-pathname";

// Wipe from the bottom: closed (zero height at the bottom) -> open -> closed (zero height at the top).
const CLIP = {
  closedInitial: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)",
  open: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
  closedFinal: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
};

const EASE = "power4.inOut";
const OPEN_DURATION = 1;
const CLOSE_DURATION = 1;
const REDUCED_MOTION_FADE_DURATION = 0.2;
const ITEM_Y_OFFSET = 30;
const ITEM_DURATION = 0.8;
const ITEM_STAGGER = 0.07;
const CHAR_STAGGER = 0.015;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** prefers-reduced-motion, read without a hydration mismatch (false on the server). */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

function prefersReducedMotionNow() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

type TopNavProps = {
  role?: Role;
  notificationSlot?: React.ReactNode;
};

export function TopNav({ role = "GUEST", notificationSlot }: TopNavProps) {
  const t = useTranslations("Nav");
  const tHome = useTranslations("Home");
  const locale = useLocale();
  const reducedMotion = usePrefersReducedMotion();
  const panelId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | gsap.core.Tween | null>(null);
  const isAnimatingRef = useRef(false);

  const items = getNavItems(role, "menu");

  const getRevealTargets = () =>
    panelRef.current
      ? Array.from(panelRef.current.querySelectorAll<HTMLElement>("[data-menu-reveal]"))
      : [];

  const openMenu = () => {
    const panel = panelRef.current;
    const content = contentRef.current;
    if (!panel || !content) return;

    setIsOpen(true);
    timelineRef.current?.kill();
    const targets = getRevealTargets();
    gsap.set(content, { opacity: 1, scale: 1 });

    if (prefersReducedMotionNow()) {
      gsap.set(panel, { clipPath: CLIP.open, autoAlpha: 0 });
      gsap.set(targets, { y: 0, opacity: 1 });
      timelineRef.current = gsap.to(panel, {
        autoAlpha: 1,
        duration: REDUCED_MOTION_FADE_DURATION,
        ease: "power2.out",
        onStart: () => {
          isAnimatingRef.current = true;
        },
        onComplete: () => {
          isAnimatingRef.current = false;
        },
      });
      return;
    }

    gsap.set(panel, { clipPath: CLIP.closedInitial, autoAlpha: 1 });
    gsap.set(targets, { y: ITEM_Y_OFFSET, opacity: 0 });

    timelineRef.current = gsap
      .timeline({
        onStart: () => {
          isAnimatingRef.current = true;
        },
        onComplete: () => {
          isAnimatingRef.current = false;
        },
      })
      .to(panel, { clipPath: CLIP.open, duration: OPEN_DURATION, ease: EASE })
      .to(
        targets,
        { y: 0, opacity: 1, duration: ITEM_DURATION, ease: "power2.out", stagger: ITEM_STAGGER },
        "-=0.35",
      );
  };

  const closeMenu = () => {
    const panel = panelRef.current;
    const content = contentRef.current;
    if (!panel || !content) return;

    setIsOpen(false);
    timelineRef.current?.kill();

    if (prefersReducedMotionNow()) {
      timelineRef.current = gsap.to(panel, {
        autoAlpha: 0,
        duration: REDUCED_MOTION_FADE_DURATION,
        ease: "power2.out",
        onStart: () => {
          isAnimatingRef.current = true;
        },
        onComplete: () => {
          isAnimatingRef.current = false;
          gsap.set(panel, { clipPath: CLIP.closedFinal });
        },
      });
      return;
    }

    timelineRef.current = gsap
      .timeline({
        onStart: () => {
          isAnimatingRef.current = true;
        },
        onComplete: () => {
          isAnimatingRef.current = false;
          gsap.set(content, { opacity: 1, scale: 1 });
        },
      })
      .to(content, { scale: 0.9, opacity: 0.5, duration: 0.7, ease: "power2.in" })
      .to(panel, { clipPath: CLIP.closedFinal, duration: CLOSE_DURATION, ease: EASE }, "<");
  };

  const toggleMenu = () => {
    if (isAnimatingRef.current) return;
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  const closeIfOpen = () => {
    if (isOpen) closeMenu();
  };

  // Lock page scroll while the menu is open.
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Kill running tweens and timelines on unmount.
  useEffect(() => {
    const panel = panelRef.current;
    const content = contentRef.current;
    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      if (panel) {
        gsap.killTweensOf([panel, ...panel.querySelectorAll<HTMLElement>("[data-menu-reveal]")]);
      }
      if (content) gsap.killTweensOf(content);
    };
  }, []);

  // Trap focus in the header + panel while open; Escape closes; focus returns to the toggle.
  useFocusTrap({
    active: isOpen,
    containerRef: rootRef,
    initialFocusRef: toggleRef,
    onEscape: closeMenu,
  });

  return (
    <div ref={rootRef}>
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-border bg-background">
        <div className="mx-auto flex h-full w-full max-w-[1200px] items-center justify-between gap-4 px-6">
          <Link
            href="/"
            onClick={closeIfOpen}
            className="flex items-center gap-2 rounded-sm text-sm font-semibold tracking-[0.15em] uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span aria-hidden="true" className="size-3 bg-brand" />
            Travel Platform
          </Link>

          <div className="flex items-center gap-1">
            {notificationSlot}
            <LocaleSwitcher />
            <Button
              ref={toggleRef}
              variant="ghost"
              size="icon"
              onClick={toggleMenu}
              aria-label={isOpen ? t("closeMenu") : t("openMenu")}
              aria-expanded={isOpen}
              aria-controls={panelId}
            >
              <span aria-hidden="true" className="relative block h-3.5 w-5">
                <span
                  className={cn(
                    "absolute start-0 top-0 block h-0.5 w-full rounded-full bg-current transition-transform duration-500 ease-in-out motion-reduce:transition-none",
                    isOpen && "translate-y-1.5 rotate-45",
                  )}
                />
                <span
                  className={cn(
                    "absolute start-0 top-1.5 block h-0.5 w-full rounded-full bg-current transition-[transform,opacity] duration-300 motion-reduce:transition-none",
                    isOpen && "scale-x-0 opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "absolute start-0 top-3 block h-0.5 w-full rounded-full bg-current transition-transform duration-500 ease-in-out motion-reduce:transition-none",
                    isOpen && "-translate-y-1.5 -rotate-45",
                  )}
                />
              </span>
            </Button>
          </div>
        </div>
      </header>

      <nav
        id={panelId}
        ref={panelRef}
        aria-label={t("mainMenu")}
        inert={!isOpen}
        style={{ clipPath: CLIP.closedInitial }}
        className={cn(
          "fixed inset-0 z-40 overflow-y-auto bg-background text-foreground",
          isOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        <div
          ref={contentRef}
          className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col justify-center gap-10 px-6 pt-28 pb-16"
        >
          <ul className="flex flex-col items-start gap-2">
            {items.map((item) => {
              const label = t(item.key);
              return (
                // The <li> stays in the static shell (GSAP animates it); only the link
                // inside waits for the pathname to show its active dot (with-pathname.tsx).
                <li key={item.key} data-menu-reveal>
                  <WithPathname>
                    {(pathname) => {
                      const active = pathname !== null && isNavItemActive(pathname, item.href);
                      return (
                        <Link
                          href={item.href}
                          onClick={closeIfOpen}
                          aria-current={active ? "page" : undefined}
                          className="group/link-hover inline-flex items-center rounded-sm text-5xl font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:text-7xl"
                        >
                          {active ? (
                            <span aria-hidden="true" className="me-4 inline-block size-2 shrink-0 rounded-full bg-brand" />
                          ) : null}
                          {reducedMotion ? (
                            label
                          ) : (
                            <HoverRevealLabel label={label} locale={locale} />
                          )}
                        </Link>
                      );
                    }}
                  </WithPathname>
                </li>
              );
            })}
          </ul>
          <p data-menu-reveal className="max-w-md text-lg text-muted-foreground">
            {tHome("tagline")}
          </p>
        </div>
      </nav>
    </div>
  );
}

/**
 * Per-character hover reveal from the reference: each segment sits above its own
 * text-shadow copy (1.2em below) and slides up on hover/focus with a stagger.
 * Arabic is split by word, not by letter, so letters keep joining.
 */
function HoverRevealLabel({ label, locale }: { label: string; locale: string }) {
  const segmenter = new Intl.Segmenter(locale, {
    granularity: locale === "ar" ? "word" : "grapheme",
  });
  const segments = Array.from(segmenter.segment(label), (s) => s.segment);

  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="relative inline-block overflow-hidden align-middle leading-[1.08]">
        {segments.map((segment, index) => (
          <span
            key={index}
            className="relative inline-block whitespace-pre transition-transform duration-500 ease-[cubic-bezier(0.625,0.05,0,1)] group-hover/link-hover:-translate-y-[1.2em] group-focus-visible/link-hover:-translate-y-[1.2em]"
            style={{ textShadow: "0 1.2em currentColor", transitionDelay: `${index * CHAR_STAGGER}s` }}
          >
            {segment}
          </span>
        ))}
      </span>
    </>
  );
}
