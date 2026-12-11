"use client";

// The booking page (FLT-19, FLT-21, FLT-22): the traveller enters the passengers, reviews the
// price the backend computes (POST /api/flight-bookings, nothing held yet), then holds the
// seats for 10 minutes (POST /api/flight-bookings/hold) and goes on to the booking, where
// payment starts. The browser never allocates seats or confirms anything (GEN-11, GEN-13).

import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, Loader2Icon, LockIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "../lib/api";
import { errorCodeOf, isSignInError, type FlightErrorCode } from "../lib/errors";
import { localParts } from "../lib/format";
import {
  countTypes,
  DOCUMENT_NUMBER,
  groupProblem,
  MAX_NAME_LENGTH,
  passengerTypeOn,
} from "../lib/passengers";
import { getCurrentUser, holdBooking, previewBooking } from "../lib/queries";
import { flightRoutes } from "../lib/routes";
import { MAX_SEATED_PASSENGERS, type BookingSelection } from "../lib/search-params";
import type {
  FlightBookingRequest,
  FlightBookingSummary,
  FlightDetails,
  PassengerInput,
  PassengerType,
} from "../lib/types";
import {
  BookingCard,
  InlineAlert,
  PassengerList,
  PriceBreakdown,
  SegmentList,
  StepIndicator,
  TermsSummary,
} from "./booking-parts";
import {
  PassengerCard,
  type BagOffer,
  type DraftField,
  type DraftProblem,
  type PassengerDraft,
} from "./passenger-card";
import { ErrorState, SignInPrompt } from "./state-panels";

type Problems = Record<number, Partial<Record<DraftField, DraftProblem>>>;
type Access = "checking" | "ready" | "signedOut" | FlightErrorCode;

/** Extra bags weigh at most 1 decimal of a kg, like the API's ExtraBagsDto. */
const WEIGHT = /^\d{1,3}(\.\d)?$/;

// Backend field names in "passengers.0.documentNumber" -> the card field that shows it.
const SERVER_FIELDS: Record<string, DraftField> = {
  fullName: "fullName",
  dateOfBirth: "dateOfBirth",
  passengerType: "dateOfBirth",
  documentNumber: "documentNumber",
  extraBags: "extraBags",
};

function emptyDraft(key: number): PassengerDraft {
  return { key, fullName: "", dateOfBirth: "", documentNumber: "", extraBags: "0", bagWeight: "" };
}

type BookingFlowProps = {
  selection: BookingSelection;
  outbound: FlightDetails;
  inbound: FlightDetails | null;
  /** This page with its query, to come back to after signing in. */
  returnTo: string;
};

