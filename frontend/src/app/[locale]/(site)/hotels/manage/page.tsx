// B2 Hotel moderator management route: /[locale]/hotels/manage
// Thin route that renders the HotelModeratorDashboard client component.
// Real authenticated mode is wired via hotelApi (credentials: "include"); mock mode is active
// when NEXT_PUBLIC_HOTEL_MODERATOR_MOCKS=true. Integration with Taher's nav/guards is pending.

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { HotelModeratorDashboard } from "@/features/hotels/moderator/dashboard"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("HotelModerator")
  return {
    title: t("title"),
  }
}

export default async function ManagePage() {
  return (
    <div className="flex flex-1 flex-col">
      <HotelModeratorDashboard />
    </div>
  )
}
