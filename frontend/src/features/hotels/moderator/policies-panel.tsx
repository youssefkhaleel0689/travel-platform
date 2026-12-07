"use client"

// HTL-09, HTL-10: Hotel policies (check-in/check-out times + cancellation refund tiers).

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { PlusIcon, Trash2Icon, SaveIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { hotelApi } from "."

interface CancellationTierRow {
  daysBeforeCheckIn: number
  refundPercentage: number
}

export function PoliciesPanel({ mockMode }: { mockMode: boolean }) {
  const t = useTranslations("HotelModerator")
  const [policy, setPolicy] = useState<{ hotelId: string; checkInTime: string; checkOutTime: string; cancellationTiers: CancellationTierRow[]; version: number; isDefault?: boolean } | null>(null)
  const [loading, setLoading] = useState(false)
  const [tiers, setTiers] = useState<CancellationTierRow[]>([])
  const [tierErrors, setTierErrors] = useState<{ days?: string; refund?: string }[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null)

  // Data is loaded in an effect. setState is called inside an async function, so
  // react-hooks/set-state-in-effect does not apply.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const data = await hotelApi.getPolicy()
        if (!cancelled) {
          setPolicy(data)
          setTiers([...data.cancellationTiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn))
        }
      } catch (error) {
        const err = error as { status?: number; message?: string }
        if (err.status === 404) {
          setPolicy(null)
          setTiers([])
        } else {
          toast.error(t("errors.fetchFailed", { what: t("policies.label") }))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [t])

  const addTier = () => {
    setTiers([...tiers, { daysBeforeCheckIn: 0, refundPercentage: 0 }])
    setTierErrors([...tierErrors, {}])
  }

  const updateTier = (index: number, field: "daysBeforeCheckIn" | "refundPercentage", value: string) => {
    const next = [...tiers]
    if (field === "daysBeforeCheckIn") next[index].daysBeforeCheckIn = Number(value) || 0
    else next[index].refundPercentage = Number(value) || 0
    setTiers(next)
    const nextErrors = [...tierErrors]
    nextErrors[index] = {}
    setTierErrors(nextErrors)
  }

  const validateTiers = (): boolean => {
    const daysSet = new Set<number>()
    let valid = true
    const nextErrors: { days?: string; refund?: string }[] = []
    tiers.forEach((tier) => {
      const e: { days?: string; refund?: string } = {}
      if (!Number.isInteger(tier.daysBeforeCheckIn) || tier.daysBeforeCheckIn < 0) {
        e.days = t("validation.integerNonNegative", { field: t("policies.fields.daysBeforeCheckIn") })
        valid = false
      } else if (daysSet.has(tier.daysBeforeCheckIn)) {
        e.days = t("validation.duplicateDays")
        valid = false
      } else {
        daysSet.add(tier.daysBeforeCheckIn)
      }
      if (!Number.isFinite(tier.refundPercentage) || tier.refundPercentage < 0 || tier.refundPercentage > 100) {
        e.refund = t("validation.percentRange")
        valid = false
      }
      nextErrors.push(e)
    })
    setTierErrors(nextErrors)
    return valid
  }

  const handleSave = async () => {
    if (!validateTiers()) return
    setSubmitting(true)
    try {
      const data = await hotelApi.upsertPolicy({
        checkInTime: policy?.checkInTime || "",
        checkOutTime: policy?.checkOutTime || "",
        cancellationTiers: tiers,
      })
      setPolicy(data)
      setTiers([...data.cancellationTiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn))
      toast.success(t("toast.updated", { what: t("policies.label") }))
    } catch (error) {
      const err = error as { status?: number; code?: string; message?: string }
      if (err.status === 400 || err.code === "BAD_REQUEST") {
        toast.error(err.message || t("validation.invalidPolicy"))
      } else {
        toast.error(t("errors.saveFailed", { what: t("policies.label") }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteTier = (index: number) => {
    setDeleteTarget(index)
  }

  const confirmDeleteTier = async () => {
    if (deleteTarget === null) return
    setTiers(tiers.filter((_, i) => i !== deleteTarget))
    setTierErrors(tierErrors.filter((_, i) => i !== deleteTarget))
    setDeleteTarget(null)
  }

  return (
    <section className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <CardHeader className="grid items-center gap-2 md:grid-cols-3 md:items-center">
          <div>
            <CardTitle>{t("policies.heading")}</CardTitle>
            <CardDescription>{t("policies.description")}</CardDescription>
          </div>
          <div className="flex justify-end">
            <Badge variant="outline" className="ml-2 rtl:-ml-2">
              {mockMode ? t("demoBadge") : ""}
            </Badge>
          </div>
          <div className="flex justify-start md:justify-end">
            <Badge variant={policy ? "default" : "outline"} className="w-fit">
              {policy ? t("policies.version", { version: policy.version }) : t("policies.noPolicy")}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              {t("common.loading")}
            </div>
          )}
          {!loading && !policy && tiers.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{t("policies.noPolicy")}</EmptyTitle>
                <EmptyDescription>{t("policies.description")}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={handleSave}>
                  <PlusIcon size="sm" />
                  {t("policies.createFirst")}
                </Button>
              </EmptyContent>
            </Empty>
          )}
          {!loading && policy && (
            <>
              <FieldGroup className="grid gap-4 md:grid-cols-3">
                <Field>
                  <FieldLabel>{t("policies.fields.checkInTime")}</FieldLabel>
                  <Input type="time" value={policy.checkInTime} onChange={(e) => setPolicy({ ...policy, checkInTime: e.target.value })} />
                </Field>
                <Field>
                  <FieldLabel>{t("policies.fields.checkOutTime")}</FieldLabel>
                  <Input type="time" value={policy.checkOutTime} onChange={(e) => setPolicy({ ...policy, checkOutTime: e.target.value })} />
                </Field>
                <Field className="flex items-end">
                  <Button variant="outline" onClick={addTier} disabled={submitting || loading}>
                    <PlusIcon className="mr-2 rtl:mr-0 rtl:ml-2" size="sm" />
                    {t("policies.addTier")}
                  </Button>
                </Field>
              </FieldGroup>

              <div className="mt-4">
                <h3 className="text-sm font-medium text-muted-foreground mb-2">{t("policies.fields.cancellationTiers")}</h3>
                <table className="w-full text-sm border">
                  <thead className="text-muted-foreground border-b">
                    <tr>
                      <th className="p-3 text-left font-medium">{t("policies.fields.daysBeforeCheckIn")}</th>
                      <th className="p-3 text-left font-medium">{t("policies.fields.refundPercentage")}</th>
                      <th className="p-3 text-right font-medium">{t("policies.columns.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tiers.map((tier, index) => (
                      <tr key={index} className="border-b">
                        <td className="p-3">
                          <Input type="number" value={tier.daysBeforeCheckIn} onChange={(e) => updateTier(index, "daysBeforeCheckIn", e.target.value)} data-invalid={!!tierErrors[index]?.days} />
                          {tierErrors[index]?.days && <span className="text-xs text-destructive mt-1 block">{tierErrors[index].days}</span>}
                        </td>
                        <td className="p-3">
                          <Input type="number" value={tier.refundPercentage} onChange={(e) => updateTier(index, "refundPercentage", e.target.value)} data-invalid={!!tierErrors[index]?.refund} />
                          <span className="text-xs text-muted-foreground">%</span>
                          {tierErrors[index]?.refund && <span className="text-xs text-destructive mt-1 block">{tierErrors[index].refund}</span>}
                        </td>
                        <td className="p-3 text-right">
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteTier(index)} disabled={submitting || loading}>
                            <Trash2Icon size="sm" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {tiers.length === 0 && (
                  <p className="text-xs text-muted-foreground mt-2">{t("policies.noTiers")}</p>
                )}
              </div>
            </>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between">
          {!loading && policy && (
            <Button variant="brand" onClick={handleSave} disabled={submitting || loading}>
              <SaveIcon className="mr-2 rtl:mr-0 rtl:ml-2" size="sm" />
              {t("buttons.save")}
            </Button>
          )}
        </CardFooter>
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={t("policies.confirm.deleteTierTitle")}
        description={t("policies.confirm.deleteTierDescription", { days: tiers[deleteTarget ?? 0]?.daysBeforeCheckIn ?? 0 })}
        confirmLabel={t("buttons.delete")}
        cancelLabel={t("buttons.cancel")}
        variant="destructive"
        onConfirm={confirmDeleteTier}
      />
    </section>
  )
}
