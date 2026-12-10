"use client";

// The bell for TopNav's `notificationSlot` (GEN-01): a link to the notification center with
// the unread count. It asks again every minute, when the tab comes back into view and when
// the center marks something read. Signed out (401) it shows nothing: there is nothing to
// count, and the sign-in link lives elsewhere in the shell.

import { useEffect, useState } from "react";
import { BellIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { NOTIFICATIONS_CHANGED, getUnreadCount } from "../lib/api";
import { isSignInError } from "../lib/errors";
import { NOTIFICATIONS_PATH } from "../lib/routes";

const REFRESH_MS = 60_000;

/** More than this shows as "9+", so the badge keeps its size. */
const MAX_SHOWN = 9;

export function NotificationBell() {
  const t = useTranslations("Notifications.bell");
  // null: signed out, or not known yet. The bell only appears once a count has loaded.
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      getUnreadCount()
        .then((value) => {
          if (active) setCount(value);
        })
        .catch((error: unknown) => {
          if (!active) return;
          // Signed out: hide the bell. Anything else (backend down): keep the last count.
          if (isSignInError(error)) setCount(null);
          else console.error("[notifications] unread count", error);
        });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (count === null) return null;

  const label = count > 0 ? t("labelUnread", { count }) : t("label");

  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link href={NOTIFICATIONS_PATH} aria-label={label} title={label}>
        <BellIcon />
        {count > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] leading-none font-semibold text-brand-foreground"
          >
            {count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}
          </span>
        ) : null}
      </Link>
    </Button>
  );
}
