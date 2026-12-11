// My itineraries (Abdelrahman, D1: ITN-01). The work is in src/features/itineraries; this
// file only places it in the shell.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { CompassIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ItineraryList, ListSkeleton } from "@/features/itineraries/components/itinerary-list";
import { PageContainer, PageHeader } from "@/features/itineraries/components/page-shell";
import { itineraryRoutes } from "@/features/itineraries/lib/routes";
import { pageOf, type RawSearchParams } from "@/features/itineraries/lib/search-params";

export default async function ItinerariesPage({ searchParams }: PageProps<"/[locale]/itineraries">) {
  const t = await getTranslations("Itineraries.list");

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button asChild variant="outline" shape="pill">
              <Link href={itineraryRoutes.discover}>
                <CompassIcon data-icon="inline-start" />
                {t("discover")}
              </Link>
            </Button>
            <Button asChild shape="pill">
              <Link href={itineraryRoutes.create}>
                <PlusIcon data-icon="inline-start" />
                {t("create")}
              </Link>
            </Button>
          </>
        }
      />
      {/* The page number is in the URL (read per request); the list loads in the browser,
          with the signed-in user's cookie. */}
      <Suspense fallback={<ListSkeleton />}>
        <ListLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function ListLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <ItineraryList page={pageOf(await searchParams)} />;
}
