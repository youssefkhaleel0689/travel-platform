// Hotel moderator: edit the hotel profile and photos (Ahmed, B1: HTL-01, GEN-08, GEN-12).
// Sits next to Ziad's moderator dashboard (/hotels/manage/[hotelId], B2). The work is in
// src/features/hotels/profile; this file only places it in the shell.

import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { HotelProfileEditor } from "@/features/hotels/profile/components/hotel-profile-editor";
import { PageContainer, PageHeader } from "@/components/common/page-shell";

export default async function HotelProfilePage({
  params,
}: PageProps<"/[locale]/hotels/manage/[hotelId]/profile">) {
  const t = await getTranslations("HotelProfile.edit");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <HotelLoader params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function HotelLoader({ params }: { params: Promise<{ hotelId: string }> }) {
  const { hotelId } = await params;
  // Hotel ids are MongoDB ObjectIds; anything else cannot be a hotel.
  if (!/^[0-9a-f]{24}$/i.test(hotelId)) notFound();
  return <HotelProfileEditor hotelId={hotelId} />;
}
