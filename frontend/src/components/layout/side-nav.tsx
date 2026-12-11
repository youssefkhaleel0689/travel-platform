"use client";

// App shell phone navigation: the bottom tab bar below md (the file keeps its name). On md and
// up the same items are a row in TopNav, so this bar is hidden there. A "liquid glass" lens
// slides behind the active icon.
// Design system exception: the glass effect is allowed ONLY in this component.
// Links come from src/lib/navigation.ts, never hard-coded here.

import { useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useDirection } from "@/components/ui/direction";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import { getNavItems, isNavItemActive, type Role } from "@/lib/navigation";
import { WithPathname } from "./with-pathname";

/** How far the lens extends past the 48px icon target on each side. */
const LENS_INSET = 2;

type SideNavProps = {
  role?: Role;
};

export function SideNav({ role = "GUEST" }: SideNavProps) {
  const t = useTranslations("Nav");
  const dir = useDirection();
  const navRef = useRef<HTMLElement | null>(null);
  const lensRef = useRef<HTMLSpanElement | null>(null);

  const items = getNavItems(role, "side");

  // Measure the active link and move the lens behind it. The lens is anchored at the
  // nav's top / inline-start corner, so in RTL the x offset is measured from the right.
  // The pathname is read inside each link (WithPathname), so this effect follows the DOM:
  // it re-places the lens whenever a link's aria-current changes, which happens on every
  // navigation and when a link's pathname resolves after hydration.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const lens = lensRef.current;
    if (!nav || !lens) return;

    let frame = 0;

    const place = () => {
      const active = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!active) {
        lens.dataset.visible = "false";
        lens.dataset.ready = "false";
        return;
      }

      const width = active.offsetWidth + LENS_INSET * 2;
      const height = active.offsetHeight + LENS_INSET * 2;
      const x =
        dir === "rtl"
          ? active.offsetLeft + active.offsetWidth + LENS_INSET - nav.clientWidth
          : active.offsetLeft - LENS_INSET;
      const y = active.offsetTop - LENS_INSET;

      lens.style.width = `${width}px`;
      lens.style.height = `${height}px`;
      lens.style.transform = `translate(${x}px, ${y}px)`;
      lens.dataset.visible = "true";

      // First placement lands without a transition; later moves animate.
      if (lens.dataset.ready !== "true") {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          lens.dataset.ready = "true";
        });
      }
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    // MutationObserver callbacks run as microtasks, before the next paint, like the
    // layout effect they replace for route changes.
    const activeLinkObserver = new MutationObserver(place);
    activeLinkObserver.observe(nav, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-current"],
    });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      activeLinkObserver.disconnect();
    };
  }, [dir]);

  return (
    <nav
      ref={navRef}
      aria-label={t("quickNav")}
      className={cn(
        "fixed z-40 flex w-fit gap-1 rounded-full border border-sidebar-border bg-sidebar p-2 text-sidebar-foreground",
        // Bottom tab bar, centred horizontally; hidden on md and up (TopNav has the links).
        "start-4 end-4 bottom-4 mx-auto flex-row md:hidden",
      )}
    >
      <span
        ref={lensRef}
        aria-hidden="true"
        data-visible="false"
        data-ready="false"
        className={cn(
          "pointer-events-none absolute start-0 top-0 rounded-full opacity-0 data-[visible=true]:opacity-100",
          "bg-foreground/10 ring-1 ring-foreground/15 backdrop-blur-md",
          "shadow-[inset_0_1px_0_0_color-mix(in_oklch,var(--foreground)_30%,transparent)]",
          "data-[ready=true]:transition-transform data-[ready=true]:duration-350 data-[ready=true]:ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
        )}
      />
      {items.map((item) => {
        const Icon = item.icon;
        const label = t(item.key);
        return (
          // Only the active state needs the pathname: the link prerenders inactive and
          // becomes active once the pathname is known (see with-pathname.tsx).
          <WithPathname key={item.key}>
            {(pathname) => {
              const active = pathname !== null && isNavItemActive(pathname, item.href);
              return (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      href={item.href}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex size-12 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon
                        aria-hidden="true"
                        className={cn(
                          "size-5",
                          active &&
                            "drop-shadow-[0_0_6px_color-mix(in_oklch,var(--foreground)_55%,transparent)]",
                        )}
                      />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="top">{label}</TooltipContent>
                </Tooltip>
              );
            }}
          </WithPathname>
        );
      })}
    </nav>
  );
}
