"use client";

// Every booking on the platform (ACC-17), read-only: flight bookings and hotel reservations in
// one list, newest first, in pages of 10 (GEN-05). Filters: type, status (GEN-11), the day the
// booking was made (a UTC range) and the exact reference. Filters live in the URL.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BedDoubleIcon, PlaneIcon, SearchIcon, ShieldOffIcon, TicketIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BookingStatusBadge } from "@/components/common/booking-status-badge";
import { Pager } from "@/components/common/pager";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import type { Page } from "@/lib/api";
import { isBookingStatus } from "@/lib/booking-status";
import { formatPrice } from "@/lib/format";
import {
  BOOKING_STATUSES,
  BOOKING_TYPES,
  getAdminBookings,
  type AdminBooking,
  type BookingFilters,
  type BookingStatus,
  type BookingType,
} from "../lib/api";
import { accessProblem, errorCodeOf, type AdminBookingErrorCode } from "../lib/errors";
import { adminBookingsHref, isDay, isReference, signInHref } from "../lib/query";

/** Select has no empty value, so "any type" / "any status" get their own. */
const ANY = "any";

type ListState =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "forbidden" }
  | { kind: "error"; code: AdminBookingErrorCode }
  | { kind: "loaded"; data: Page<AdminBooking> };

export function AdminBookingsList({ filters }: { filters: BookingFilters }) {
  const t = useTranslations("AdminBookings");
  const [state, setState] = useState<ListState>({ kind: "loading" });
  const { type, status, from, to, reference, page } = filters;

  const load = useCallback(() => {
    let active = true;
    getAdminBookings({ type, status, from, to, reference, page })
      .then((data) => {
        if (active) setState({ kind: "loaded", data });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const access = accessProblem(error);
        setState(access ? { kind: access } : { kind: "error", code: errorCodeOf(error) });
      });
    return () => {
      active = false;
    };
  }, [type, status, from, to, reference, page]);

  useEffect(() => load(), [load]);

  if (state.kind === "signedOut") {
    const here = adminBookingsHref(filters);
    const qs = new URLSearchParams(here.query).toString();
    return (
      <SignInPrompt
        title={t("access.signInTitle")}
        description={t("access.signInDescription")}
        signInLabel={t("access.signIn")}
        href={signInHref(qs ? `${here.pathname}?${qs}` : here.pathname)}
      />
    );
  }
  if (state.kind === "forbidden") {
    return (
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ShieldOffIcon />
          </EmptyMedia>
          <EmptyTitle>{t("access.forbiddenTitle")}</EmptyTitle>
          <EmptyDescription>{t("access.forbiddenDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Filters filters={filters} />
      {state.kind === "loading" ? (
        <Skeleton className="h-96 rounded-xl" aria-label={t("loading")} />
      ) : state.kind === "error" ? (
        <ErrorState
          title={t("errorTitle")}
          description={t(`errors.${state.code}`)}
          action={
            // Trying the same filters again cannot fix them: the filter form is the way out.
            state.code === "INVALID_DATE_RANGE" || state.code === "VALIDATION_FAILED" ? undefined : (
              <Button variant="outline" onClick={() => load()}>
                {t("retry")}
              </Button>
            )
          }
        />
      ) : state.data.items.length === 0 ? (
        <Empty className="border border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TicketIcon />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("count", { count: state.data.meta.totalItems })}
          </p>
          <BookingsTable bookings={state.data.items} />
          <Pager
            meta={state.data.meta}
            hrefFor={(target) => adminBookingsHref({ ...filters, page: target })}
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

type DateProblem = "fromInvalid" | "toInvalid" | "range";

function Filters({ filters }: { filters: BookingFilters }) {
  const t = useTranslations("AdminBookings.filters");
  const tTypes = useTranslations("AdminBookings.types");
  const tStatus = useTranslations("BookingStatus");
  const router = useRouter();
  const [type, setType] = useState<string>(filters.type ?? ANY);
  const [status, setStatus] = useState<string>(filters.status ?? ANY);
  const [from, setFrom] = useState(filters.from ?? "");
  const [to, setTo] = useState(filters.to ?? "");
  const [reference, setReference] = useState(filters.reference ?? "");
  const [dateProblem, setDateProblem] = useState<DateProblem | null>(null);
  const [referenceProblem, setReferenceProblem] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ref = reference.trim();
    let problem: DateProblem | null = null;
    if (from && !isDay(from)) problem = "fromInvalid";
    else if (to && !isDay(to)) problem = "toInvalid";
    else if (from && to && from > to) problem = "range";
    const badReference = ref !== "" && !isReference(ref);
    setDateProblem(problem);
    setReferenceProblem(badReference);
    if (problem || badReference) return;
    router.push(
      adminBookingsHref({
        type: type === ANY ? undefined : (type as BookingType),
        status: status === ANY ? undefined : (status as BookingStatus),
        from: from || undefined,
        to: to || undefined,
        reference: ref || undefined,
        page: 1,
      }),
    );
  }

  function reset() {
    setType(ANY);
    setStatus(ANY);
    setFrom("");
    setTo("");
    setReference("");
    setDateProblem(null);
    setReferenceProblem(false);
    router.push(adminBookingsHref({ page: 1 }));
  }

  return (
    <form
      role="search"
      noValidate
      onSubmit={onSubmit}
      aria-label={t("label")}
      className="flex flex-col gap-4 rounded-xl border border-border p-4"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field>
          <FieldLabel htmlFor="bookings-type">{t("type")}</FieldLabel>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger id="bookings-type" className="w-full data-[size=default]:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("anyType")}</SelectItem>
              {BOOKING_TYPES.map((value) => (
                <SelectItem key={value} value={value}>
                  {tTypes(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="bookings-status">{t("status")}</FieldLabel>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger id="bookings-status" className="w-full data-[size=default]:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>{t("anyStatus")}</SelectItem>
              {BOOKING_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {tStatus(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field data-invalid={dateProblem === "fromInvalid" || dateProblem === "range" ? true : undefined}>
          <FieldLabel htmlFor="bookings-from">{t("from")}</FieldLabel>
          <Input
            id="bookings-from"
            type="date"
            dir="ltr"
            value={from}
            max={to || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              setDateProblem(null);
            }}
            aria-invalid={dateProblem === "fromInvalid" || dateProblem === "range" ? true : undefined}
            aria-describedby={dateProblem ? "bookings-date-error" : undefined}
          />
        </Field>
        <Field data-invalid={dateProblem === "toInvalid" || dateProblem === "range" ? true : undefined}>
          <FieldLabel htmlFor="bookings-to">{t("to")}</FieldLabel>
          <Input
            id="bookings-to"
            type="date"
            dir="ltr"
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setDateProblem(null);
            }}
            aria-invalid={dateProblem === "toInvalid" || dateProblem === "range" ? true : undefined}
            aria-describedby={dateProblem ? "bookings-date-error" : undefined}
          />
        </Field>
        <Field data-invalid={referenceProblem ? true : undefined}>
          <FieldLabel htmlFor="bookings-reference">{t("reference")}</FieldLabel>
          <Input
            id="bookings-reference"
            dir="ltr"
            value={reference}
            maxLength={32}
            spellCheck={false}
            autoComplete="off"
            className="font-mono uppercase"
            placeholder={t("referencePlaceholder")}
            onChange={(event) => {
              setReference(event.target.value);
              setReferenceProblem(false);
            }}
            aria-invalid={referenceProblem ? true : undefined}
            aria-describedby={referenceProblem ? "bookings-reference-error" : undefined}
          />
          {referenceProblem ? (
            <FieldError id="bookings-reference-error">{t("referenceInvalid")}</FieldError>
          ) : null}
        </Field>
      </div>
      {dateProblem ? (
        <FieldError id="bookings-date-error">{t(`problems.${dateProblem}`)}</FieldError>
      ) : (
        <p className="text-xs text-muted-foreground">{t("rangeHint")}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary">
          <SearchIcon data-icon="inline-start" />
          {t("apply")}
        </Button>
        <Button type="button" variant="ghost" onClick={reset}>
          {t("reset")}
        </Button>
      </div>
    </form>
  );
}

function BookingsTable({ bookings }: { bookings: AdminBooking[] }) {
  const t = useTranslations("AdminBookings");
  const locale = useLocale();
  // Trip days are calendar days (hotels) or UTC times (flights): shown as UTC days for both,
  // so a check-in day never shifts with the admin's time zone.
  const day = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
    numberingSystem: "latn",
  });
  const bookedAt = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  });

  return (
    // relative keeps the sr-only caption inside this scroll box, so it cannot widen the page.
    <div className="relative overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[960px] text-sm">
        <caption className="sr-only">{t("caption")}</caption>
        <thead className="border-b border-border text-xs tracking-[0.08em] text-muted-foreground uppercase">
          <tr>
            {(["reference", "traveller", "provider", "dates", "amount", "status", "bookedAt"] as const).map(
              (column) => (
                <th
                  key={column}
                  scope="col"
                  className={
                    column === "amount"
                      ? "px-4 py-3 text-end font-semibold"
                      : "px-4 py-3 text-start font-semibold"
                  }
                >
                  {t(`columns.${column}`)}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking.id} className="border-b border-border last:border-b-0">
              <td className="px-4 py-3 align-top">
                <div className="flex items-center gap-2">
                  {booking.type === "FLIGHT" ? (
                    <PlaneIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <BedDoubleIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="sr-only">{t(`types.${booking.type}`)}</span>
                  {booking.reference ? (
                    <span dir="ltr" className="font-mono whitespace-nowrap">
                      {booking.reference}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t("noReference")}</span>
                  )}
                </div>
              </td>
              <td className="px-4 py-3 align-top">
                {booking.user.name || booking.user.email ? (
                  <>
                    <p className="font-medium">
                      <bdi>{booking.user.name ?? "—"}</bdi>
                    </p>
                    {booking.user.email ? (
                      <p dir="ltr" className="text-start text-xs text-muted-foreground">
                        {booking.user.email}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <Badge variant="secondary">{t("deletedAccount")}</Badge>
                )}
              </td>
              <td className="min-w-40 px-4 py-3 align-top">
                {booking.provider.name ? (
                  <bdi>{booking.provider.name}</bdi>
                ) : (
                  <span className="text-muted-foreground">{t("removedProvider")}</span>
                )}
              </td>
              <td className="px-4 py-3 align-top whitespace-nowrap">
                {t("dateRange", {
                  start: day.format(new Date(booking.startsAt)),
                  end: day.format(new Date(booking.endsAt)),
                })}
              </td>
              <td className="px-4 py-3 text-end align-top font-mono whitespace-nowrap">
                <span dir="ltr">{formatPrice(booking.amount, booking.currency, locale)}</span>
              </td>
              <td className="px-4 py-3 align-top">
                {isBookingStatus(booking.status) ? (
                  <BookingStatusBadge status={booking.status} />
                ) : (
                  <Badge variant="outline">{booking.status}</Badge>
                )}
              </td>
              <td className="px-4 py-3 align-top whitespace-nowrap">
                <time dateTime={booking.bookedAt}>{bookedAt.format(new Date(booking.bookedAt))}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
