"use client"

// HTL-04, HTL-05, HTL-06, HTL-08: Availability ranges + per-room status calendar view.

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { PlusIcon, Trash2Icon, EditIcon, SaveIcon, CalendarIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { hotelApi } from "."
import { addDays, formatDateDisplay, toDateKey } from "./utils"

interface StatusRoom {
  roomId: string
  roomNumber: string
  name: string
  isActive: boolean
  segments: Array<{ status: string; startDate: string; endDate: string; bookingReference?: string | null; bookingStatus?: string }>
}

const STATUS_COLOURS: Record<string, string> = {
  AVAILABLE: "bg-success/10 text-success border-success/20",
  BOOKED: "bg-info/10 text-info border-info/20",
  BLOCKED: "bg-destructive/10 text-destructive border-destructive/20",
}

export function AvailabilityPanel({ mockMode }: { mockMode: boolean }) {
  const t = useTranslations("HotelModerator")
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

  // Data is loaded in an effect; the set-state-in-effect rule does not apply because
  // setState is called inside an async function, not synchronously in the effect body.
  useEffect(() => {
    let cancelled = false
    if (!viewRange.startDate || !viewRange.endDate) return
    const load = async () => {
      setViewLoading(true)
      try {
        const data = await hotelApi.statusView(viewRange.startDate, viewRange.endDate)
        if (!cancelled) setRooms(data.rooms)
      } catch (error) {
        const err = error as { status?: number; message?: string }
        if (err.status === 401) {
          toast.error(t("errors.unauthenticated"))
        } else if (err.status === 403) {
          toast.error(t("errors.forbidden"))
        } else {
          toast.error(t("errors.fetchFailed", { what: t("availability.label") }))
        }
      } finally {
        if (!cancelled) setViewLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [viewRange, t])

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

  const openCreate = (roomId?: string) => {
    setForm({ roomId: roomId ?? "", startDate: "", endDate: "", status: "AVAILABLE" })
    setFormErrors({})
    setEditingAvailabilityId(null)
    setOpenMode("create")
  }

  const openEdit = (range: { roomId: string; startDate: string; endDate: string; status: string }) => {
    setForm({ roomId: range.roomId, startDate: range.startDate, endDate: range.endDate, status: range.status as unknown as "AVAILABLE" | "BLOCKED" })
    setFormErrors({})
    setEditingAvailabilityId(null)
    setOpenMode("edit")
  }

  const handleSave = async () => {
    if (!validateForm()) return
    setSubmitting(true)
    try {
      if (openMode === "create") {
        await hotelApi.createAvailability(form.roomId, {
          roomId: form.roomId,
          startDate: form.startDate,
          endDate: form.endDate,
          status: form.status,
        })
        toast.success(t("toast.created", { what: t("availability.label") }))
      } else if (openMode === "edit" && editingAvailabilityId) {
        await hotelApi.updateAvailability(form.roomId, {
          availabilityId: editingAvailabilityId,
          startDate: form.startDate,
          endDate: form.endDate,
          status: form.status,
        })
        toast.success(t("toast.updated", { what: t("availability.label") }))
      }
      setOpenMode(null)
      setEditingAvailabilityId(null)
    } catch (error) {
      const err = error as { status?: number; code?: string; message?: string }
      if (err.status === 400 || err.code === "BAD_REQUEST") {
        toast.error(err.message || t("validation.invalidRange"))
      } else {
        toast.error(t("errors.saveFailed", { what: t("availability.label") }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (roomId: string, availabilityId: string, startDate: string, endDate: string) => {
    setDeleteTarget({ roomId, availabilityId, startDate, endDate })
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await hotelApi.deleteAvailability(deleteTarget.roomId, deleteTarget.availabilityId)
      toast.success(t("toast.deleted", { what: t("availability.label") }))
      setDeleteTarget(null)
    } catch (error) {
      const err = error as { status?: number; message?: string }
      toast.error(err.message || t("errors.deleteFailed", { what: t("availability.label") }))
    }
  }

  const rangeLabel = (s: string, e: string) => `${formatDateDisplay(s)} \u2013 ${formatDateDisplay(e)}`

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
          <div className="flex justify-end">
            <Badge variant="outline" className="ml-2 rtl:-ml-2">
              {mockMode ? t("demoBadge") : ""}
            </Badge>
          </div>
          <div className="flex justify-start md:justify-end gap-2">
            <Button variant="brand" onClick={() => openCreate()} disabled={viewLoading}>
              <CalendarIcon className="mr-2 rtl:mr-0 rtl:ml-2" size="sm" />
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
            <Field>
              <Button variant="outline" onClick={() => {
                // Trigger reload by not changing anything - the effect depends on viewRange
              }} disabled={viewLoading}>
                {t("buttons.load")}
              </Button>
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
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground border-b">
                  <tr>
                    <th className="p-3 text-left font-medium">{t("availability.columns.room")}</th>
                    <th className="p-3 text-center font-medium">{t("availability.columns.status")}</th>
                    <th className="p-3 text-right font-medium">{t("availability.columns.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {roomGroups.map(({ room, available, blocked, booked }) => (
                    <tr key={room.roomId} className="border-b">
                      <td className="p-3">
                        <div className="font-medium">{room.roomNumber} \u2013 {room.name}</div>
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
                            </span>
                          ))}
                          {room.segments.length === 0 && (
                            <span className="text-xs text-muted-foreground">{t("availability.noRanges")}</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right flex items-center gap-1">
                        <Button size="sm" variant="outline" onClick={() => openCreate(room.roomId)} disabled={submitting || !room.isActive}>
                          <PlusIcon size="sm" />
                        </Button>
                        {room.segments.length > 0 && (
                          <Button size="sm" variant="outline" onClick={() => {
                            const first = room.segments[0]
                            openEdit({ roomId: room.roomId, startDate: first.startDate, endDate: first.endDate, status: first.status as unknown as "AVAILABLE" | "BLOCKED" })
                          }} disabled={submitting}>
                            <EditIcon size="sm" />
                          </Button>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => handleDelete(room.roomId, "mock", room.segments[0]?.startDate ?? "", room.segments[0]?.endDate ?? "")} disabled={submitting || room.segments.length === 0}>
                          <Trash2Icon size="sm" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {t("availability.dateRange", { start: formatDateDisplay(viewRange.startDate || ""), end: formatDateDisplay(viewRange.endDate || "") })}
          </span>
        </CardFooter>
      </Card>

      {/* Add / Edit availability dialog */}
      <Dialog open={openMode !== null} onOpenChange={(open) => { if (!open) setOpenMode(null) }}>
        <DialogTrigger asChild>
          <Button variant="ghost">Open</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openMode === "create" ? t("availability.dialog.createTitle") : t("availability.dialog.editTitle")}</DialogTitle>
            <DialogDescription>{t("availability.dialog.description")}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="grid gap-4 md:grid-cols-2">
            <Field>
              <FieldLabel>{t("availability.fields.room")}</FieldLabel>
              <Select value={form.roomId} onValueChange={(v) => setForm({ ...form, roomId: v })}>
                <SelectTrigger>
                  <SelectValue placeholder={t("availability.fields.chooseRoom")} />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.roomId} value={r.roomId}>
                      {r.roomNumber} \u2013 {r.name}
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
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as "AVAILABLE" | "BLOCKED" })} >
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
            <Button variant="brand" onClick={handleSave} disabled={submitting}>
              <SaveIcon className="mr-2 rtl:mr-0 rtl:ml-2" size="sm" />
              {openMode === "create" ? t("availability.dialog.create") : t("availability.dialog.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t("availability.confirm.deleteTitle")}
        description={t("availability.confirm.deleteDescription", { start: formatDateDisplay(deleteTarget?.startDate || ""), end: formatDateDisplay(deleteTarget?.endDate || "") })}
        confirmLabel={t("buttons.delete")}
        cancelLabel={t("buttons.cancel")}
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </section>
  )
}
