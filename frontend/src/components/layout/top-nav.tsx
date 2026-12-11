"use client";

// App shell top navigation: fixed header (Safarny logo, the main links on md and up, notification
// slot, language menu, theme switch, hamburger) and a full-screen menu panel that wipes open with
// a GSAP clip-path timeline. Phones get the main links from SideNav's bottom tab bar instead.
// Adapted from the 21st.dev "immersive full screen nav" (Hyperiux); links come from
// src/lib/navigation.ts, never hard-coded here.

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import gsap from "gsap";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import { getNavItems, isNavItemActive, type NavItem, type Role } from "@/lib/navigation";
import { COPYRIGHT_YEAR } from "@/lib/site";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "./theme-toggle";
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
  const tMenu = useTranslations("Menu");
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
            className="flex shrink-0 items-center rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <SafarnyLogo />
          </Link>

          <DesktopNav items={getNavItems(role, "side")} label={t("quickNav")} />

          <div className="flex shrink-0 items-center gap-1">
            {notificationSlot}
            <LocaleSwitcher />
            <ThemeToggle />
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
          className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-10 px-6 pt-24 pb-10"
        >
          {/* Top row: the brand line at the start, the tagline at the end. */}
          <div className="flex items-start justify-between gap-6">
            <p data-menu-reveal className="text-xs tracking-[0.15em] text-muted-foreground uppercase">
              {tMenu("brandLine", { year: COPYRIGHT_YEAR })}
            </p>
            <p data-menu-reveal className="max-w-xs text-end text-sm text-muted-foreground md:text-base">
              {tHome("tagline")}
            </p>
          </div>

          {/* Middle: the links at the start, two decorative pictures at the end (md and up). */}
          <div className="flex flex-1 items-center justify-between gap-10">
            {/* One line per label at a size that fits the text column (see menuLabelEm). */}
            <ul
              className="flex flex-col items-start gap-2"
              style={{ "--menu-label-em": menuLabelEm(items.map((item) => t(item.key))) } as React.CSSProperties}
            >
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
                            className="group/link-hover inline-flex items-center rounded-sm text-[clamp(1.5rem,calc((100vw_-_4.5rem)_/_var(--menu-label-em)),3rem)] font-semibold tracking-tight whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:text-[clamp(1.75rem,calc((100vw_-_28rem)_/_var(--menu-label-em)),4.5rem)] lg:text-[clamp(1.75rem,calc((min(100vw,1200px)_-_40rem)_/_var(--menu-label-em)),4.5rem)]"
                          >
                            {active ? (
                              <span aria-hidden="true" className="me-4 inline-block size-2 shrink-0 rounded-full bg-brand" />
                            ) : null}
                            {reducedMotion ? (
                              <span className="whitespace-nowrap">{label}</span>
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
            <div aria-hidden="true" className="hidden shrink-0 items-start gap-4 md:flex">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                data-menu-reveal
                src="/landing/menu-flight.jpg"
                alt=""
                loading="lazy"
                width={600}
                height={900}
                className="aspect-[2/3] w-40 rounded-2xl object-cover lg:w-64"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                data-menu-reveal
                src="/landing/menu-hotel.jpg"
                alt=""
                loading="lazy"
                width={600}
                height={800}
                className="mt-10 aspect-[3/4] w-40 rounded-2xl object-cover lg:w-64"
              />
            </div>
          </div>

          {/* Bottom row: the location at the end. */}
          <div className="flex justify-end">
            <p data-menu-reveal className="text-sm text-muted-foreground">
              {tMenu("location")}
            </p>
          </div>
        </div>
      </nav>
    </div>
  );
}

