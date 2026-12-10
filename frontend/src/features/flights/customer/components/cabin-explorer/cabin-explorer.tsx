"use client";

// The optional 3D cabin view on the flight details page (FLT-19): a teaser in CabinPicker's card
// that opens a full-screen stage. CabinPicker stays the source of truth: this view receives the
// same `value` and calls the same `onCabinChange`, and never sends or shows a seat number.
// The stage (three.js) is loaded only when the dialog opens. Without WebGL there is no teaser.

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { ArrowLeftIcon, PlaneIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatPrice } from "../../lib/format";
import type { CabinCategory } from "../../lib/types";
import type { CabinZoneLabel } from "./cabin-stage";
import { CABIN_ORDER, layoutCabinZones } from "./cabin-zones";

const MODEL_LINK =
  "https://sketchfab.com/3d-models/qatar-airways-380-006924d0c082403a85d71e133783c299";
const AUTHOR_LINK = "https://sketchfab.com/50HAM";
const LICENSE_LINK = "http://creativecommons.org/licenses/by/4.0/";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const CabinStage = dynamic(() => import("./cabin-stage"), {
  ssr: false,
  loading: () => <StageLoading />,
});

export type ExplorerCabin = {
  category: CabinCategory;
  pricePerSeat: string;
  /** Not bookable, or fewer seats left than travellers (the rule CabinTile uses). */
  disabled: boolean;
};

