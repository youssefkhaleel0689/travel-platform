// Admin: create a hotel profile (Ahmed, B1: HTL-01, GEN-12). Taher (C2) links it from the
// admin navigation. The work is in src/features/hotels/profile.

import { getTranslations } from "next-intl/server";
import { AdminNewHotel } from "@/features/hotels/profile/components/admin-new-hotel";
import { PageContainer, PageHeader } from "@/features/hotels/profile/components/page-shell";

export default async function AdminNewHotelPage() {
  const t = await getTranslations("HotelProfile.adminNew");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <AdminNewHotel />
    </PageContainer>
  );
}
