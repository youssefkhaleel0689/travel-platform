"use client"

// HTL-04, HTL-05, HTL-06, HTL-08: Availability ranges + per-room status calendar view.
// hotelId comes from the URL ([hotelId]); the backend asserts the moderator manages it.
// Availability ranges are fetched per room so deletes use real availabilityId values,
// never hard-coded strings.

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { PlusIcon, Trash2Icon, EditIcon, SaveIcon, CalendarIcon } from "lucide-react"
import { useTranslations, useLocale } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { createHotelApi, errorMessage } from "./"
import { addDays, capitalizeFirst, toDateKey } from "./utils"

interface StatusRoom {
  roomId: string
  roomNumber: string
  name: string
  isActive: boolean
  segments: Array<{ status: string; startDate: string; endDate: string; bookingReference?: string | null; bookingStatus?: string }>
}

interface AvailabilityRow {
  _id: string
  startDate: string
  endDate: string
  status: string
}

const STATUS_COLOURS: Record<string, string> = {
  AVAILABLE: "bg-success/10 text-success border-success/20",
  BOOKED: "bg-info/10 text-info border-info/20",
  BLOCKED: "bg-destructive/10 text-destructive border-destructive/20",
}

function isAvailabilityStatus(value: string): value is "AVAILABLE" | "BLOCKED" {
  return value === "AVAILABLE" || value === "BLOCKED"
}

