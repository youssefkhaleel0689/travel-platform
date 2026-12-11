"use client";

// The booking page (HTL-16, HTL-18): the traveller puts guests in each chosen room, checks the
// stay, the per-room totals and the hotel's policy, then holds the rooms for 10 minutes
// (POST /api/hotel-bookings) and goes on to the booking, where payment starts. The guest
// rules are checked live with guestProblems (lib/guests.ts, a mirror of the backend's); the
// backend checks them again, computes the total and decides every status (GEN-11, GEN-13).

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  BedIcon,
  Loader2Icon,
  LockIcon,
  PlusIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DataLabel } from "@/components/common/page-shell";
import { ErrorState, SignInPrompt } from "@/components/common/state-panels";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { VERIFY_EMAIL_PATH } from "@/features/email-verification/lib/api";
import { errorCodeOf, isSignInError, type HotelErrorCode } from "../lib/errors";
import { formatPrice, formatStayDates } from "../lib/format";
import {
  buildBookingRequest,
  CHILD_MAX_AGE,
  guestProblems,
  type GuestDraft,
  type GuestProblem,
  type RoomDraft,
} from "../lib/guests";
import { createHotelBooking } from "../lib/queries";
import { hotelRoutes, signInHref } from "../lib/routes";
import type { AvailableRoom, GuestType, HotelPolicy } from "../lib/types";
import { getCurrentUser } from "./account";
import { BookingCard, InlineAlert } from "./booking-parts";
import { PolicySummary } from "./policy-summary";

type Access = "checking" | "ready" | "signedOut" | HotelErrorCode;

/** A guest with a stable key for React (indexes shift when one is removed). */
type FormGuest = GuestDraft & { key: number };
type FormRoom = RoomDraft & { guests: FormGuest[] };

/** What the last hold attempt answered, when it failed. */
type HoldFailure = { code: HotelErrorCode; rooms: number[] };

type HoldFormProps = {
  hotel: { id: string; name: string; address: string };
  stay: { checkInDate: string; checkOutDate: string; guestCount: number };
  nights: number;
  /** The chosen rooms that are still free, in the order chosen. */
  rooms: AvailableRoom[];
  /** Chosen rooms that are no longer free for the stay. */
  unavailableCount: number;
  policy: HotelPolicy;
  /** The hotel page's query for the same stay, to choose rooms again. */
  chooseAgainQuery: Record<string, string>;
  /** This page with its query, to come back to after signing in. */
  returnTo: string;
};

