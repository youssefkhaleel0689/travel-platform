"use client";

// The notification center (GEN-01): every notice of the signed-in account, newest first, one
// page of 10 at a time (GEN-05), with an "Unread" list, mark one or all as read, and a link to
// the booking or account a notice is about. The title is translated by the notice's type; the
// backend's own sentence (with the reference, flight or dates) is shown under it as data.

import { useCallback, useEffect, useState } from "react";
import {
  BanIcon,
  BellIcon,
  CalendarClockIcon,
  CheckCheckIcon,
  CircleCheckIcon,
  ReceiptTextIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  XCircleIcon,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Pager } from "@/components/common/pager";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import {
  NOTIFICATIONS_CHANGED,
  announceNotificationsChanged,
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead,
} from "../lib/api";
import { errorCodeOf, isSignInError, type NotificationErrorCode } from "../lib/errors";
import { notificationsHref, resourceHref, signInHref } from "../lib/routes";
import { NotificationBodyText } from "./notification-body";
import {
  isNotificationType,
  type AppNotification,
  type NotificationFilter,
  type NotificationPage,
  type NotificationType,
} from "../lib/types";

const TYPE_ICONS: Record<NotificationType, LucideIcon> = {
  BOOKING_CONFIRMED: CircleCheckIcon,
  BOOKING_CANCELLED: XCircleIcon,
  REFUND_ISSUED: ReceiptTextIcon,
  FLIGHT_SCHEDULE_CHANGED: CalendarClockIcon,
  FLIGHT_CANCELLED: BanIcon,
  ACCOUNT_SUSPENDED: ShieldAlertIcon,
  ACCOUNT_REACTIVATED: ShieldCheckIcon,
  PROVIDER_SUSPENDED: ShieldAlertIcon,
  PROVIDER_REACTIVATED: ShieldCheckIcon,
};

type CenterState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; code: NotificationErrorCode }
  | { kind: "loaded"; data: NotificationPage; unread: number };

type NotificationCenterProps = {
  filter: NotificationFilter;
  page: number;
};

export function NotificationCenter({ filter, page }: NotificationCenterProps) {
  const t = useTranslations("Notifications");
  const [state, setState] = useState<CenterState>({ kind: "loading" });
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(() => {
    let active = true;
    // The unread count covers every page, so "Mark all as read" is off only when nothing at all is unread.
    Promise.all([getNotifications(filter, page), getUnreadCount()])
      .then(([data, unread]) => {
        if (active) setState({ kind: "loaded", data, unread });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(
          isSignInError(error) ? { kind: "signedOut" } : { kind: "error", code: errorCodeOf(error) },
        );
      });
    return () => {
      active = false;
    };
  }, [filter, page]);

  useEffect(() => load(), [load]);

  // The bell (or another tab of this page) changed what is read: show the list as it is now.
  useEffect(() => {
    const reload = () => load();
    window.addEventListener(NOTIFICATIONS_CHANGED, reload);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, reload);
  }, [load]);

  const here = notificationsHref(filter, page);
  const hereQuery = new URLSearchParams(here.query).toString();
  const returnTo = hereQuery ? `${here.pathname}?${hereQuery}` : here.pathname;

  if (state.kind === "signedOut") {
    return (
      <SignInPrompt
        title={t("signIn.title")}
        description={t("signIn.description")}
        signInLabel={t("signIn.action")}
        href={signInHref(returnTo)}
      />
    );
  }

  const markRead = async (notification: AppNotification) => {
    if (notification.read) return;
    try {
      await markAsRead(notification.id);
      setState((current) =>
        current.kind === "loaded"
          ? {
              kind: "loaded",
              unread: Math.max(0, current.unread - 1),
              data: {
                ...current.data,
                items: current.data.items.map((item) =>
                  item.id === notification.id ? { ...item, read: true } : item,
                ),
              },
            }
          : current,
      );
      announceNotificationsChanged();
    } catch (error) {
      toast.error(t(`errors.${errorCodeOf(error)}`));
    }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      await markAllAsRead();
      toast.success(t("allMarked"));
      announceNotificationsChanged();
    } catch (error) {
      toast.error(t(`errors.${errorCodeOf(error)}`));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterTabs filter={filter} />
        <Button
          variant="outline"
          onClick={markAll}
          disabled={markingAll || state.kind !== "loaded" || state.unread === 0}
        >
          <CheckCheckIcon data-icon="inline-start" />
          {t("markAll")}
        </Button>
      </div>

      {state.kind === "loading" ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("loading")}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : state.kind === "error" ? (
        <ErrorState
          title={t("errorTitle")}
          description={t(`errors.${state.code}`)}
          action={
            <Button variant="outline" onClick={() => load()}>
              {t("retry")}
            </Button>
          }
        />
      ) : state.data.items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BellIcon />
            </EmptyMedia>
            <EmptyTitle>{filter === "unread" ? t("empty.unreadTitle") : t("empty.title")}</EmptyTitle>
            <EmptyDescription>
              {filter === "unread" ? t("empty.unreadDescription") : t("empty.description")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {state.data.items.map((notification) => (
              <li key={notification.id}>
                <NotificationRow notification={notification} onMarkRead={markRead} />
              </li>
            ))}
          </ul>
          <Pager
            meta={state.data.meta}
            hrefFor={(target) => notificationsHref(filter, target)}
            label={t("pager.label")}
            previousLabel={t("pager.previous")}
            nextLabel={t("pager.next")}
            pageLabel={t("pager.page", {
              page: state.data.meta.page,
              total: state.data.meta.totalPages,
            })}
          />
        </>
      )}
    </div>
  );
}

