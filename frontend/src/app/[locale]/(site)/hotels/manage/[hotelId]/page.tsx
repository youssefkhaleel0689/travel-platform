// B2 Hotel moderator management route: /[locale]/hotels/manage/[hotelId]
// Thin route that reads hotelId from the URL and passes it to the dashboard.
// Real authenticated mode is wired via createHotelApi(hotelId) with credentials: "include".

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { HotelModeratorDashboard } from "@/features/hotels/moderator/dashboard"

// This page renders per request (moderator-specific data, the signed-in user's hotel), so it has
// no useful static shell. The app shell reads usePathname() outside <Suspense>, which blocks
// prerendering a route with a dynamic [id]; `instant = false` lets this route block instead.
export const instant = false

export async function generateMetadata({ params }: { params: Promise<{ hotelId: string }> }): Promise<Metadata> {
  const { hotelId } = await params
  const t = await getTranslations("HotelModerator")
  return {
    title: `${t("title")} - ${hotelId}`,
  }
}

export default async function ManagePage({ params }: { params: Promise<{ hotelId: string }> }) {
  const { hotelId } = await params

  // Validate the hotelId is a MongoDB ObjectId; otherwise 404.
  if (!/^[0-9a-fA-F]{24}$/.test(hotelId)) {
    notFound()
  }

  return (
    <div className="flex flex-1 flex-col">
      <HotelModeratorDashboard hotelId={hotelId} />
    </div>
  )
}
