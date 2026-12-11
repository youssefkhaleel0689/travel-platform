"use client"

// HTL-22: Moderator reservations list with pagination and status filter.
// hotelId comes from the URL ([hotelId]); the backend asserts the moderator manages it.

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { ClockIcon } from "lucide-react"
import { useTranslations, useLocale } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { BookingStatusBadge } from "@/components/common/booking-status-badge"
import { BOOKING_STATUSES, isBookingStatus } from "@/lib/booking-status"
import { createHotelApi, errorMessage } from "./"

interface ReservationItem {
  id: string
  bookingReference: string | null
  guest: { id: string; name: string; email?: string | null }
  checkInDate: string
  checkOutDate: string
  status: string
  rooms: { roomId: string; roomNumber: string; name: string }[]
  adultCount: number
  childCount: number
  totalPrice: string
  currency: string
}

export function ReservationsPanel({ hotelId }: { hotelId: string }) {
  // One client per hotel: a new object on every render would re-run the loading effects
  // after every render (an endless request loop).
  const api = useMemo(() => createHotelApi(hotelId), [hotelId])
  const t = useTranslations("HotelModerator")
  const statusT = useTranslations("BookingStatus")
  const locale = useLocale()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>("")
  const [reservations, setReservations] = useState<ReservationItem[]>([])
  const [meta, setMeta] = useState<{ page: number; pageSize: number; totalItems: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean }>({
    page: 1, pageSize: 10, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false,
  })
  const [loading, setLoading] = useState(false)

  // Data is loaded in an effect. setState is called inside an async function, so
  // react-hooks/set-state-in-effect does not apply.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const data = await api.listReservations(page, statusFilter || undefined)
        if (!cancelled) {
          setReservations(data.items)
          setMeta(data.meta)
        }
      } catch (error) {
        toast.error(errorMessage(t as (key: string, opts?: Record<string, string | number>) => string, error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [page, statusFilter, api, t])

  const statusOptions = [
    { value: "", label: t("reservations.filter.all") },
    ...BOOKING_STATUSES.map((s) => ({ value: s, label: statusT(s) })),
  ]

  const statusBadge = (status: string) => {
    const valid = isBookingStatus(status)
    return valid ? (
      <BookingStatusBadge status={status} className="w-fit" />
    ) : (
      <Badge variant="outline" className="w-fit">{status}</Badge>
    )
  }

  const formatDate = (dateStr: string): string => {
    return new Date(dateStr).toLocaleDateString(locale, { month: "short", day: "numeric" })
  }

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <CardHeader className="grid items-center gap-2 md:grid-cols-3 md:items-center">
          <div>
            <CardTitle>{t("reservations.heading")}</CardTitle>
            <CardDescription>{t("reservations.description")}</CardDescription>
          </div>
          <div className="flex justify-start md:justify-end gap-2">
            <FieldGroup className="flex items-end gap-2">
              <Field>
                <FieldLabel className="sr-only">{t("reservations.filter.status")}</FieldLabel>
                <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("reservations.filter.all")} />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </div>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              {t("common.loading")}
            </div>
          )}
          {!loading && reservations.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{t("reservations.empty.title")}</EmptyTitle>
                <EmptyDescription>{t("reservations.empty.description")}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={() => { setStatusFilter(""); setPage(1) }}>
                  <ClockIcon />
                  {t("reservations.clearFilter")}
                </Button>
              </EmptyContent>
            </Empty>
          )}
          {!loading && reservations.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground border-b">
                  <tr>
                    <th className="p-3 text-start font-medium">{t("reservations.columns.reference")}</th>
                    <th className="p-3 text-start font-medium">{t("reservations.columns.guest")}</th>
                    <th className="p-3 text-start font-medium">{t("reservations.columns.dates")}</th>
                    <th className="p-3 text-start font-medium">{t("reservations.columns.status")}</th>
                    <th className="p-3 text-start font-medium">{t("reservations.columns.rooms")}</th>
                    <th className="p-3 text-start font-medium">{t("reservations.columns.guests")}</th>
                    <th className="p-3 text-end font-medium">{t("reservations.columns.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((res) => (
                    <tr key={res.id} className="border-b">
                      <td className="p-3 font-medium"><bdi dir="ltr" className="font-mono">{res.bookingReference ?? t("reservations.noReference")}</bdi></td>
                      <td className="p-3">
                        <div className="font-medium">{res.guest.name}</div>
                        {res.guest.email && <div className="text-xs text-muted-foreground">{res.guest.email}</div>}
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{formatDate(res.checkInDate)}</div>
                        <div className="text-xs text-muted-foreground">{t("reservations.columns.to")} {formatDate(res.checkOutDate)}</div>
                      </td>
                      <td className="p-3">{statusBadge(res.status)}</td>
                      <td className="p-3">
                        {res.rooms.map((r) => r.roomNumber).join(", ")}
                      </td>
                      <td className="p-3 text-center">
                        {res.adultCount} {t("reservations.adults")}{res.childCount > 0 ? ` \u00b7 ${res.childCount} ${t("reservations.children")}` : ""}
                      </td>
                      <td className="p-3 text-end font-medium">{res.currency} {res.totalPrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {t("reservations.showing", { from: (meta.page - 1) * meta.pageSize + 1, to: Math.min(meta.page * meta.pageSize, meta.totalItems), total: meta.totalItems })}
          </span>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious text={t("pagination.previous")} aria-label={t("pagination.previousAria")} onClick={() => { if (meta.hasPreviousPage) setPage((p) => p - 1) }} />
              </PaginationItem>
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map((p) => (
                <PaginationItem key={p}>
                  <PaginationLink onClick={(e) => { e.preventDefault(); setPage(p) }}>{p}</PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext text={t("pagination.next")} aria-label={t("pagination.nextAria")} onClick={() => { if (meta.hasNextPage) setPage((p) => p + 1) }} />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </CardFooter>
      </Card>
    </section>
  )
}