type CabinExplorerProps = {
  cabins: ExplorerCabin[];
  value: CabinCategory | null;
  onCabinChange: (category: CabinCategory) => void;
};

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

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function CabinExplorer({ cabins, value, onCabinChange }: CabinExplorerProps) {
  const t = useTranslations("Flights.explorer");
  const tCabins = useTranslations("Flights.cabins");
  const locale = useLocale();
  // false on the server and during hydration, so the teaser never causes a mismatch.
  const webGL = useSyncExternalStore(subscribeNever, hasWebGL, () => false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  const [open, setOpen] = useState(false);
  /** The cabin the camera is in; null = the whole plane. */
  const [focused, setFocused] = useState<CabinCategory | null>(null);
  /** The cabin control's buttons, to bring the selected one into view on phones. */
  const cabinButtons = useRef(new Map<CabinCategory, HTMLButtonElement>());

  // The control scrolls sideways on phones: on opening and on every new choice, centre the
  // selected cabin in it (in Arabic it would otherwise open cut in half).
  useEffect(() => {
    if (!open || value === null) return;
    cabinButtons.current.get(value)?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [open, value, reducedMotion]);

  // CabinPicker builds `cabins` on every render; the zones only change with the categories.
  const categoryKey = cabins.map((cabin) => cabin.category).join(",");
  const zones = useMemo(() => {
    const present = categoryKey.split(",");
    return layoutCabinZones(CABIN_ORDER.filter((category) => present.includes(category)));
  }, [categoryKey]);

  if (!webGL || cabins.length === 0) return null;

  const priceOf = (cabin: ExplorerCabin) => formatPrice(cabin.pricePerSeat, "USD", locale);
  const labels: Partial<Record<CabinCategory, CabinZoneLabel>> = {};
  for (const cabin of cabins) {
    labels[cabin.category] = { name: tCabins(cabin.category), price: priceOf(cabin) };
  }
  const disabledCategories = cabins.filter((cabin) => cabin.disabled).map((cabin) => cabin.category);
  const shown = cabins.find((cabin) => cabin.category === (focused ?? value)) ?? null;

  function choose(category: CabinCategory) {
    if (disabledCategories.includes(category)) return;
    onCabinChange(category);
    setFocused(category);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Every opening starts at the whole plane.
        if (next) setFocused(null);
      }}
    >
      {/* Always stacked: the card is narrow (about 380px) whatever the viewport. */}
      <div className="flex flex-col gap-4 rounded-lg bg-black p-4 text-white">
        <div className="flex items-start gap-3">
          <PlaneIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="flex flex-col gap-1">
            <h3 className="font-medium">{t("teaserTitle")}</h3>
            <p className="text-sm text-muted-foreground">{t("teaserBody")}</p>
          </div>
        </div>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="w-full">
            {t("open")}
          </Button>
        </DialogTrigger>
      </div>

      {/* The built-in close button has an untranslated label: Done and Escape close instead.
          A full-screen grid: title, cabin control, stage, bottom bar on md and up; on phones
          title, stage, control, bar (the `order` classes). Only the stage row stretches, so the
          bar always fits. No zoom on open or close here (fade only); Radix locks the page
          scroll behind the modal, and nothing inside scrolls but the control, sideways. */}
      <DialogContent
        showCloseButton={false}
        className="inset-0 top-0 start-0 grid h-dvh w-screen max-w-none translate-x-0 translate-y-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-0 overflow-hidden overscroll-none rounded-none bg-black p-0 text-white ring-0 sm:max-w-none md:grid-rows-[auto_auto_minmax(0,1fr)_auto] rtl:translate-x-0 data-open:zoom-in-100! data-closed:zoom-out-100!"
      >
        <div className="flex min-h-12 items-center justify-between gap-3 px-4 pt-3 md:px-6">
          <DialogTitle className="text-sm font-medium text-muted-foreground">
            {t("title")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("description")}</DialogDescription>
          {focused !== null ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setFocused(null)}>
              <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
              {t("back")}
            </Button>
          ) : null}
        </div>

        {/* Below md the control comes after the stage (order-1), above the bottom bar. */}
        <div className="order-1 overflow-x-auto overscroll-x-contain px-4 py-3 md:order-none md:flex md:justify-center md:px-6">
          <div
            role="group"
            aria-label={t("cabinsLabel")}
            className="inline-flex w-max gap-1 rounded-full border border-border bg-background p-1"
          >
            {cabins.map((cabin) => {
              const selected = cabin.category === value;
              return (
                <button
                  key={cabin.category}
                  ref={(button) => {
                    if (button) cabinButtons.current.set(cabin.category, button);
                    else cabinButtons.current.delete(cabin.category);
                  }}
                  type="button"
                  aria-pressed={selected}
                  disabled={cabin.disabled}
                  title={cabin.disabled ? t("noSeats") : undefined}
                  onClick={() => choose(cabin.category)}
                  className={cn(
                    "flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
                    selected
                      ? "bg-brand text-brand-foreground"
                      : "text-muted-foreground enabled:hover:text-foreground",
                  )}
                >
                  {tCabins(cabin.category)}
                  <span dir="ltr" className="font-mono tabular-nums">
                    {priceOf(cabin)}
                  </span>
                  {cabin.disabled ? <span className="sr-only">{t("noSeats")}</span> : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* The stage cell; the canvas fills it (absolute inset-0 in cabin-stage.tsx). */}
        <div className="relative min-h-0">
          {open ? (
            <CabinStage
              zones={zones}
              value={value}
              focused={focused}
              disabledCategories={disabledCategories}
              onSelect={choose}
              reducedMotion={reducedMotion}
              labels={labels}
              loadingLabel={t("loading")}
            />
          ) : null}
        </div>

        <div className="order-2 flex flex-col gap-2 border-t border-border px-4 py-3 md:order-none md:px-6">
          <div className="flex items-center justify-between gap-4">
            <p className="flex min-w-0 items-baseline gap-2">
              {shown ? (
                <>
                  <span className="truncate font-medium">{tCabins(shown.category)}</span>
                  <span dir="ltr" className="font-mono tabular-nums">
                    {priceOf(shown)}
                  </span>
                </>
              ) : null}
            </p>
            <DialogClose asChild>
              <Button type="button" className="shrink-0">
                {t("done")}
              </Button>
            </DialogClose>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("credit")}{" "}
            {t.rich("attribution", {
              model: (chunks) => <CreditLink href={MODEL_LINK}>{chunks}</CreditLink>,
              author: (chunks) => <CreditLink href={AUTHOR_LINK}>{chunks}</CreditLink>,
              license: (chunks) => <CreditLink href={LICENSE_LINK}>{chunks}</CreditLink>,
            })}
            <span aria-hidden="true"> · </span>
            {t("modified")}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreditLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-2 hover:text-foreground"
    >
      <bdi>{children}</bdi>
    </a>
  );
}

function StageLoading() {
  const t = useTranslations("Flights.explorer");
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <p className="text-sm text-muted-foreground">{t("loading")}</p>
    </div>
  );
}
