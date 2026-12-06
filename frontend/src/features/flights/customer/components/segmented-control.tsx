"use client";

// A small choice between a few options (one way / round trip, booking groups) drawn as a
// pill-shaped switch. It is a radio group: arrow keys move the choice, as in a native group.

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { useDirection } from "@/components/ui/direction";

type SegmentedControlProps<T extends string> = {
  value: T;
  options: readonly { value: T; label: React.ReactNode }[];
  onValueChange: (value: T) => void;
  "aria-label": string;
  className?: string;
};

export function SegmentedControl<T extends string>({
  value,
  options,
  onValueChange,
  "aria-label": ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  const dir = useDirection();
  const groupRef = useRef<HTMLDivElement | null>(null);

  // Arrow keys follow the reading direction: in RTL the left arrow moves to the next option.
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backward = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    if (event.key !== forward && event.key !== backward) return;
    event.preventDefault();
    const index = options.findIndex((option) => option.value === value);
    const step = event.key === forward ? 1 : -1;
    const next = options[(index + step + options.length) % options.length];
    onValueChange(next.value);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`)?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={cn(
        "inline-flex w-fit rounded-full border border-border bg-background p-1",
        className,
      )}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            data-value={option.value}
            // Only the checked option is in the tab order, like a native radio group.
            tabIndex={checked ? 0 : -1}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "h-8 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
              "focus-visible:ring-3 focus-visible:ring-ring/50",
              checked
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
