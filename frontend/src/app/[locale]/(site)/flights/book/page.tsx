// Passengers, price summary and seat hold (Khaled, A1: FLT-19, FLT-21, FLT-22).
// The work is in src/features/flights/customer.

import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { BookSection } from "@/features/flights/customer/components/book-section";
import { PageContainer, PageHeader } from "@/features/flights/customer/components/page-shell";

export default async function BookFlightPage({
  searchParams,
}: PageProps<"/[locale]/flights/book">) {
  const t = await getTranslations("Flights.book");

  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <BookSection searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
