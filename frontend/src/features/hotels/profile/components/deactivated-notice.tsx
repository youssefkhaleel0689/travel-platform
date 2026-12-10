// ACC-15: shown on the profile page while an admin has deactivated the hotel. It is hidden
// from search and cannot be booked; its moderator can still edit the profile and photos.

import { CircleSlashIcon } from "lucide-react";
import { useTranslations } from "next-intl";

export function DeactivatedNotice() {
  const t = useTranslations("HotelProfile.deactivated");
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-border bg-card p-4"
    >
      <CircleSlashIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
      <div className="flex flex-col gap-1">
        <p className="font-medium">{t("title")}</p>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
    </div>
  );
}
