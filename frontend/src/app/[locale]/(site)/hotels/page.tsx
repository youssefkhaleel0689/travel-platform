// Hotel search and results (Youssef, B2: HTL-11, HTL-12). The work is in
// src/features/hotels/customer; this file only places it in the shell, like the flights page.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { LuggageIcon } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  HotelSearchSection,
  SearchFormSkeleton,
} from "@/features/hotels/customer/components/search-section";
import { hotelRoutes } from "@/features/hotels/customer/lib/routes";

export default async function HotelsPage({ searchParams }: PageProps<"/[locale]/hotels">) {
  const t = await getTranslations("Hotels.searchPage");

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="outline">
            <Link href={hotelRoutes.myBookings}>
              <LuggageIcon data-icon="inline-start" />
              {t("myBookings")}
            </Link>
          </Button>
        }
      />
      {/* The criteria are in the URL: read per request, so behind Suspense. */}
      <Suspense fallback={<SearchFormSkeleton />}>
        <HotelSearchSection searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
