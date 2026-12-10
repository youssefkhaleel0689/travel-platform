// Guests per room and the hold (Youssef, B2: HTL-16, HTL-18). The work is in
// src/features/hotels/customer; this file only places it in the shell, like the flight booking.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { BookSection } from "@/features/hotels/customer/components/book-section";

export default async function BookHotelPage({ searchParams }: PageProps<"/[locale]/hotels/book">) {
  const t = await getTranslations("Hotels.book");

  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      {/* The hotel, stay and rooms come from the URL: read per request, so behind Suspense. */}
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <BookSection searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
