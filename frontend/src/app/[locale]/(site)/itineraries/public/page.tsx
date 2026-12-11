// Discover public itineraries (Abdelrahman, D1: ITN-20). The work is in
// src/features/itineraries.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { PageContainer, PageHeader } from "@/features/itineraries/components/page-shell";
import { PublicSearchView } from "@/features/itineraries/components/public-search";
import { itineraryRoutes } from "@/features/itineraries/lib/routes";
import { parsePublicSearch, type RawSearchParams } from "@/features/itineraries/lib/search-params";

export default async function DiscoverItinerariesPage({
  searchParams,
}: PageProps<"/[locale]/itineraries/public">) {
  const t = await getTranslations("Itineraries.discover");

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="outline" shape="pill">
            <Link href={itineraryRoutes.list}>
              <MapIcon data-icon="inline-start" />
              {t("myItineraries")}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
        <SearchLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function SearchLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <PublicSearchView search={parsePublicSearch(await searchParams)} />;
}
