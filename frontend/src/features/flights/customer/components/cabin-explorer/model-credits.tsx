"use client";

// The credits of the 3D models (FLT-19 explorer dialog, home page film), as their licences ask:
// title, author and licence, each linked, and a note that they were modified. Titles, authors
// and licence names are not translated; the words around them are. No three.js here.

import { Fragment, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const CC_BY = { name: "CC BY 4.0", href: "http://creativecommons.org/licenses/by/4.0/" };
const CC_BY_SA = { name: "CC BY-SA 4.0", href: "http://creativecommons.org/licenses/by-sa/4.0/" };

/** Every model in the 3D scenes; the same list is in frontend/README.md. */
const MODELS = [
  {
    title: "Qatar Airways 380",
    href: "https://sketchfab.com/3d-models/qatar-airways-380-006924d0c082403a85d71e133783c299",
    author: "50HAM",
    authorHref: "https://sketchfab.com/50HAM",
    license: CC_BY,
  },
  {
    title: "Seat",
    href: "https://sketchfab.com/3d-models/seat-8336f7cd7d1d438182d349e8e7bdb085",
    author: "shah_max",
    authorHref: "https://sketchfab.com/shah_max",
    license: CC_BY,
  },
  {
    title: "Airplane chair",
    href: "https://sketchfab.com/3d-models/airplane-chair-7accf751187d4a92a4c5b7de92746314",
    author: "Yulia_19033",
    authorHref: "https://sketchfab.com/Yulia_19033",
    license: CC_BY_SA,
  },
  {
    title: "Boeing 737-800 Cockpit",
    href: "https://sketchfab.com/3d-models/boeing-737-800-cockpit-d463256f98654b36af019d2d88bd5bbe",
    author: "hakai315",
    authorHref: "https://sketchfab.com/hakai315",
    license: CC_BY,
  },
] as const;

type ModelCreditsProps = {
  className?: string;
  /** "dialog": muted text on the theme's background; "film": light text over the 3D scene. */
  tone?: "dialog" | "film";
};

export function ModelCredits({ className, tone = "film" }: ModelCreditsProps) {
  const t = useTranslations("Flights.explorer");
  const hover = tone === "dialog" ? "hover:text-foreground" : "hover:text-white";
  const link = (href: string) =>
    function CreditLink(chunks: ReactNode) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={cn("underline underline-offset-2", hover)}>
          <bdi>{chunks}</bdi>
        </a>
      );
    };

  return (
    <p className={className}>
      {t("credit")}{" "}
      {MODELS.map((model, index) => (
        <Fragment key={model.title}>
          {index > 0 ? <span aria-hidden="true"> · </span> : null}
          {t.rich("attribution", {
            title: model.title,
            author: model.author,
            license: model.license.name,
            model: link(model.href),
            authorLink: link(model.authorHref),
            licenseLink: link(model.license.href),
          })}
        </Fragment>
      ))}
      <span aria-hidden="true"> · </span>
      {t("modified")}
    </p>
  );
}
