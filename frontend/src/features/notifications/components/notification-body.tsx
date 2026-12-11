"use client";

// A notification's message in the reader's language (GEN-01). The backend writes it in
// English; when it is in one of the backend's fixed formats (lib/backend-text.ts) it is shown
// from a translated template, with the reference, amounts, codes and flight numbers in mono
// (dir="ltr") and names the provider or airline wrote set apart with <bdi>. Any other message
// is shown exactly as the backend wrote it, never as a half-translated sentence. English pages
// keep the backend's own sentence too: the template formats money and dates the page's way, so
// its text would differ from what the backend wrote.

import { useLocale, useTranslations } from "next-intl";
import { formatPrice } from "@/lib/format";
import { notificationBody } from "../lib/backend-text";

type NotificationBodyTextProps = {
  type: string;
  message: string;
  /** How to show a message that has no template; the plain message by default. */
  fallback?: (message: string) => React.ReactNode;
};

/** "2026-12-20" -> "20 Dec 2026" in the page's language, read and shown in UTC. */
function calendarDate(date: string | undefined, locale: string): string {
  if (!date) return "";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function NotificationBodyText({ type, message, fallback }: NotificationBodyTextProps) {
  const t = useTranslations("Notifications.body");
  const locale = useLocale();
  const body = locale === "en" ? null : notificationBody(type, message);
  if (!body) return <>{fallback ? fallback(message) : message}</>;

  const v = body.values;
  return (
    <>
      {t.rich(body.key, {
        reference: v.reference ?? "",
        amount: v.amount && v.currency ? formatPrice(v.amount, v.currency, locale) : "",
        // A string, so it keeps Latin digits inside the mono span (ICU would localise a number).
        percent: v.percent === undefined ? "" : String(v.percent),
        passengers: v.passengers ?? 0,
        flight: v.flight ?? "",
        from: v.from ?? "",
        to: v.to ?? "",
        date: calendarDate(v.date, locale),
        time: v.time ?? "",
        flight2: v.flight2 ?? "",
        from2: v.from2 ?? "",
        to2: v.to2 ?? "",
        date2: calendarDate(v.date2, locale),
        time2: v.time2 ?? "",
        arriveDate: calendarDate(v.arriveDate, locale),
        arriveTime: v.arriveTime ?? "",
        name: v.name ?? "",
        reason: v.reason ?? "",
        what: v.what ?? "other",
        tail: v.tail ?? "other",
        kind: v.kind ?? "other",
        // Data: references, money, codes, flight numbers and times.
        m: (chunks) => (
          <span dir="ltr" className="font-mono text-foreground">
            {chunks}
          </span>
        ),
        // User content (a provider's name, the airline's reason): kept in its own direction.
        u: (chunks) => <bdi>{chunks}</bdi>,
      })}
    </>
  );
}
