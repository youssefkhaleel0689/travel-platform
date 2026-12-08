// A hotel's own state (ACC-15): Active or Deactivated. Outlined badge, dot and word, like the
// booking state badges (DESIGN.md).

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { HotelStatus } from "../lib/types";

const statusColour = {
  ACTIVE: "text-success",
  DEACTIVATED: "text-muted-foreground",
} as const satisfies Record<HotelStatus, string>;

export function HotelStatusBadge({
  status,
  className,
}: {
  status: HotelStatus;
  className?: string;
}) {
  const t = useTranslations("HotelProfile.hotelStatus");
  return (
    <Badge variant="outline" data-status={status} className={cn(statusColour[status], className)}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {t(status)}
    </Badge>
  );
}
