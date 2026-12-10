// ACC-15: shown on every airline page while the admin has deactivated the airline. Its
// flights are hidden from search, and the backend refuses flight, cabin and policy changes.

import { CircleSlashIcon } from "lucide-react";
import { useTranslations } from "next-intl";

export function DeactivatedNotice() {
  const t = useTranslations("Airline.deactivated");
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
      <CircleSlashIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
      <div className="flex flex-col gap-1">
        <p className="font-medium">{t("title")}</p>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
    </div>
  );
}
