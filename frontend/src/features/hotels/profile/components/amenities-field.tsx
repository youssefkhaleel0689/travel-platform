"use client";

// HTL-01: the hotel's amenities, plain strings shown as small outlined chips. Each new one
// is trimmed and its inner spaces collapsed, and a case-insensitive duplicate is refused,
// the same way the backend normalises them (CreateHotelDto). Limits: 30 amenities of at
// most 50 characters each.

import { useId, useState, type KeyboardEvent } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { HOTEL_LIMITS } from "../lib/types";

/** Trims an amenity and collapses its inner whitespace, like the backend. */
export function normalizeAmenity(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

type Problem = "amenityTooLong" | "amenityDuplicate" | "amenitiesTooMany";

type AmenitiesFieldProps = {
  id: string;
  value: string[];
  onChange: (amenities: string[]) => void;
  disabled?: boolean;
  /** A problem with the whole list found on submit or by the backend. */
  error?: React.ReactNode;
};

export function AmenitiesField({ id, value, onChange, disabled, error }: AmenitiesFieldProps) {
  const t = useTranslations("HotelProfile.form");
  const errorId = useId();
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const full = value.length >= HOTEL_LIMITS.amenitiesMax;

  function add() {
    const amenity = normalizeAmenity(draft);
    if (!amenity) return;
    const found: Problem | null = full
      ? "amenitiesTooMany"
      : amenity.length > HOTEL_LIMITS.amenityMax
        ? "amenityTooLong"
        : value.some((item) => item.toLowerCase() === amenity.toLowerCase())
          ? "amenityDuplicate"
          : null;
    if (found) {
      setProblem(found);
      return;
    }
    onChange([...value, amenity]);
    setDraft("");
    setProblem(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter adds the amenity instead of submitting the whole form.
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    }
  }

  const shownError = problem ? t(`problems.${problem}`) : error;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          id={id}
          dir="auto"
          value={draft}
          className="h-10"
          placeholder={t("amenityPlaceholder")}
          disabled={disabled || full}
          onChange={(event) => {
            setDraft(event.target.value);
            setProblem(null);
          }}
          onKeyDown={onKeyDown}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={shownError ? errorId : undefined}
        />
        <Button
          type="button"
          variant="outline"
          disabled={disabled || full || !normalizeAmenity(draft)}
          onClick={add}
        >
          <PlusIcon data-icon="inline-start" />
          {t("addAmenity")}
        </Button>
      </div>

      {value.length > 0 ? (
        <ul aria-label={t("amenities")} className="flex flex-wrap gap-2">
          {value.map((amenity) => (
            <li key={amenity.toLowerCase()}>
              <Badge variant="outline" className="h-7 gap-1 ps-3 pe-1 text-sm font-normal">
                <bdi>{amenity}</bdi>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={disabled}
                  className="rounded-full"
                  aria-label={t("removeAmenity", { amenity })}
                  onClick={() => onChange(value.filter((item) => item !== amenity))}
                >
                  <XIcon />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("noAmenities")}</p>
      )}

      <FieldDescription>
        {t("amenitiesHint", { count: value.length, max: HOTEL_LIMITS.amenitiesMax })}
      </FieldDescription>
      {shownError ? <FieldError id={errorId}>{shownError}</FieldError> : null}
    </div>
  );
}
