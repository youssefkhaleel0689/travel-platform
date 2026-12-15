"use client"

// B2 Hotel moderator dashboard shell: tabbed view over Rooms, Availability, Policies, Reservations
// and Reviews (HTL-26, bonus: reply to the guests' reviews).
// hotelId comes from the URL ([hotelId]) and is passed to every panel, which uses it to build
// its own API client via createHotelApi(hotelId). No mock mode, no hard-coded hotel id.

import { useState } from "react"
import {
  BedDouble,
  CalendarIcon,
  ClockIcon,
  MessageSquareIcon,
  PencilIcon,
  ShieldIcon,
} from "lucide-react"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { RoomsPanel } from "./rooms-panel"
import { AvailabilityPanel } from "./availability-panel"
import { PoliciesPanel } from "./policies-panel"
import { ReservationsPanel } from "./reservations-panel"
import { ReviewsPanel } from "./reviews-panel"
import { hotelProfileRoutes } from "@/features/hotels/profile/lib/routes"

type Tab = "rooms" | "availability" | "policies" | "reservations" | "reviews"

type TabLabelKey = "tabs.rooms" | "tabs.availability" | "tabs.policies" | "tabs.reservations" | "tabs.reviews"

const TABS: { id: Tab; labelKey: TabLabelKey; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: "rooms", labelKey: "tabs.rooms", icon: BedDouble },
  { id: "availability", labelKey: "tabs.availability", icon: CalendarIcon },
  { id: "policies", labelKey: "tabs.policies", icon: ShieldIcon },
  { id: "reservations", labelKey: "tabs.reservations", icon: ClockIcon },
  { id: "reviews", labelKey: "tabs.reviews", icon: MessageSquareIcon },
]

export function HotelModeratorDashboard({ hotelId }: { hotelId: string }) {
  const t = useTranslations("HotelModerator")
  const [activeTab, setActiveTab] = useState<Tab>("rooms")

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {TABS.map((tab) => (
                  <Button
                    key={tab.id}
                    variant={activeTab === tab.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveTab(tab.id)}
                    className="flex items-center gap-2"
                  >
                    <tab.icon size={14} className={`shrink-0 ${activeTab === tab.id ? "text-primary-foreground" : "text-muted-foreground"}`} />
                    {t(tab.labelKey)}
                  </Button>
                ))}
              </div>
              {/* HTL-01: the profile editor lives on its own route, so the dashboard has to
                  link to it. Without this button the page was reachable only by typing the URL. */}
              <Button asChild variant="outline" size="sm">
                <Link href={hotelProfileRoutes.edit(hotelId)} className="flex items-center gap-2">
                  <PencilIcon size={14} className="shrink-0 text-muted-foreground" />
                  {t("editProfile")}
                </Link>
              </Button>
            </div>
            <div className="mt-4">
              {/* Each panel is rendered as its own component, so its hooks belong to it.
                  Calling it as a function ran the panel's hooks inside the dashboard, and
                  switching tabs changed the dashboard's hook order (a React error). */}
              {activeTab === "rooms" && <RoomsPanel hotelId={hotelId} />}
              {activeTab === "availability" && <AvailabilityPanel hotelId={hotelId} />}
              {activeTab === "policies" && <PoliciesPanel hotelId={hotelId} />}
              {activeTab === "reservations" && <ReservationsPanel hotelId={hotelId} />}
              {activeTab === "reviews" && <ReviewsPanel hotelId={hotelId} />}
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t">
          <p className="text-xs text-muted-foreground">
            {t("footer.hint")}
          </p>
        </CardFooter>
      </Card>
    </section>
  )
}
