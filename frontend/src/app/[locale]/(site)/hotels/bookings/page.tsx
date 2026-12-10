// My stays (Youssef, B2: HTL-20). The work is in src/features/hotels/customer; this file only
// places it in the shell, like the flight bookings.

import { Suspense } from "react";
import { SearchIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { MyStays } from "@/features/hotels/customer/components/my-stays";
import { readStaysQuery } from "@/features/hotels/customer/components/stays-query";
import { hotelRoutes } from "@/features/hotels/customer/lib/routes";
import type { RawSearchParams } from "@/features/hotels/customer/lib/search-params";

export default async function MyStaysPage({
  searchParams,
}: PageProps<"/[locale]/hotels/bookings">) {
  const t = await getTranslations("Hotels.stays");

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild variant="outline">
            <Link href={hotelRoutes.search}>
              <SearchIcon data-icon="inline-start" />
              {t("searchHotels")}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
        <StaysLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The tab and page are in the URL (read per request); the bookings are loaded in the browser,
// with the signed-in user's cookie.
async function StaysLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { group, page } = readStaysQuery(await searchParams);
  return <MyStays group={group} page={page} />;
}