export function BookingFlow({ selection, outbound, inbound, returnTo }: BookingFlowProps) {
  const t = useTranslations("Flights.book");
  const tErrors = useTranslations("Flights.errors");
  const router = useRouter();

  const [access, setAccess] = useState<Access>("checking");
  // One empty card per passenger counted in the search; the traveller can add or remove.
  const initialCount = Math.max(1, selection.adults + selection.children + selection.infants);
  const [drafts, setDrafts] = useState<PassengerDraft[]>(() =>
    Array.from({ length: initialCount }, (_, index) => emptyDraft(index)),
  );
  // Keys for added cards continue after the first ones, so no two cards share a key.
  const nextKey = useRef(initialCount);
  const [problems, setProblems] = useState<Problems>({});
  const [showGroupProblem, setShowGroupProblem] = useState(false);
  const [requestError, setRequestError] = useState<FlightErrorCode | null>(null);
  const [busy, setBusy] = useState<"review" | "hold" | null>(null);
  // The previewed request and the backend's summary of it; the hold sends the same request.
  const [review, setReview] = useState<{
    request: FlightBookingRequest;
    summary: FlightBookingSummary;
  } | null>(null);

  // Booking needs a signed-in traveller (FLT-19): ask the backend who is signed in.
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

  // Ages count on the outbound departure date at the departure airport (FLT-12, GEN-06).
  const departureDate = localParts(outbound.departureLocalTime).date;
  const types = drafts.map((draft) => passengerTypeOn(draft.dateOfBirth, departureDate));
  const group = groupProblem(countTypes(types));

  const chosenCabins = [
    outbound.cabins.find((cabin) => cabin.category === selection.outbound.cabin),
    inbound?.cabins.find((cabin) => cabin.category === selection.inbound?.cabin),
  ].filter((cabin) => cabin !== undefined);
  const { extraBagPrice, maxExtraBagsPerPassenger } = outbound.policy;
  const bagOffer: BagOffer | null =
    extraBagPrice !== null && (maxExtraBagsPerPassenger ?? 0) > 0
      ? {
          price: extraBagPrice,
          maxPerPassenger: maxExtraBagsPerPassenger ?? 0,
          // Every bag must fit the strictest cabin of the trip (FLT-08).
          maxWeightKg: Math.min(...chosenCabins.map((cabin) => cabin.maxBagWeightKg)),
        }
      : null;

  function updateDraft(key: number, changes: Partial<PassengerDraft>) {
    setDrafts((current) =>
      current.map((draft) => (draft.key === key ? { ...draft, ...changes } : draft)),
    );
    setProblems((current) => {
      const next = { ...current, [key]: { ...current[key] } };
      if ("fullName" in changes) delete next[key].fullName;
      if ("dateOfBirth" in changes) delete next[key].dateOfBirth;
      if ("documentNumber" in changes) delete next[key].documentNumber;
      if ("extraBags" in changes || "bagWeight" in changes) delete next[key].extraBags;
      return next;
    });
    setRequestError(null);
  }

  function addPassenger() {
    const key = nextKey.current;
    nextKey.current += 1;
    setDrafts((current) => [...current, emptyDraft(key)]);
  }

  function removePassenger(key: number) {
    setDrafts((current) => current.filter((draft) => draft.key !== key));
  }

  /** The form's own checks, the same rules as the API (it checks them again). */
  function validate(): Problems {
    const found: Problems = {};
    drafts.forEach((draft, index) => {
      const own: Partial<Record<DraftField, DraftProblem>> = {};
      const name = draft.fullName.trim();
      if (!name) own.fullName = "required";
      else if (name.length > MAX_NAME_LENGTH) own.fullName = "tooLong";
      if (!draft.dateOfBirth) own.dateOfBirth = "required";
      else if (types[index] === null) {
        own.dateOfBirth = draft.dateOfBirth > departureDate ? "bornAfterDeparture" : "invalidDate";
      }
      if (!DOCUMENT_NUMBER.test(draft.documentNumber.trim()))
        own.documentNumber = "documentInvalid";
      if (bagOffer && Number(draft.extraBags) > 0) {
        const weight = Number(draft.bagWeight);
        if (!WEIGHT.test(draft.bagWeight.trim()) || weight <= 0 || weight > bagOffer.maxWeightKg) {
          own.extraBags = "bagWeight";
        }
      }
      if (Object.keys(own).length > 0) found[draft.key] = own;
    });
    return found;
  }

  function buildRequest(): FlightBookingRequest {
    const passengers: PassengerInput[] = drafts.map((draft, index) => {
      const bags = Number(draft.extraBags);
      return {
        fullName: draft.fullName.trim(),
        dateOfBirth: draft.dateOfBirth,
        passengerType: types[index] as PassengerType,
        documentNumber: draft.documentNumber.trim().toUpperCase(),
        ...(bagOffer && bags > 0
          ? { extraBags: { count: bags, weightKg: Number(draft.bagWeight) } }
          : {}),
      };
    });
    return {
      tripType: selection.tripType,
      outbound: selection.outbound,
      ...(selection.inbound ? { inbound: selection.inbound } : {}),
      passengers,
    };
  }

  /** Shows a failed call: sign-in prompt, field errors under their fields, or a message. */
  function showFailure(error: unknown) {
    if (isSignInError(error)) {
      setAccess("signedOut");
      return;
    }
    const code = errorCodeOf(error);
    const fieldProblem: DraftProblem =
      code === "PASSENGER_TYPE_MISMATCH"
        ? "typeMismatch"
        : code === "EXTRA_BAGS_NOT_ALLOWED"
          ? "bagsNotAllowed"
          : "checkField";
    if (error instanceof ApiError && error.fieldErrors.length > 0) {
      const found: Problems = {};
      for (const fieldError of error.fieldErrors) {
        const match = /^passengers\.(\d+)\.(\w+)/.exec(fieldError.field);
        const draft = match ? drafts[Number(match[1])] : undefined;
        const field = match ? SERVER_FIELDS[match[2]] : undefined;
        if (draft && field) found[draft.key] = { ...found[draft.key], [field]: fieldProblem };
      }
      setProblems(found);
    }
    setRequestError(code);
  }

  async function onReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setProblems(found);
    setShowGroupProblem(group !== null);
    setRequestError(null);
    if (Object.keys(found).length > 0 || group !== null) return;

    const request = buildRequest();
    setBusy("review");
    try {
      const summary = await previewBooking(request);
      setReview({ request, summary });
      window.scrollTo({ top: 0 });
    } catch (error) {
      showFailure(error);
    } finally {
      setBusy(null);
    }
  }

  async function onHold() {
    if (!review) return;
    setBusy("hold");
    setRequestError(null);
    try {
      const booking = await holdBooking(review.request);
      // Stays busy while the booking page opens.
      router.push(flightRoutes.booking(booking.id));
    } catch (error) {
      setBusy(null);
      showFailure(error);
    }
  }

  function backToPassengers() {
    setReview(null);
    setRequestError(null);
  }

  if (access === "checking") return <BookingSkeleton />;
  if (access === "signedOut") return <SignInPrompt returnTo={returnTo} />;
  if (access !== "ready") return <ErrorState code={access} />;

  const segments = review?.summary.segments ?? [];

  return (
    <div className="flex flex-col gap-8">
      <StepIndicator current={review ? "review" : "passengers"} />

      {review ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="flex flex-col gap-6">
            <BookingCard title={t("flightsTitle")}>
              <SegmentList segments={segments} />
            </BookingCard>
            <BookingCard
              title={t("passengersTitle")}
              aside={
                <Button variant="link" size="sm" className="px-0" onClick={backToPassengers}>
                  {t("edit")}
                </Button>
              }
            >
              <PassengerList
                passengers={review.summary.passengers}
                currency={review.summary.price.currency}
              />
            </BookingCard>
            <BookingCard title={t("termsTitle")}>
              <TermsSummary policy={review.summary.policy} />
            </BookingCard>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold tracking-tight">{t("priceTitle")}</h2>
            <PriceBreakdown price={review.summary.price} />
            {requestError ? <InlineAlert>{tErrors(requestError)}</InlineAlert> : null}
            <Button
              size="lg"
              shape="pill"
              className="w-full"
              disabled={busy !== null}
              onClick={onHold}
            >
              {busy === "hold" ? (
                <Loader2Icon
                  data-icon="inline-start"
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <LockIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {busy === "hold" ? t("holding") : t("hold")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("holdNote")}</p>
            <Button variant="outline" disabled={busy !== null} onClick={backToPassengers}>
              <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
              {t("backToPassengers")}
            </Button>
          </div>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={onReview}
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start"
        >
          <div className="flex flex-col gap-4">
            {drafts.map((draft, index) => (
              <PassengerCard
                key={draft.key}
                index={index}
                draft={draft}
                problems={problems[draft.key] ?? {}}
                type={types[index]}
                departureDate={departureDate}
                bagOffer={bagOffer}
                onChange={(changes) => updateDraft(draft.key, changes)}
                onRemove={drafts.length > 1 ? () => removePassenger(draft.key) : undefined}
              />
            ))}
            <div className="flex flex-col gap-3">
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={addPassenger}
                disabled={drafts.length >= MAX_SEATED_PASSENGERS * 2}
              >
                <PlusIcon data-icon="inline-start" />
                {t("addPassenger")}
              </Button>
              <p className="text-sm text-muted-foreground">{t("rules")}</p>
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold tracking-tight">{t("tripTitle")}</h2>
            <SegmentList
              segments={[outbound, ...(inbound ? [inbound] : [])].map((flight, index) => {
                const cabin =
                  index === 0 ? selection.outbound.cabin : (selection.inbound?.cabin ?? "ECONOMY");
                const offer = flight.cabins.find((item) => item.category === cabin);
                return {
                  flightNumber: flight.flightNumber,
                  departureAirportId: flight.departureAirport.id,
                  arrivalAirportId: flight.arrivalAirport.id,
                  departureLocalTime: flight.departureLocalTime,
                  arrivalLocalTime: flight.arrivalLocalTime,
                  durationMinutes: flight.durationMinutes,
                  cabin,
                  pricePerSeat: offer?.pricePerSeat ?? "0",
                  freeBaggageCount: offer?.freeBaggageCount ?? 0,
                  maxBagWeightKg: offer?.maxBagWeightKg ?? 0,
                };
              })}
            />
            {/* The group rule only makes sense once every passenger's age is known. */}
            {showGroupProblem && group && types.every((type) => type !== null) ? (
              <InlineAlert>{t(`group.${group}`)}</InlineAlert>
            ) : null}
            {requestError ? <InlineAlert>{tErrors(requestError)}</InlineAlert> : null}
            <Button
              type="submit"
              size="lg"
              shape="pill"
              className="w-full"
              disabled={busy !== null}
            >
              {busy === "review" ? (
                <Loader2Icon
                  data-icon="inline-start"
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : null}
              {busy === "review" ? t("checking") : t("review")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("reviewNote")}</p>
          </div>
        </form>
      )}
    </div>
  );
}

/** Placeholder while the page checks who is signed in. */
function BookingSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-hidden="true">
      <Skeleton className="h-6 w-80 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
