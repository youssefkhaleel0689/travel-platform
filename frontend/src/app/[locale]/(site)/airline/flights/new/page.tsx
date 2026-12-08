// Airline moderator: create a flight (Marawan, A2: FLT-03, GEN-06). The work is in
// src/features/flights/airline.

import { ArrowLeftIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";
import { NewFlight } from "@/features/flights/airline/components/new-flight";
import { airlineRoutes } from "@/features/flights/airline/lib/routes";
import { Link } from "@/i18n/navigation";

export default async function NewFlightPage() {
  const t = await getTranslations("Airline.newFlight");
  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="ghost">
            <Link href={airlineRoutes.flights}>
              <ArrowLeftIcon data-icon="inline-start" className="rtl:rotate-180" />
              {t("back")}
            </Link>
          </Button>
        }
      />
      <NewFlight />
    </PageContainer>
  );
}
