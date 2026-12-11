// Hotel moderator menu entry (Ahmed, B1: HTL-01, ACC-11): /hotels/manage, without a hotel
// id. Asks GET /api/my-hotel for the moderator's own hotel and opens its dashboard at
// /hotels/manage/[hotelId] (Ziad, B2). Static: the lookup runs in the browser, with the
// signed-in user's cookie. The work is in src/features/hotels/profile.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { MyHotelRedirect } from "@/features/hotels/profile/components/my-hotel-redirect";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("HotelProfile.myHotel");
  return { title: t("title") };
}

export default async function MyHotelPage() {
  const t = await getTranslations("HotelProfile.myHotel");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <MyHotelRedirect />
    </PageContainer>
  );
}