export function AvailabilityPanel({ hotelId }: { hotelId: string }) {
  // One client per hotel: a new object on every render would re-run the loading effects
  // after every render (an endless request loop).
  const api = useMemo(() => createHotelApi(hotelId), [hotelId])
  const t = useTranslations("HotelModerator")
  const locale = useLocale()
  const [rooms, setRooms] = useState<StatusRoom[]>([])
  const [viewRange, setViewRange] = useState<{ startDate: string; endDate: string }>({
    startDate: toDateKey(addDays(new Date(), 1)),
    endDate: toDateKey(addDays(new Date(), 30)),
  })
  const [viewLoading, setViewLoading] = useState(false)
  const [openMode, setOpenMode] = useState<"create" | "edit" | null>(null)
  const [form, setForm] = useState<{ roomId: string; startDate: string; endDate: string; status: "AVAILABLE" | "BLOCKED" }>({
    roomId: "", startDate: "", endDate: "", status: "AVAILABLE",
  })
  const [formErrors, setFormErrors] = useState<{ roomId?: string; startDate?: string; endDate?: string; status?: string }>({})
  const [editingAvailabilityId, setEditingAvailabilityId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ roomId: string; availabilityId: string; startDate: string; endDate: string } | null>(null)
  const [availabilityRows, setAvailabilityRows] = useState<AvailabilityRow[]>([])
  // Bumped after a change, so the status view and the room's ranges load again.
  const [reloadKey, setReloadKey] = useState(0)

  // Data is loaded in an effect; setState is called inside an async function, so
  // react-hooks/set-state-in-effect does not apply.
  useEffect(() => {
    let cancelled = false
    if (!viewRange.startDate || !viewRange.endDate) return
    // The backend answers 400 unless the end is after the start: wait for a valid range.
    if (viewRange.endDate <= viewRange.startDate) return
    const load = async () => {
      setViewLoading(true)
      try {
        const data = await api.statusView(viewRange.startDate, viewRange.endDate)
        if (!cancelled) setRooms(data.rooms)
      } catch (error) {
        toast.error(errorMessage(t as (key: string, opts?: Record<string, string | number>) => string, error))
      } finally {
        if (!cancelled) setViewLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [viewRange, reloadKey, api, t])

  // Load availability ranges for the selected room so deletes use real availabilityId.
  useEffect(() => {
    let cancelled = false
    if (!form.roomId) return
    const load = async () => {
      try {
        const rows = await api.listAvailability(form.roomId)
        if (!cancelled) setAvailabilityRows(rows)
      } catch (error) {
        toast.error(errorMessage(t as (key: string, opts?: Record<string, string | number>) => string, error))
      }
    }
    void load()
    return () => { cancelled = true }
  }, [form.roomId, reloadKey, api, t])

  const validateForm = (): boolean => {
    const errors: { roomId?: string; startDate?: string; endDate?: string; status?: string } = {}
    if (!form.roomId) errors.roomId = t("validation.required", { field: t("availability.fields.room") })
    if (!form.startDate) errors.startDate = t("validation.required", { field: t("availability.fields.startDate") })
    if (!form.endDate) errors.endDate = t("validation.required", { field: t("availability.fields.endDate") })
    if (form.startDate && form.endDate && form.endDate <= form.startDate) {
      errors.endDate = t("validation.endAfterStart")
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const availabilityStatusLabel = (status: string) => {
    switch (status) {
      case "AVAILABLE": return t("availability.status.available")
      case "BLOCKED": return t("availability.status.blocked")
      default: return status
    }
  }

  const openCreate = (roomId?: string) => {
    setForm({ roomId: roomId ?? "", startDate: "", endDate: "", status: "AVAILABLE" })
    setFormErrors({})
    setEditingAvailabilityId(null)
    setOpenMode("create")
  }

  const openEdit = (range: { _id: string; roomId: string; startDate: string; endDate: string; status: string }) => {
    if (!isAvailabilityStatus(range.status)) return
    // The API returns full ISO timestamps; a date input needs YYYY-MM-DD.
    setForm({ roomId: range.roomId, startDate: toDateKey(range.startDate), endDate: toDateKey(range.endDate), status: range.status })
    setFormErrors({})
    setEditingAvailabilityId(range._id)
    setOpenMode("edit")
  }

  const handleSave = async () => {
    if (!validateForm()) return
    setSubmitting(true)
    try {
      if (openMode === "create") {
        await api.createAvailability(form.roomId, {
          roomId: form.roomId,
          startDate: form.startDate,
          endDate: form.endDate,
          status: form.status,
        })
        toast.success(t("toast.created", { what: capitalizeFirst(t("availability.label")) }))
      } else if (openMode === "edit" && editingAvailabilityId) {
        await api.updateAvailability(form.roomId, {
          availabilityId: editingAvailabilityId,
          startDate: form.startDate,
          endDate: form.endDate,
          status: form.status,
        })
        toast.success(t("toast.updated", { what: capitalizeFirst(t("availability.label")) }))
      }
      setOpenMode(null)
      setEditingAvailabilityId(null)
      setReloadKey((key) => key + 1)
    } catch (error) {
      toast.error(errorMessage(t as (key: string, opts?: Record<string, string | number>) => string, error))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteRange = (availabilityId: string, startDate: string, endDate: string) => {
    setDeleteTarget({ roomId: form.roomId || "", availabilityId, startDate, endDate })
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.deleteAvailability(deleteTarget.roomId, deleteTarget.availabilityId)
      toast.success(t("toast.deleted", { what: capitalizeFirst(t("availability.label")) }))
      setDeleteTarget(null)
      setReloadKey((key) => key + 1)
    } catch (error) {
      toast.error(errorMessage(t as (key: string, opts?: Record<string, string | number>) => string, error))
    }
  }

  const rangeLabel = (s: string, e: string) => `${formatDateLocale(s, locale)} \u2013 ${formatDateLocale(e, locale)}`

  const roomGroups = rooms.map((room) => ({
    room,
    available: room.segments.filter((seg) => seg.status === "AVAILABLE"),
    blocked: room.segments.filter((seg) => seg.status === "BLOCKED"),
    booked: room.segments.filter((seg) => seg.status === "BOOKED"),
  }))

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <CardHeader className="grid items-center gap-2 md:grid-cols-3 md:items-center">
          <div>
            <CardTitle>{t("availability.heading")}</CardTitle>
            <CardDescription>{t("availability.description")}</CardDescription>
          </div>
          <div className="flex justify-start md:justify-end gap-2">
            <Button onClick={() => openCreate()} disabled={viewLoading}>
              <CalendarIcon data-icon="inline-start" />
              {t("availability.add")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-3 md:grid-cols-4 items-end">
            <Field>
              <FieldLabel>{t("availability.fields.startDate")}</FieldLabel>
              <Input type="date" value={viewRange.startDate} onChange={(e) => setViewRange({ ...viewRange, startDate: e.target.value })} />
            </Field>
            <Field>
              <FieldLabel>{t("availability.fields.endDate")}</FieldLabel>
              <Input type="date" value={viewRange.endDate} onChange={(e) => setViewRange({ ...viewRange, endDate: e.target.value })} />
            </Field>
          </FieldGroup>

          {viewLoading && (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              {t("common.loading")}
            </div>
          )}

          {!viewLoading && rooms.length === 0 && !viewRange.startDate && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{t("availability.empty.title")}</EmptyTitle>
                <EmptyDescription>{t("availability.empty.description")}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}

          {!viewLoading && rooms.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-muted-foreground border-b">
                    <tr>
                      <th className="p-3 text-start font-medium">{t("availability.columns.room")}</th>
                      <th className="p-3 text-center font-medium">{t("availability.columns.status")}</th>
                      <th className="p-3 text-end font-medium">{t("availability.columns.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roomGroups.map(({ room, available, blocked, booked }) => (
                      <tr key={room.roomId} className="border-b">
                        <td className="p-3">
                          <div className="font-medium">{room.roomNumber} – {room.name}</div>
                          <div className="text-xs text-muted-foreground">{room.isActive ? t("rooms.status.active") : t("rooms.status.inactive")}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {available.map((seg, i) => (
                              <span key={`a-${i}`} className={`inline-block px-2 py-0.5 rounded text-xs border ${STATUS_COLOURS.AVAILABLE}`} title={rangeLabel(seg.startDate, seg.endDate)}>
                                {t("availability.status.available")}
                              </span>
                            ))}
                            {blocked.map((seg, i) => (
                              <span key={`b-${i}`} className={`inline-block px-2 py-0.5 rounded text-xs border ${STATUS_COLOURS.BLOCKED}`} title={rangeLabel(seg.startDate, seg.endDate)}>
                                {t("availability.status.blocked")}
                              </span>
                            ))}
                            {booked.map((seg, i) => (
                              <span key={`k-${i}`} className={`inline-block px-2 py-0.5 rounded text-xs border ${STATUS_COLOURS.BOOKED}`} title={`${t("availability.status.booked")} ${seg.bookingReference ?? ""}`}>
                                {t("availability.status.booked")}
                                {seg.bookingReference ? (
                                  <bdi dir="ltr" className="ms-1 font-mono">
                                    {seg.bookingReference}
                                  </bdi>
                                ) : null}
                              </span>
                            ))}
                            {room.segments.length === 0 && (
                              <span className="text-xs text-muted-foreground">{t("availability.noRanges")}</span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 text-end flex items-center gap-1">
                          <Button size="sm" variant="outline" onClick={() => openCreate(room.roomId)} disabled={submitting || !room.isActive}>
                            <PlusIcon />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Availability ranges per room - CRUD with real availabilityId */}
              <div className="mt-6">
                <h3 className="text-sm font-medium text-muted-foreground mb-2">{t("availability.fields.ranges")}</h3>
                <table className="w-full text-sm border">
                  <thead className="text-muted-foreground border-b">
                    <tr>
                      <th className="p-3 text-start font-medium">{t("availability.fields.room")}</th>
                      <th className="p-3 text-start font-medium">{t("availability.fields.startDate")}</th>
                      <th className="p-3 text-start font-medium">{t("availability.fields.endDate")}</th>
                      <th className="p-3 text-start font-medium">{t("availability.fields.status")}</th>
                      <th className="p-3 text-end font-medium">{t("availability.columns.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {availabilityRows.map((row) => (
                      <tr key={row._id} className="border-b">
                        <td className="p-3">{rooms.find((room) => room.roomId === form.roomId)?.roomNumber ?? form.roomId}</td>
                        <td className="p-3">{formatDateLocale(row.startDate, locale)}</td>
                        <td className="p-3">{formatDateLocale(row.endDate, locale)}</td>
                        <td className="p-3">
                          <Badge variant="outline" className="w-fit">{availabilityStatusLabel(row.status)}</Badge>
                        </td>
                        <td className="p-3 text-end">
                          <Button size="sm" variant="outline" onClick={() => openEdit({ _id: row._id, roomId: form.roomId || "", startDate: row.startDate, endDate: row.endDate, status: row.status })}>
                            <EditIcon />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteRange(row._id, row.startDate, row.endDate)}>
                            <Trash2Icon />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {t("availability.dateRange", { start: formatDateLocale(viewRange.startDate || "", locale), end: formatDateLocale(viewRange.endDate || "", locale) })}
          </span>
        </CardFooter>
      </Card>

      {/* Add / Edit availability dialog */}
      <Dialog open={openMode !== null} onOpenChange={(open) => { if (!open) setOpenMode(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openMode === "create" ? t("availability.dialog.createTitle") : t("availability.dialog.editTitle")}</DialogTitle>
            <DialogDescription>{t("availability.dialog.description")}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="grid gap-4 md:grid-cols-2">
            <Field>
              <FieldLabel>{t("availability.fields.room")}</FieldLabel>
              <Select value={form.roomId} onValueChange={(v) => setForm({ ...form, roomId: v })} disabled={openMode === "edit"}>
                <SelectTrigger>
                  <SelectValue placeholder={t("availability.fields.chooseRoom")} />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.roomId} value={r.roomId}>
                      {r.roomNumber} – {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formErrors.roomId && <FieldError>{formErrors.roomId}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("availability.fields.startDate")}</FieldLabel>
              <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} data-invalid={!!formErrors.startDate} />
              {formErrors.startDate && <FieldError>{formErrors.startDate}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("availability.fields.endDate")}</FieldLabel>
              <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} data-invalid={!!formErrors.endDate} />
              {formErrors.endDate && <FieldError>{formErrors.endDate}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("availability.fields.status")}</FieldLabel>
              <Select value={form.status} onValueChange={(v) => { if (isAvailabilityStatus(v)) setForm({ ...form, status: v }) }}>
                <SelectTrigger>
                  <SelectValue placeholder={t("availability.fields.chooseStatus")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AVAILABLE">{t("availability.status.available")}</SelectItem>
                  <SelectItem value="BLOCKED">{t("availability.status.blocked")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenMode(null)} disabled={submitting}>
              {t("buttons.cancel")}
            </Button>
            <Button onClick={handleSave} disabled={submitting}>
              <SaveIcon data-icon="inline-start" />
              {openMode === "create" ? t("availability.dialog.create") : t("availability.dialog.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t("availability.confirm.deleteTitle")}
        description={t("availability.confirm.deleteDescription", { start: formatDateLocale(deleteTarget?.startDate || "", locale), end: formatDateLocale(deleteTarget?.endDate || "", locale) })}
        confirmLabel={t("buttons.delete")}
        cancelLabel={t("buttons.cancel")}
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </section>
  )
}

function formatDateLocale(dateStr: string, locale: string): string {
  return new Date(dateStr).toLocaleDateString(locale, { month: "short", day: "numeric" })
}
