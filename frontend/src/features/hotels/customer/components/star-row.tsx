// A row of filled stars with its meaning as text for screen readers: a hotel's star class or a
// review's rating (1 to 5). The icons are decorative; `label` carries the words.

import { StarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StarRowProps = {
  count: number;
  /** What the stars mean, e.g. "4-star hotel" or "4 out of 5". */
  label: string;
  className?: string;
};

export function StarRow({ count, label, className }: StarRowProps) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: Math.max(0, Math.round(count)) }, (_, index) => (
        <StarIcon key={index} aria-hidden="true" className="size-3.5 fill-current" />
      ))}
    </span>
  );
}
