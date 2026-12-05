// Placeholder: Abdelrahman (D1) replaces this page
import { getTranslations } from "next-intl/server";
import { Map as MapIcon } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default async function ItinerariesPage() {
  const tNav = await getTranslations("Nav");
  const t = await getTranslations("Placeholder");

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-24">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapIcon />
          </EmptyMedia>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{tNav("itineraries")}</h1>
          <EmptyTitle>{t("title")}</EmptyTitle>
          <EmptyDescription>{t("description")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
