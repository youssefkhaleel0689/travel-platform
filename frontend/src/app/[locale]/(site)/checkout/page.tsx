// The shared checkout (Taher, C2: PAY-01, PAY-02, PAY-04). The flight and hotel pages link
// here with ?type=FLIGHT|HOTEL&bookingId=<id>. The work is in src/features/checkout.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/common/state-panels";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckoutFlow } from "@/features/checkout/components/checkout-flow";
import { readCheckoutQuery, type RawSearchParams } from "@/features/checkout/lib/routes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Checkout");
  return { title: t("title") };
}

export default async function CheckoutPage({ searchParams }: PageProps<"/[locale]/checkout">) {
  const t = await getTranslations("Checkout");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <FlowLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The booking comes from the URL (read per request); everything else loads in the browser, with
// the traveller's cookie.
async function FlowLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = readCheckoutQuery(await searchParams);
  if (!query) {
    const t = await getTranslations("Checkout");
    return <ErrorState title={t("invalidTitle")} description={t("invalidDescription")} />;
  }
  return <CheckoutFlow key={`${query.type}:${query.bookingId}`} {...query} />;
}
