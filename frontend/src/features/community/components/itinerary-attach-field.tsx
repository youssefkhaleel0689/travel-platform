"use client";

// BLG-13 (bonus): attach one of the author's own PUBLIC itineraries to a saved post, or remove
// it. PATCH /api/posts/:id/itinerary { itineraryId } attaches (the backend accepts only the
// author's own public itinerary: NOT_ITINERARY_OWNER, ITINERARY_NOT_FOUND otherwise) and
// DELETE /api/posts/:id/itinerary detaches. Both answer the post, so the choice saves at once,
// like the images. The choices: GET /api/itineraries (the author's own, 10 per page, no
// visibility filter) read page by page, keeping the public ones.

import { useEffect, useState } from "react";
import { LoaderCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { getMyItineraries } from "@/features/itineraries/lib/queries";
import { itineraryRoutes } from "@/features/itineraries/lib/routes";
import type { ItinerarySummary } from "@/features/itineraries/lib/types";
import { Link } from "@/i18n/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { communityErrorCode } from "../lib/errors";
import type { PostDetail } from "../lib/types";

/** At most this many pages of 10 are read for the choices (100 itineraries). */
const MAX_PAGES = 10;

async function myPublicItineraries(): Promise<ItinerarySummary[]> {
  const found: ItinerarySummary[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await getMyItineraries(page);
    found.push(...result.items.filter((item) => item.visibility === "public"));
    if (!result.meta.hasNextPage) break;
  }
  return found;
}

type ChoicesState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "loaded"; items: ItinerarySummary[] };

type ItineraryAttachFieldProps = {
  post: PostDetail;
  onChange: (post: PostDetail) => void;
  disabled?: boolean;
};

export function ItineraryAttachField({ post, onChange, disabled = false }: ItineraryAttachFieldProps) {
  const t = useTranslations("Community");
  const [choices, setChoices] = useState<ChoicesState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const attached = post.itineraryId ?? "";

  useEffect(() => {
    let active = true;
    myPublicItineraries()
      .then((items) => active && setChoices({ kind: "loaded", items }))
      .catch(() => active && setChoices({ kind: "error" }));
    return () => {
      active = false;
    };
  }, [attempt]);

  async function choose(itineraryId: string) {
    if (itineraryId === attached) return;
    setPending(true);
    const path = `/api/posts/${encodeURIComponent(post.id)}/itinerary`;
    try {
      const updated = itineraryId
        ? await apiFetch<PostDetail>(path, { method: "PATCH", body: JSON.stringify({ itineraryId }) })
        : await apiFetch<PostDetail>(path, { method: "DELETE" });
      onChange(updated);
      toast.success(itineraryId ? t("editor.itinerary.attached") : t("editor.itinerary.removed"));
    } catch (error) {
      // The backend's ownership rule has its own message; every other code is a Community one.
      toast.error(
        error instanceof ApiError && error.code === "NOT_ITINERARY_OWNER"
          ? t("editor.itinerary.notOwner")
          : t(`errors.${communityErrorCode(error)}`),
      );
    } finally {
      setPending(false);
    }
  }

  const items = choices.kind === "loaded" ? choices.items : [];
  // An attached itinerary missing from the list (past the pages read) still shows as chosen.
  const attachedMissing = attached !== "" && !items.some((item) => item.id === attached);
  const busy = disabled || pending || choices.kind !== "loaded";

  return (
    <Field>
      <FieldLabel htmlFor="post-itinerary">{t("editor.itinerary.label")}</FieldLabel>
      <div className="flex flex-wrap items-center gap-2">
        <select
          id="post-itinerary"
          value={attached}
          disabled={busy}
          onChange={(event) => void choose(event.target.value)}
          className="h-10 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value="">{t("editor.itinerary.none")}</option>
          {attachedMissing ? <option value={attached}>{t("editor.itinerary.current")}</option> : null}
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        {attached ? (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void choose("")}>
            {t("editor.itinerary.remove")}
          </Button>
        ) : null}
        {pending || choices.kind === "loading" ? (
          <LoaderCircleIcon
            aria-hidden="true"
            className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
          />
        ) : null}
      </div>
      <FieldDescription>
        {choices.kind === "error" ? (
          <>
            {t("editor.itinerary.loadFailed")}{" "}
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => {
                setChoices({ kind: "loading" });
                setAttempt((value) => value + 1);
              }}
            >
              {t("editor.itinerary.retry")}
            </button>
          </>
        ) : choices.kind === "loaded" && items.length === 0 ? (
          <>
            {t("editor.itinerary.noneAvailable")}{" "}
            <Link href={itineraryRoutes.list} className="underline underline-offset-4">
              {t("editor.itinerary.openPlanner")}
            </Link>
          </>
        ) : (
          t("editor.itinerary.help")
        )}
      </FieldDescription>
    </Field>
  );
}
