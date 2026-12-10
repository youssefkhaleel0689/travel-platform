// B2 Hotel moderator management route: /[locale]/hotels/manage/[hotelId]
// Thin route that reads hotelId from the URL and passes it to the dashboard, inside
// <Suspense> so the shell prerenders (no `instant = false`, see frontend/CLAUDE.md).

import { Suspense } from "react"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { PageContainer } from "@/components/common/page-shell"
import { Skeleton } from "@/components/ui/skeleton"
import { HotelModeratorDashboard } from "@/features/hotels/moderator/dashboard"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("HotelModerator")
  return { title: t("title") }
}

export default function ManagePage({ params }: PageProps<"/[locale]/hotels/manage/[hotelId]">) {
  return (
    <PageContainer>
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <DashboardLoader params={params} />
      </Suspense>
    </PageContainer>
  )
}

async function DashboardLoader({ params }: { params: Promise<{ hotelId: string }> }) {
  const { hotelId } = await params
  // Hotel ids are MongoDB ObjectIds; anything else cannot be a hotel.
  if (!/^[0-9a-f]{24}$/i.test(hotelId)) notFound()
  return <HotelModeratorDashboard hotelId={hotelId} />
}
