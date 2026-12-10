// An airline's own state (ACC-15): Active or Deactivated. Outlined badge, dot and word,
// like the booking and flight state badges.

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AirlineStatus } from "../lib/types";

const statusColour = {
  ACTIVE: "text-success",
  DEACTIVATED: "text-muted-foreground",
} as const satisfies Record<AirlineStatus, string>;

export function AirlineStatusBadge({
  status,
  className,
}: {
  status: AirlineStatus;
  className?: string;
}) {
  const t = useTranslations("Airline.airlineStatus");
  return (
    <Badge variant="outline" data-status={status} className={cn(statusColour[status], className)}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {t(status)}
    </Badge>
  );
}
