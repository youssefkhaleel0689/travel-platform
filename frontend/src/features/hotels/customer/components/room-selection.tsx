"use client";

// Choosing rooms on the hotel details page (HTL-16): a Select / Selected toggle on each free
// room and a bar with the count and the way to the booking page. The choice lives in the URL
// as `roomIds`, written with history.replaceState (Next.js keeps its router in step), so a
// reload keeps it without asking the server again on every click. New dates give the list a
// new key, which starts it empty.

import { createContext, useContext, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRightIcon, CheckIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { hotelRoutes } from "../lib/routes";
import { bookQuery } from "./book-query";
import type { DetailsStay } from "./details-query";

type Selection = { selected: string[]; toggle: (roomId: string) => void };

const SelectionContext = createContext<Selection | null>(null);

function useSelection(): Selection {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error("RoomSelectButton must be inside RoomSelectionProvider");
  return selection;
}

type RoomSelectionProviderProps = {
  hotelId: string;
  stay: DetailsStay;
  /** roomIds from the URL that are still free for this stay. */
  initialIds: string[];
  children: React.ReactNode;
};

export function RoomSelectionProvider({
  hotelId,
  stay,
  initialIds,
  children,
}: RoomSelectionProviderProps) {
  const t = useTranslations("Hotels.select");
  const [selected, setSelected] = useState<string[]>(initialIds);
  const searchParams = useSearchParams();

  // Keep `roomIds` in the URL equal to the choice, also after a navigation that dropped it
  // (paging the reviews).
  useEffect(() => {
    const wanted = selected.join(",");
    if ((searchParams.get("roomIds") ?? "") === wanted) return;
    const params = new URLSearchParams(window.location.search);
    if (wanted) params.set("roomIds", wanted);
    else params.delete("roomIds");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [selected, searchParams]);

  function toggle(roomId: string) {
    setSelected((current) =>
      current.includes(roomId) ? current.filter((id) => id !== roomId) : [...current, roomId],
    );
  }

  return (
    <SelectionContext.Provider value={{ selected, toggle }}>
      {children}
      {selected.length > 0 ? (
        // bottom-24 clears the mobile tab bar; on desktop the rail is on the side.
        <div className="sticky bottom-24 z-30 md:bottom-6">
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-popover p-4 text-popover-foreground sm:flex-row sm:items-center sm:justify-between md:px-6">
            <p aria-live="polite" className="text-sm font-medium">
              {t("count", { count: selected.length })}
            </p>
            <Button asChild size="lg" shape="pill" className="shrink-0">
              <Link
                href={{
                  pathname: hotelRoutes.book,
                  query: bookQuery({
                    hotelId,
                    checkInDate: stay.checkInDate,
                    checkOutDate: stay.checkOutDate,
                    guestCount: stay.guestCount,
                    roomIds: selected,
                  }),
                }}
              >
                {t("continue")}
                <ArrowRightIcon data-icon="inline-end" className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        </div>
      ) : null}
    </SelectionContext.Provider>
  );
}

type RoomSelectButtonProps = {
  roomId: string;
  /** The id of the room's title, so "Select" is announced with the room's name. */
  describedBy: string;
};

export function RoomSelectButton({ roomId, describedBy }: RoomSelectButtonProps) {
  const t = useTranslations("Hotels.select");
  const { selected, toggle } = useSelection();
  const pressed = selected.includes(roomId);

  return (
    <Button
      type="button"
      variant={pressed ? "secondary" : "outline"}
      aria-pressed={pressed}
      aria-describedby={describedBy}
      onClick={() => toggle(roomId)}
      className="shrink-0"
    >
      {pressed ? (
        <CheckIcon data-icon="inline-start" aria-hidden="true" />
      ) : (
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
      )}
      {pressed ? t("selected") : t("select")}
    </Button>
  );
}