/**
 * The menu's longest label as an estimated width in em, for the label font size: the size is
 * the text column's width divided by this, capped at the old text-5xl / md:text-7xl, so a
 * short menu keeps its size and a long one (Arabic or German moderator labels) shrinks to
 * stay on one line. The column is the viewport minus the page padding (3rem), the active dot
 * (1.5rem) and, from md, the two pictures and their gap (23.5rem at md, 35.5rem from lg; the
 * container stops at 1200px). 0.55em per character plus 0.5em is wider than every long label
 * measured at semibold (Segoe UI Semibold as a stand-in for Inter and Noto Sans Arabic), e.g.
 * "Benachrichtigungen" 9.1em (estimate 10.4em) and "سياسات شركة الطيران" 9.1em (estimate
 * 11.0em); short labels sit at the cap anyway.
 */
function menuLabelEm(labels: string[]): string {
  const longest = Math.max(1, ...labels.map((label) => label.length));
  return (0.55 * longest + 0.5).toFixed(2);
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
      <span aria-hidden="true" className="relative inline-block overflow-hidden align-middle leading-[1.08] whitespace-nowrap">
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

/**
 * The logo in the bar, 32px tall: the full logo (mark and wordmark) from sm up, the mark alone
 * below sm so it never crowds the icons at 360px. The light and dark files are switched by the
 * theme class on <html> (dark: variant), not by JavaScript: the server HTML already holds both,
 * so there is no hydration mismatch and no flash. Sizes are the rendered ones (the files are
 * 192px and 256px tall), so the srcset stays small.
 */
function SafarnyLogo() {
  return (
    <>
      <span className="flex sm:hidden">
        <Image
          src="/brand/safarny-mark-light.png"
          alt="Safarny"
          width={32}
          height={32}
          preload
          className="size-8 dark:hidden"
        />
        <Image
          src="/brand/safarny-mark-dark.png"
          alt="Safarny"
          width={32}
          height={32}
          preload
          className="hidden size-8 dark:block"
        />
      </span>
      <span className="hidden sm:flex">
        <Image
          src="/brand/safarny-logo-light.png"
          alt="Safarny"
          width={148}
          height={32}
          preload
          className="h-8 w-auto dark:hidden"
        />
        <Image
          src="/brand/safarny-logo-dark.png"
          alt="Safarny"
          width={149}
          height={32}
          preload
          className="hidden h-8 w-auto dark:block"
        />
      </span>
    </>
  );
}

/** Of the items whose page this is, the one with the longest href: "/flights/bookings" beats "/flights". */
function activeHref(items: readonly NavItem[], pathname: string | null): string | null {
  if (pathname === null) return null;
  let best: string | null = null;
  for (const item of items) {
    if (isNavItemActive(pathname, item.href) && (best === null || item.href.length > best.length)) {
      best = item.href;
    }
  }
  return best;
}

/**
 * The main links in the bar on md and up (the same items as the phone tab bar): icon and
 * label from lg, icon only from md to lg with the label as tooltip and accessible name. The
 * active page gets a pill. Too many items for the bar scroll inside it instead of overflowing;
 * the full menu still lists everything.
 */
function DesktopNav({ items, label }: { items: NavItem[]; label: string }) {
  const t = useTranslations("Nav");
  return (
    <nav aria-label={label} className="hidden min-w-0 flex-1 justify-center md:flex">
      <WithPathname>
        {(pathname) => {
          const active = activeHref(items, pathname);
          return (
            <ul className="flex max-w-full items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {items.map((item) => {
                const Icon = item.icon;
                const itemLabel = t(item.key);
                const current = item.href === active;
                return (
                  <li key={item.key} className="shrink-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          aria-label={itemLabel}
                          aria-current={current ? "page" : undefined}
                          className={cn(
                            "flex h-9 items-center gap-2 rounded-full px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none lg:px-3.5",
                            current
                              ? "bg-accent text-foreground"
                              : "text-muted-foreground hover:bg-accent hover:text-foreground",
                          )}
                        >
                          <Icon aria-hidden="true" className="size-4 shrink-0" />
                          <span className="hidden lg:inline">{itemLabel}</span>
                        </Link>
                      </TooltipTrigger>
                      {/* The label is on screen from lg up: the tooltip is for md only. */}
                      <TooltipContent side="bottom" className="lg:hidden">
                        {itemLabel}
                      </TooltipContent>
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </WithPathname>
    </nav>
  );
}
