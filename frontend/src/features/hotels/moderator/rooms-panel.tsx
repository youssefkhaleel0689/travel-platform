"use client"

// HTL-03, HTL-05, HTL-06: Rooms CRUD + activate/deactivate for the hotel moderator dashboard.

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { PlusIcon, Trash2Icon, EditIcon, SaveIcon, PowerIcon, PlayIcon } from "lucide-react"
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
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
import type { Room } from "./types"
import { hotelApi } from "."

type RoomFormMode = "create" | "edit"

export function RoomsPanel({ mockMode }: { mockMode: boolean }) {
  const t = useTranslations("HotelModerator")
  const [rooms, setRooms] = useState<Room[]>([])
  const [meta, setMeta] = useState<{ page: number; pageSize: number; totalItems: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean }>({
    page: 1, pageSize: 10, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false,
  })
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [openMode, setOpenMode] = useState<RoomFormMode | null>(null)
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null)
  const [form, setForm] = useState<{ roomNumber: string; name: string; type: string; beds: string; maxOccupancy: string; pricePerNight: string }>({
    roomNumber: "", name: "", type: "DOUBLE", beds: "1", maxOccupancy: "1", pricePerNight: "",
  })
  const [formErrors, setFormErrors] = useState<{ roomNumber?: string; name?: string; type?: string; beds?: string; maxOccupancy?: string; pricePerNight?: string }>({})
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ roomId: string; roomNumber: string } | null>(null)

  // Data is loaded in an effect. setState is called inside an async function, so
  // react-hooks/set-state-in-effect does not apply. Mutations use event handlers.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const data = await hotelApi.listRooms(page)
        if (!cancelled) {
          setRooms(data.items)
          setMeta(data.meta)
        }
      } catch (error) {
        const err = error as { status?: number; code?: string; message?: string }
        if (err.status === 401) {
          toast.error(t("errors.unauthenticated"))
        } else if (err.status === 403) {
          toast.error(t("errors.forbidden"))
        } else {
          toast.error(t("errors.fetchFailed", { what: t("rooms.label") }))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [page, t])

  const validateForm = (): boolean => {
    const errors: { roomNumber?: string; name?: string; type?: string; beds?: string; maxOccupancy?: string; pricePerNight?: string } = {}
    if (!form.roomNumber.trim()) errors.roomNumber = t("validation.required", { field: t("rooms.fields.roomNumber") })
    if (!form.name.trim()) errors.name = t("validation.required", { field: t("rooms.fields.name") })
    if (!form.type.trim()) errors.type = t("validation.required", { field: t("rooms.fields.type") })
    const beds = Number(form.beds)
    if (!Number.isInteger(beds) || beds < 1) errors.beds = t("validation.integerPositive", { field: t("rooms.fields.beds") })
    const occ = Number(form.maxOccupancy)
    if (!Number.isInteger(occ) || occ < 1) errors.maxOccupancy = t("validation.integerPositive", { field: t("rooms.fields.maxOccupancy") })
    const priceRegex = /^(?=.*[1-9])\d{1,10}(?:\.\d{1,2})?$/
    if (!priceRegex.test(form.pricePerNight)) errors.pricePerNight = t("validation.price")
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const openCreate = () => {
    setForm({ roomNumber: "", name: "", type: "DOUBLE", beds: "1", maxOccupancy: "1", pricePerNight: "" })
    setFormErrors({})
    setEditingRoomId(null)
    setOpenMode("create")
  }

  const openEdit = (room: Room) => {
    setForm({
      roomNumber: room.roomNumber,
      name: room.name,
      type: room.type,
      beds: String(room.beds),
      maxOccupancy: String(room.maxOccupancy),
      pricePerNight: room.pricePerNight,
    })
    setFormErrors({})
    setEditingRoomId(room._id)
    setOpenMode("edit")
  }

  const handleSave = async () => {
    if (!validateForm()) return
    setSubmitting(true)
    try {
      if (openMode === "create") {
        await hotelApi.createRoom({
          roomNumber: form.roomNumber.trim(),
          name: form.name.trim(),
          type: form.type.trim(),
          beds: Number(form.beds),
          maxOccupancy: Number(form.maxOccupancy),
          pricePerNight: form.pricePerNight,
        })
        toast.success(t("toast.created", { what: t("rooms.label") }))
      } else if (openMode === "edit" && editingRoomId) {
        await hotelApi.updateRoom(editingRoomId, {
          roomNumber: form.roomNumber.trim(),
          name: form.name.trim(),
          type: form.type.trim(),
          beds: Number(form.beds),
          maxOccupancy: Number(form.maxOccupancy),
          pricePerNight: form.pricePerNight,
        })
        toast.success(t("toast.updated", { what: t("rooms.label") }))
      }
      setOpenMode(null)
      setEditingRoomId(null)
      setPage(1)
      // Reload triggered by page change in the effect
    } catch (error) {
      const err = error as { status?: number; code?: string; message?: string }
      if (err.status === 409 || err.code === "BAD_REQUEST") {
        toast.error(err.message || t("validation.duplicate"))
      } else {
        toast.error(t("errors.saveFailed", { what: t("rooms.label") }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleActivate = async (roomId: string) => {
    try {
      await hotelApi.activateRoom(roomId)
      toast.success(t("toast.activated", { what: t("rooms.label") }))
      setPage(1)
    } catch {
      toast.error(t("errors.actionFailed", { action: t("rooms.status.active") }))
    }
  }

  const handleDeactivate = async (roomId: string) => {
    try {
      await hotelApi.deactivateRoom(roomId)
      toast.success(t("toast.deactivated", { what: t("rooms.label") }))
      setPage(1)
    } catch (error) {
      const err = error as { status?: number; message?: string }
      toast.error(err.message || t("errors.actionFailed", { action: t("rooms.status.inactive") }))
    }
  }

  const handleDelete = (roomId: string, roomNumber: string) => {
    setDeleteTarget({ roomId, roomNumber })
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await hotelApi.deleteRoom(deleteTarget.roomId)
      toast.success(t("toast.deleted", { what: t("rooms.label") }))
      setDeleteTarget(null)
      setPage(1)
    } catch (error) {
      const err = error as { status?: number; message?: string }
      toast.error(err.message || t("errors.deleteFailed", { what: t("rooms.label") }))
    }
  }

  const statusBadge = (isActive: boolean) => (
    <Badge variant={isActive ? "default" : "outline"} className="w-fit">
      {isActive ? t("rooms.status.active") : t("rooms.status.inactive")}
    </Badge>
  )

  const isEmpty = rooms.length === 0

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <CardHeader className="grid items-center gap-2 md:grid-cols-3 md:items-center">
          <div>
            <CardTitle>{t("rooms.heading")}</CardTitle>
            <CardDescription>{t("rooms.description")}</CardDescription>
          </div>
          <div className="flex justify-end">
            <Badge variant="outline" className="ml-2 rtl:-ml-2">
              {mockMode ? t("demoBadge") : ""}
            </Badge>
          </div>
          <div className="flex justify-start md:justify-end">
            <Button variant="brand" onClick={openCreate} disabled={loading}>
              <PlusIcon className="mr-2 rtl:mr-0 rtl:ml-2" size="sm" />
              {t("rooms.add")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isEmpty ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{t("rooms.empty.title")}</EmptyTitle>
                <EmptyDescription>{t("rooms.empty.description")}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={openCreate}>
                  <PlusIcon size="sm" />
                  {t("rooms.add")}
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-muted-foreground border-b">
                    <th className="pb-3 font-medium">{t("rooms.columns.roomNumber")}</th>
                    <th className="pb-3 font-medium">{t("rooms.columns.name")}</th>
                    <th className="pb-3 font-medium">{t("rooms.columns.type")}</th>
                    <th className="pb-3 font-medium">{t("rooms.columns.beds")}</th>
                    <th className="pb-3 font-medium">{t("rooms.columns.occupancy")}</th>
                    <th className="pb-3 font-medium">{t("rooms.columns.price")}</th>
                    <th className="pb-3 font-medium">{t("rooms.columns.status")}</th>
                    <th className="pb-3 font-medium text-right">{t("rooms.columns.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((room) => (
                    <tr key={room._id} className="border-b">
                      <td className="p-3">{room.roomNumber}</td>
                      <td className="p-3 font-medium">{room.name}</td>
                      <td className="p-3">{room.type}</td>
                      <td className="p-3 text-center">{room.beds}</td>
                      <td className="p-3 text-center">{room.maxOccupancy}</td>
                      <td className="p-3">{t("rooms.pricePrefix")} {room.pricePerNight}</td>
                      <td className="p-3">{statusBadge(room.isActive)}</td>
                      <td className="p-3 text-right flex items-center gap-1">
                        <Button size="sm" variant="outline" onClick={() => openEdit(room)} disabled={submitting || loading}>
                          <EditIcon size="sm" />
                        </Button>
                        {room.isActive ? (
                          <Button size="sm" variant="destructive" onClick={() => handleDeactivate(room._id)} disabled={submitting || loading}>
                            <PowerIcon size="sm" />
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => handleActivate(room._id)} disabled={submitting || loading}>
                            <PlayIcon size="sm" />
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => handleDelete(room._id, room.roomNumber)} disabled={submitting || loading}>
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
            {t("rooms.showing", { from: (meta.page - 1) * meta.pageSize + 1, to: Math.min(meta.page * meta.pageSize, meta.totalItems), total: meta.totalItems })}
          </span>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious onClick={() => setPage((p) => Math.max(1, p - 1))} />
              </PaginationItem>
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map((p) => (
                <PaginationItem key={p}>
                  <PaginationLink onClick={(e) => { e.preventDefault(); setPage(p) }}>{p}</PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))} />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </CardFooter>
      </Card>

      {/* Create / Edit dialog */}
      <Dialog open={openMode !== null} onOpenChange={(open) => { if (!open) setOpenMode(null) }}>
        <DialogTrigger asChild>
          <Button variant="ghost">Open</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openMode === "create" ? t("rooms.dialog.createTitle") : t("rooms.dialog.editTitle")}</DialogTitle>
            <DialogDescription>{t("rooms.dialog.description")}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="grid gap-4 md:grid-cols-2">
            <Field>
              <FieldLabel>{t("rooms.fields.roomNumber")}</FieldLabel>
              <Input
                value={form.roomNumber}
                onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                data-invalid={!!formErrors.roomNumber}
                aria-describedby={formErrors.roomNumber ? "room-number-error" : undefined}
              />
              {formErrors.roomNumber && <FieldError id="room-number-error">{formErrors.roomNumber}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("rooms.fields.name")}</FieldLabel>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                data-invalid={!!formErrors.name}
                aria-describedby={formErrors.name ? "room-name-error" : undefined}
              />
              {formErrors.name && <FieldError id="room-name-error">{formErrors.name}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("rooms.fields.type")}</FieldLabel>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger>
                  <SelectValue placeholder={t("rooms.fields.chooseType")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DOUBLE">{t("rooms.types.double")}</SelectItem>
                  <SelectItem value="KING">{t("rooms.types.king")}</SelectItem>
                  <SelectItem value="TWIN">{t("rooms.types.twin")}</SelectItem>
                  <SelectItem value="SUITE">{t("rooms.types.suite")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("rooms.fields.beds")}</FieldLabel>
              <Input type="number" value={form.beds} onChange={(e) => setForm({ ...form, beds: e.target.value })} data-invalid={!!formErrors.beds} />
              {formErrors.beds && <FieldError>{formErrors.beds}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("rooms.fields.maxOccupancy")}</FieldLabel>
              <Input type="number" value={form.maxOccupancy} onChange={(e) => setForm({ ...form, maxOccupancy: e.target.value })} data-invalid={!!formErrors.maxOccupancy} />
              {formErrors.maxOccupancy && <FieldError>{formErrors.maxOccupancy}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("rooms.fields.pricePerNight")}</FieldLabel>
              <Input value={form.pricePerNight} onChange={(e) => setForm({ ...form, pricePerNight: e.target.value })} data-invalid={!!formErrors.pricePerNight} />
              {formErrors.pricePerNight && <FieldError>{formErrors.pricePerNight}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenMode(null)} disabled={submitting}>
              {t("buttons.cancel")}
            </Button>
            <Button variant="brand" onClick={handleSave} disabled={submitting}>
              <SaveIcon className="mr-2 rtl:mr-0 rtl:ml-2" size="sm" />
              {openMode === "create" ? t("rooms.dialog.create") : t("rooms.dialog.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t("rooms.confirm.deleteTitle", { roomNumber: deleteTarget?.roomNumber ?? "" })}
        description={t("rooms.confirm.deleteDescription")}
        confirmLabel={t("buttons.delete")}
        cancelLabel={t("buttons.cancel")}
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </section>
  )
}