function FilterTabs({ filter }: { filter: NotificationFilter }) {
  const t = useTranslations("Notifications.filters");
  const tabs: NotificationFilter[] = ["all", "unread"];
  return (
    <nav
      aria-label={t("label")}
      className="flex w-fit rounded-full border border-border bg-background p-1"
    >
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={notificationsHref(tab)}
          aria-current={tab === filter ? "page" : undefined}
          className={cn(
            "flex h-8 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
            "focus-visible:ring-3 focus-visible:ring-ring/50",
            tab === filter
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(tab)}
        </Link>
      ))}
    </nav>
  );
}

type NotificationRowProps = {
  notification: AppNotification;
  onMarkRead: (notification: AppNotification) => Promise<void>;
};

function NotificationRow({ notification, onMarkRead }: NotificationRowProps) {
  const t = useTranslations("Notifications");
  const locale = useLocale();
  const router = useRouter();
  const known = isNotificationType(notification.type);
  const Icon = known ? TYPE_ICONS[notification.type as NotificationType] : BellIcon;
  const href = resourceHref(notification.resourceType, notification.resourceId);
  const title = known ? t(`types.${notification.type as NotificationType}`) : t("types.other");
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  }).format(new Date(notification.createdAt));

  const open = async () => {
    if (!href) return;
    await onMarkRead(notification);
    router.push(href);
  };

  return (
    <article
      className={cn(
        // On a phone the buttons wrap under the text (lined up with it, past the icon), so the
        // message keeps the card's full width; from sm up they sit on the side.
        "flex flex-wrap gap-x-4 gap-y-3 rounded-xl border border-border bg-card p-5 text-card-foreground sm:flex-nowrap",
        !notification.read && "bg-accent",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="font-semibold">{title}</h2>
          {!notification.read ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
              {/* Not red: red marks only one or two things per screen (DESIGN.md). */}
              <span aria-hidden="true" className="size-1.5 rounded-full bg-foreground" />
              {t("unread")}
            </span>
          ) : null}
        </div>
        <p dir="auto" className="text-sm text-muted-foreground">
          <NotificationBodyText type={notification.type} message={notification.message} />
        </p>
        <p className="text-xs text-muted-foreground">
          <time dateTime={notification.createdAt}>{when}</time>
        </p>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 ps-9 sm:w-auto sm:shrink-0 sm:items-start sm:ps-0">
        {href ? (
          <Button variant="secondary" size="sm" onClick={open} aria-label={t("openLabel", { title })}>
            {t("open")}
          </Button>
        ) : null}
        {!notification.read ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMarkRead(notification)}
            aria-label={t("markReadLabel", { title })}
          >
            {t("markRead")}
          </Button>
        ) : null}
      </div>
    </article>
  );
}