export function HoldForm({
  hotel,
  stay,
  nights,
  rooms,
  unavailableCount,
  policy,
  chooseAgainQuery,
  returnTo,
}: HoldFormProps) {
  const t = useTranslations("Hotels");
  const locale = useLocale();
  const router = useRouter();

  const [access, setAccess] = useState<Access>("checking");
  // One adult in the first room to start with; the traveller adds the rest.
  const nextKey = useRef(1);
  const [drafts, setDrafts] = useState<FormRoom[]>(() =>
    rooms.map((room, index) => ({
      roomId: room.roomId,
      maxOccupancy: room.maxOccupancy,
      guests: index === 0 ? [{ key: 0, type: "ADULT", fullName: "", age: null }] : [],
    })),
  );
  const [busy, setBusy] = useState(false);
  // A ref as well as state: a second click in the same frame must not send a second hold.
  const sending = useRef(false);
  const [failure, setFailure] = useState<HoldFailure | null>(null);

  // Holding needs a signed-in traveller: ask the backend who is signed in (like Khaled's flow).
  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => {
        if (active) setAccess(user.role === "USER" ? "ready" : "FORBIDDEN");
      })
      .catch((error: unknown) => {
        if (active) setAccess(isSignInError(error) ? "signedOut" : errorCodeOf(error));
      });
    return () => {
      active = false;
    };
  }, []);

  const problems = guestProblems(drafts);
  const chooseAgainHref = { pathname: hotelRoutes.details(hotel.id), query: chooseAgainQuery };

  function changeRoom(roomIndex: number, change: (guests: FormGuest[]) => FormGuest[]) {
    setDrafts((current) =>
      current.map((room, index) =>
        index === roomIndex ? { ...room, guests: change(room.guests) } : room,
      ),
    );
    setFailure(null);
  }

  function addGuest(roomIndex: number, type: GuestType) {
    const key = nextKey.current;
    nextKey.current += 1;
    changeRoom(roomIndex, (guests) => [...guests, { key, type, fullName: "", age: null }]);
  }

  function updateGuest(roomIndex: number, key: number, changes: Partial<GuestDraft>) {
    changeRoom(roomIndex, (guests) =>
      guests.map((guest) => (guest.key === key ? { ...guest, ...changes } : guest)),
    );
  }

  function removeGuest(roomIndex: number, key: number) {
    changeRoom(roomIndex, (guests) => guests.filter((guest) => guest.key !== key));
  }

  /** Shows a failed hold: the sign-in prompt, rooms to check, or a message by code. */
  function showFailure(error: unknown) {
    if (isSignInError(error)) {
      setAccess("signedOut");
      return;
    }
    const code = errorCodeOf(error);
    // VALIDATION_FAILED names fields like "rooms.1.assignedGuests.0.age": mark that room.
    const marked = new Set<number>();
    if (code === "VALIDATION_FAILED" && error instanceof ApiError) {
      for (const fieldError of error.fieldErrors) {
        const match = /^rooms\.(\d+)/.exec(fieldError.field);
        if (match && Number(match[1]) < drafts.length) marked.add(Number(match[1]));
      }
    }
    setFailure({ code, rooms: [...marked] });
  }

  async function onHold(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || problems.length > 0 || unavailableCount > 0) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    try {
      const booking = await createHotelBooking(
        buildBookingRequest(hotel.id, stay.checkInDate, stay.checkOutDate, drafts),
      );
      // Stays busy while the booking page opens.
      router.push(hotelRoutes.booking(booking._id));
    } catch (error) {
      sending.current = false;
      setBusy(false);
      showFailure(error);
    }
  }

  if (access === "checking") return <HoldFormSkeleton />;
  if (access === "signedOut") {
    return (
      <SignInPrompt
        title={t("book.signInTitle")}
        description={t("book.signInDescription")}
        signInLabel={t("book.signIn")}
        href={signInHref(returnTo)}
      />
    );
  }
  if (access !== "ready") {
    return <ErrorState title={t("states.errorTitle")} description={t(`errors.${access}`)} />;
  }

  const chooseAgain = (
    <Button asChild variant="outline" className="w-fit">
      <Link href={chooseAgainHref}>
        <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
        {t("book.chooseAgain")}
      </Link>
    </Button>
  );

  // Every chosen room was taken in the meantime: nothing to fill in.
  if (rooms.length === 0) {
    return (
      <InlineAlert>
        <p>{t("book.unavailable", { count: unavailableCount })}</p>
        {chooseAgain}
      </InlineAlert>
    );
  }

  const dates = formatStayDates(stay.checkInDate, stay.checkOutDate, locale);
  const formProblems = problems.filter(
    (problem) => problem.code === "needAdult" || problem.code === "tooManyRooms",
  );

  return (
    <form
      noValidate
      onSubmit={onHold}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start"
    >
      <div className="flex min-w-0 flex-col gap-6">
        {unavailableCount > 0 ? (
          <InlineAlert>
            <p>{t("book.unavailable", { count: unavailableCount })}</p>
            {chooseAgain}
          </InlineAlert>
        ) : null}

        {rooms.map((room, roomIndex) => (
          <RoomGuests
            key={room.roomId}
            room={room}
            guests={drafts[roomIndex].guests}
            problems={problems}
            roomIndex={roomIndex}
            serverMarked={failure?.rooms.includes(roomIndex) ?? false}
            disabled={busy}
            onAdd={(type) => addGuest(roomIndex, type)}
            onChange={(key, changes) => updateGuest(roomIndex, key, changes)}
            onRemove={(key) => removeGuest(roomIndex, key)}
          />
        ))}

        <BookingCard title={t("details.policyTitle")} titleId="hotel-book-policy">
          <PolicySummary
            checkInTime={policy.checkInTime}
            checkOutTime={policy.checkOutTime}
            tiers={policy.cancellationTiers}
            isDefault={policy.isDefault === true}
          />
        </BookingCard>
      </div>

      <section
        aria-labelledby="hotel-book-summary"
        className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-24"
      >
        <h2 id="hotel-book-summary" className="text-lg font-semibold tracking-tight">
          {t("book.summaryTitle")}
        </h2>
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            <bdi>{hotel.name}</bdi>
          </p>
          <p className="text-sm text-muted-foreground">
            <bdi>{hotel.address}</bdi>
          </p>
        </div>
        <p className="text-sm">
          {dates.checkIn} – {dates.checkOut}
          <span aria-hidden="true"> · </span>
          {t("results.nights", { count: nights })}
        </p>

        <ul className="flex flex-col gap-3 border-t border-border pt-4">
          {rooms.map((room) => (
            <li key={room.roomId} className="flex items-baseline justify-between gap-4 text-sm">
              <span className="min-w-0">
                <bdi>{room.name}</bdi>{" "}
                <span className="text-muted-foreground">
                  {t("details.roomNumber", { number: room.roomNumber })}
                </span>
              </span>
              <span className="shrink-0 font-mono font-medium tabular-nums">
                <span dir="ltr">{formatPrice(room.totalStayPrice, "USD", locale)}</span>
              </span>
            </li>
          ))}
        </ul>
        {/* No sum here: the backend computes the total when it holds the rooms (PAY-04). */}
        <p className="text-xs text-muted-foreground">{t("book.totalNote")}</p>

        {formProblems.map((problem) => (
          <FieldError key={problem.code}>{t(`book.problems.${problem.code}`)}</FieldError>
        ))}
        {failure ? (
          <InlineAlert>
            <p>{t(`errors.${failure.code}`)}</p>
            {failure.code === "ROOM_UNAVAILABLE" ? chooseAgain : null}
            {/* ACC-02: the page where the traveller can resend the verification email. */}
            {failure.code === "EMAIL_NOT_VERIFIED" ? (
              <Button asChild variant="outline" className="w-fit">
                <Link href={VERIFY_EMAIL_PATH}>{t("book.verifyEmail")}</Link>
              </Button>
            ) : null}
          </InlineAlert>
        ) : null}

        <Button
          type="submit"
          size="lg"
          shape="pill"
          className="w-full"
          disabled={busy || problems.length > 0 || unavailableCount > 0}
          aria-describedby="hotel-book-hold-note"
        >
          {busy ? (
            <Loader2Icon
              data-icon="inline-start"
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <LockIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {busy ? t("book.holding") : t("book.hold")}
        </Button>
        <p id="hotel-book-hold-note" className="text-xs text-muted-foreground">
          {problems.length > 0 ? t("book.fixProblems") : t("book.holdNote")}
        </p>
      </section>
    </form>
  );
}

type RoomGuestsProps = {
  room: AvailableRoom;
  guests: FormGuest[];
  /** Every problem of the form; this card shows the ones of its room. */
  problems: GuestProblem[];
  roomIndex: number;
  /** The backend refused the hold because of this room. */
  serverMarked: boolean;
  disabled: boolean;
  onAdd: (type: GuestType) => void;
  onChange: (key: number, changes: Partial<GuestDraft>) => void;
  onRemove: (key: number) => void;
};

/** One chosen room: its facts and price, and the guests staying in it. */
function RoomGuests({
  room,
  guests,
  problems,
  roomIndex,
  serverMarked,
  disabled,
  onAdd,
  onChange,
  onRemove,
}: RoomGuestsProps) {
  const t = useTranslations("Hotels");
  const locale = useLocale();
  const titleId = `hotel-book-room-${roomIndex}`;
  const roomProblems = problems.filter(
    (problem) =>
      (problem.code === "noGuests" ||
        problem.code === "tooManyGuests" ||
        problem.code === "duplicateRoom") &&
      problem.room === roomIndex,
  );
  const full = guests.length >= room.maxOccupancy;
  // Numbered per type: Adult 1, Adult 2, Child 1.
  const numbers = new Map<number, number>();
  const counts: Record<GuestType, number> = { ADULT: 0, CHILD: 0 };
  for (const guest of guests) {
    counts[guest.type] += 1;
    numbers.set(guest.key, counts[guest.type]);
  }

  function problemOf(guestIndex: number, codes: GuestProblem["code"][]) {
    return problems.find(
      (problem) =>
        codes.includes(problem.code) &&
        "guest" in problem &&
        problem.room === roomIndex &&
        problem.guest === guestIndex,
    );
  }

  return (
    <BookingCard
      titleId={titleId}
      title={
        <>
          <bdi>{room.name}</bdi>{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {t("details.roomNumber", { number: room.roomNumber })}
          </span>
        </>
      }
      aside={
        <span className="flex items-baseline gap-2 text-sm text-muted-foreground">
          <span className="font-mono text-base font-semibold text-foreground tabular-nums">
            <span dir="ltr">{formatPrice(room.pricePerNight, "USD", locale)}</span>
          </span>
          {t("results.perNight")}
        </span>
      }
    >
      <div className="flex flex-col gap-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <li>
            <bdi>{room.type}</bdi>
          </li>
          <li className="flex items-center gap-1.5">
            <BedIcon aria-hidden="true" className="size-4" />
            {t("details.beds", { count: room.beds })}
          </li>
          <li className="flex items-center gap-1.5">
            <UsersIcon aria-hidden="true" className="size-4" />
            {t("details.sleeps", { count: room.maxOccupancy })}
          </li>
        </ul>
        <p className="flex items-baseline gap-2 text-sm">
          <DataLabel>{t("details.totalFor", { count: room.nights })}</DataLabel>
          <span className="font-mono font-medium tabular-nums">
            <span dir="ltr">{formatPrice(room.totalStayPrice, "USD", locale)}</span>
          </span>
        </p>
      </div>

      <fieldset className="flex flex-col gap-4 border-t border-border pt-5" disabled={disabled}>
        <legend className="sr-only">{t("book.guestsIn", { room: room.name })}</legend>
        {guests.length > 0 ? (
          <ul className="flex flex-col gap-4">
            {guests.map((guest, guestIndex) => {
              const label = t(guest.type === "CHILD" ? "book.child" : "book.adult", {
                number: numbers.get(guest.key) ?? guestIndex + 1,
              });
              const id = `${titleId}-guest-${guest.key}`;
              const nameProblem = problemOf(guestIndex, ["nameTooLong"]);
              const ageProblem = problemOf(guestIndex, ["childAge", "adultAge"]);
              return (
                <li
                  key={guest.key}
                  className="flex flex-col gap-3 rounded-lg border border-border p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">{label}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("book.removeGuest", { guest: label })}
                      onClick={() => onRemove(guest.key)}
                    >
                      <XIcon aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
                    <Field data-invalid={nameProblem ? true : undefined}>
                      <FieldLabel htmlFor={`${id}-name`}>{t("book.fullName")}</FieldLabel>
                      <Input
                        id={`${id}-name`}
                        autoComplete="off"
                        value={guest.fullName}
                        aria-invalid={nameProblem ? true : undefined}
                        aria-describedby={nameProblem ? `${id}-name-error` : undefined}
                        onChange={(event) => onChange(guest.key, { fullName: event.target.value })}
                      />
                      {nameProblem ? (
                        <FieldError id={`${id}-name-error`}>
                          {t(`book.problems.${nameProblem.code}`)}
                        </FieldError>
                      ) : null}
                    </Field>
                    {guest.type === "CHILD" ? (
                      <Field data-invalid={ageProblem ? true : undefined}>
                        <FieldLabel htmlFor={`${id}-age`}>{t("book.age")}</FieldLabel>
                        <Input
                          id={`${id}-age`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={CHILD_MAX_AGE}
                          step={1}
                          required
                          dir="ltr"
                          className="font-mono tabular-nums"
                          value={guest.age ?? ""}
                          aria-invalid={ageProblem ? true : undefined}
                          aria-describedby={ageProblem ? `${id}-age-error` : undefined}
                          onChange={(event) =>
                            onChange(guest.key, {
                              age: event.target.value === "" ? null : Number(event.target.value),
                            })
                          }
                        />
                        {ageProblem ? (
                          <FieldError id={`${id}-age-error`}>
                            {t(`book.problems.${ageProblem.code}`, { max: CHILD_MAX_AGE })}
                          </FieldError>
                        ) : null}
                      </Field>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}

        {roomProblems.map((problem) => (
          <FieldError key={problem.code}>
            {t(`book.problems.${problem.code}`, { count: room.maxOccupancy })}
          </FieldError>
        ))}
        {serverMarked ? <FieldError>{t("book.problems.checkRoom")}</FieldError> : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={full} onClick={() => onAdd("ADULT")}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t("book.addAdult")}
          </Button>
          <Button type="button" variant="outline" disabled={full} onClick={() => onAdd("CHILD")}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t("book.addChild")}
          </Button>
          {full ? (
            <p className="text-sm text-muted-foreground">
              {t("book.roomFull", { count: room.maxOccupancy })}
            </p>
          ) : null}
        </div>
      </fieldset>
    </BookingCard>
  );
}

function HoldFormSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" aria-hidden="true">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
