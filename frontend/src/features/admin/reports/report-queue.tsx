"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/components/common/pager";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ErrorState } from "@/components/common/state-panels";
import { Link } from "@/i18n/navigation";
import { apiFetch, toQuery } from "@/lib/api";
import { communityRoutes } from "@/features/community/lib/routes";
import { communityErrorCode, type CommunityErrorCode } from "@/features/community/lib/errors";
import type { PageResult, ReportItem, ReportStatus } from "@/features/community/lib/types";

type ReportQueueProps = { page: number; status: ReportStatus | "" };
type Decision = "DISMISS" | "HIDE" | "DELETE";

export function ReportQueue({ page, status }: ReportQueueProps) {
  const t = useTranslations("Community");
  const [result, setResult] = useState<PageResult<ReportItem> | null>(null);
  const [error, setError] = useState<CommunityErrorCode | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetches and stores the answer. `load` shows the loading state first (Try again); actions
  // refresh with fetchData so the page does not flash a skeleton.
  const fetchData = useCallback(async () => {
    try {
      setResult(await apiFetch<PageResult<ReportItem>>(`/api/admin/reports${toQuery({ page, status: status || undefined })}`));
      setError(null);
    } catch (cause) {
      setError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [page, status]);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchData();
  }, [fetchData]);
  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  async function decide(report: ReportItem, decision: Decision) {
    try {
      await apiFetch(`/api/admin/reports/${encodeURIComponent(report.id)}`, { method: "PATCH", body: JSON.stringify({ decision }) });
      toast.success(t(`moderation.completed.${decision}`));
      await fetchData();
    } catch (cause) {
      toast.error(t(`errors.${communityErrorCode(cause)}`));
      throw cause;
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-4 py-10 sm:px-6 md:py-16">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("admin.eyebrow")}</p>
        <h1 className="font-heading text-3xl font-semibold">{t("admin.reportsTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("admin.reportsDescription")}</p>
        <nav className="mt-2 flex gap-2" aria-label={t("admin.navigationLabel")}>
          <Button asChild variant="outline" size="sm"><Link href="/admin/audit-logs">{t("admin.auditTitle")}</Link></Button>
        </nav>
      </header>
      <div className="flex flex-wrap gap-2" aria-label={t("admin.reportStatusFilter")}>
        {(["", "OPEN", "DISMISSED", "HIDDEN", "DELETED"] as const).map((choice) => <Button key={choice || "ALL"} asChild variant={choice === status ? "default" : "outline"} size="sm"><Link href={{ pathname: "/admin/reports", query: { ...(choice ? { status: choice } : {}) } }}>{choice ? t(`report.status.${choice}`) : t("admin.allReports")}</Link></Button>)}
      </div>
      {loading ? <div className="flex flex-col gap-3"><Skeleton className="h-48 w-full" /><Skeleton className="h-48 w-full" /></div> : error ? <ErrorState title={t("states.errorTitle")} description={t(`errors.${error}`)} action={<Button variant="outline" onClick={() => void load()}>{t("states.retry")}</Button>} /> : result?.items.length ? <>
        <ol className="flex flex-col gap-4">
          {result.items.map((report) => <li key={report.id}>
            <Card className="border border-border">
              <CardHeader className="flex flex-wrap items-start justify-between gap-3"><div className="flex flex-col gap-2"><CardTitle className="text-lg"><bdi>{report.target.preview ?? t("admin.contentUnavailable")}</bdi></CardTitle><p className="text-sm text-muted-foreground">{t("admin.reportAbout", { type: t(`report.target.${report.target.type}`), id: report.target.id })}</p></div><span className="rounded-full border border-border px-2.5 py-1 text-xs">{t(`report.status.${report.status}`)}</span></CardHeader>
              <CardContent className="flex flex-col gap-4">
                <dl className="grid gap-3 text-sm sm:grid-cols-3">
                  <div><dt className="text-xs text-muted-foreground">{t("report.reasonLabel")}</dt><dd className="mt-1">{t(`report.reasons.${report.reason}`)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">{t("report.reporter")}</dt><dd className="mt-1"><bdi>{report.reporterName ?? t("admin.deletedUser")}</bdi></dd></div>
                  <div><dt className="text-xs text-muted-foreground">{t("report.targetStatus")}</dt><dd className="mt-1">{report.target.exists ? t(`moderation.${report.target.moderationState ?? "VISIBLE"}`) : t("admin.contentUnavailable")}</dd></div>
                </dl>
                {report.details ? <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm leading-6">{report.details}</p> : null}
                {report.target.type === "POST" && report.target.exists ? <Button asChild variant="link" className="w-fit px-0"><Link href={communityRoutes.post(report.target.id)}>{t("admin.openReportedPost")}</Link></Button> : null}
                {report.status === "OPEN" ? <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <ConfirmDialog title={t("moderation.confirmTitle")} description={t("moderation.confirmDescription.DISMISS")} confirmLabel={t("moderation.dismiss")} cancelLabel={t("common.cancel")} variant="default" onConfirm={() => decide(report, "DISMISS")} trigger={<Button variant="outline" size="sm"><ShieldAlertIcon />{t("moderation.dismiss")}</Button>} />
                  {report.target.exists ? <>
                    <ConfirmDialog title={t("moderation.confirmTitle")} description={t("moderation.confirmDescription.HIDE")} confirmLabel={t("moderation.hide")} cancelLabel={t("common.cancel")} onConfirm={() => decide(report, "HIDE")} trigger={<Button variant="outline" size="sm">{t("moderation.hide")}</Button>} />
                    <ConfirmDialog title={t("moderation.confirmTitle")} description={t("moderation.confirmDescription.DELETE")} confirmLabel={t("moderation.delete")} cancelLabel={t("common.cancel")} onConfirm={() => decide(report, "DELETE")} trigger={<Button variant="destructive" size="sm">{t("moderation.delete")}</Button>} />
                  </> : null}
                </div> : report.reviewedAt ? <p className="border-t border-border pt-3 text-xs text-muted-foreground">{t("admin.reviewedOn", { date: report.reviewedAt })}</p> : null}
              </CardContent>
            </Card>
          </li>)}
        </ol>
        <Pager meta={result.meta} label={t("admin.reportPages")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: result.meta.page, total: result.meta.totalPages })} hrefFor={(nextPage) => ({ pathname: "/admin/reports", query: { page: nextPage, ...(status ? { status } : {}) } })} />
      </> : <Empty className="border border-border"><EmptyHeader><EmptyMedia variant="icon"><ShieldAlertIcon /></EmptyMedia><EmptyTitle>{t("admin.noReports")}</EmptyTitle><EmptyDescription>{t("admin.noReportsDescription")}</EmptyDescription></EmptyHeader></Empty>}
    </div>
  );
}
