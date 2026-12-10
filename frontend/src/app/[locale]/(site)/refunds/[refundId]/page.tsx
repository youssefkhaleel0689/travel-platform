// A refund of a cancelled booking (Taher, C2: PAY-03). The work is in src/features/checkout.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/common/state-panels";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { RefundView } from "@/features/checkout/components/refund-view";
import { readRefundId } from "@/features/checkout/lib/routes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Refund");
  return { title: t("title") };
}

export default async function RefundPage({ params }: PageProps<"/[locale]/refunds/[refundId]">) {
  const t = await getTranslations("Refund");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-80 max-w-2xl rounded-xl" />}>
        <RefundLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function RefundLoader({ params }: { params: Promise<{ refundId: string }> }) {
  const refundId = readRefundId((await params).refundId);
  if (!refundId) {
    const t = await getTranslations("Refund");
    return <ErrorState title={t("errorTitle")} description={t("notFound")} />;
  }
  return <RefundView refundId={refundId} />;
}
