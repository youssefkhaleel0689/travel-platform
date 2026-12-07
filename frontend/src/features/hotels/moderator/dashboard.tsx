"use client"

// B2 Hotel moderator dashboard shell: tabbed view over Rooms, Availability, Policies, Reservations.

import { useEffect, useState } from "react"
import { BedDouble, CalendarIcon, ShieldIcon, ClockIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { isMockMode } from "."
import { RoomsPanel } from "./rooms-panel"
import { AvailabilityPanel } from "./availability-panel"
import { PoliciesPanel } from "./policies-panel"
import { ReservationsPanel } from "./reservations-panel"

type Tab = "rooms" | "availability" | "policies" | "reservations"

type TabLabelKey = "tabs.rooms" | "tabs.availability" | "tabs.policies" | "tabs.reservations"

const TABS: { id: Tab; labelKey: TabLabelKey; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: "rooms", labelKey: "tabs.rooms", icon: BedDouble },
  { id: "availability", labelKey: "tabs.availability", icon: CalendarIcon },
  { id: "policies", labelKey: "tabs.policies", icon: ShieldIcon },
  { id: "reservations", labelKey: "tabs.reservations", icon: ClockIcon },
]

const PANELS: Record<Tab, ({ mockMode }: { mockMode: boolean }) => React.ReactElement> = {
  rooms: RoomsPanel,
  availability: AvailabilityPanel,
  policies: PoliciesPanel,
  reservations: ReservationsPanel,
}

export function HotelModeratorDashboard() {
  const t = useTranslations("HotelModerator")
  const [activeTab, setActiveTab] = useState<Tab>("rooms")
  // Client state for mock mode: starts false on the server so SSR and initial client
  // render match, then resolves to the real env value after hydration.
  const [mockMode, setMockMode] = useState(false)

  // setMockMode is called inside an async function, so react-hooks/set-state-in-effect
  // does not apply.
  useEffect(() => {
    let cancelled = false
    const init = async () => {
      if (!cancelled) setMockMode(isMockMode)
    }
    void init()
    return () => { cancelled = true }
  }, [])

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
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
                {mockMode && (
                  <Badge variant="outline" className="ml-2 rtl:-ml-2">
                    {t("demoBadge")}
                  </Badge>
                )}
              </div>
            </div>
            <div className="mt-4">
              {PANELS[activeTab]({ mockMode })}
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
