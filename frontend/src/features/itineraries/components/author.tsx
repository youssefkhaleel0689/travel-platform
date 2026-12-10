"use client";

// The display name of an itinerary's author (public view, ITN-20) or of the original a copy
// was cloned from (ITN-21). A deactivated or deleted account has no author page: the name
// falls back to "a former member".

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { getAuthor } from "../lib/queries";

export function AuthorName({ authorId }: { authorId: string }) {
  const t = useTranslations("Itineraries.author");
  const [name, setName] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getAuthor(authorId)
      .then((author) => active && setName(author.name))
      .catch(() => active && setName(null));
    return () => {
      active = false;
    };
  }, [authorId]);

  if (name === undefined) return <span className="text-muted-foreground">…</span>;
  return <bdi>{name ?? t("unknown")}</bdi>;
}
