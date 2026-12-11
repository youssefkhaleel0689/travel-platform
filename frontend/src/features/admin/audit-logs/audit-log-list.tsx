"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardListIcon, FilterIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/components/common/pager";
import { ErrorState } from "@/components/common/state-panels";
import { apiFetch, toQuery } from "@/lib/api";
import { Link, useRouter } from "@/i18n/navigation";
import { communityErrorCode, type CommunityErrorCode } from "@/features/community/lib/errors";
import type { AuditAction, AuditEntity, AuditLog, PageResult } from "@/features/community/lib/types";

export type AuditFilters = { action?: string; entityType?: string; entityId?: string; actorId?: string; from?: string; to?: string };
type AuditLogListProps = { page: number; filters: AuditFilters };

const actions: AuditAction[] = ["ACCOUNT_SUSPENDED", "ACCOUNT_REACTIVATED", "ACCOUNT_PASSWORD_RESET", "MODERATOR_CREATED", "PROVIDER_DEACTIVATED", "PROVIDER_REACTIVATED", "CONTENT_HIDDEN", "CONTENT_RESTORED", "CONTENT_DELETED", "REPORT_DISMISSED", "FLIGHT_CANCELLED", "REFUND_RETRIED"];
const entities: AuditEntity[] = ["ACCOUNT", "HOTEL", "AIRLINE", "POST", "COMMENT", "REVIEW", "ITINERARY", "REPORT", "FLIGHT", "REFUND"];

function asLocalDateTime(value: string | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function toIso(value: string) {
  return value ? new Date(value).toISOString() : undefined;
}

function dateLabel(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function AuditLogList({ page, filters }: AuditLogListProps) {
  const t = useTranslations("Community");
  const locale = useLocale();
  const router = useRouter();
  const [data, setData] = useState<PageResult<AuditLog> | null>(null);
  const [error, setError] = useState<CommunityErrorCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState({
    action: filters.action ?? "",
    entityType: filters.entityType ?? "",
    entityId: filters.entityId ?? "",
    actorId: filters.actorId ?? "",
    from: asLocalDateTime(filters.from),
    to: asLocalDateTime(filters.to),
  });

  // Fetches and stores the answer. `load` shows the loading state first (Try again); actions
  // refresh with fetchData so the page does not flash a skeleton.
  const fetchData = useCallback(async () => {
    try {
      setData(await apiFetch<PageResult<AuditLog>>(`/api/admin/audit-logs${toQuery({ page, action: filters.action, entityType: filters.entityType, entityId: filters.entityId, actorId: filters.actorId, from: filters.from, to: filters.to })}`));
      setError(null);
    } catch (cause) {
      setError(communityErrorCode(cause));
    } finally {
      setLoading(false);
    }
  }, [filters.action, filters.actorId, filters.entityId, filters.entityType, filters.from, filters.to, page]);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchData();
  }, [fetchData]);
  // Started from a promise callback: the effect body itself never sets state.
  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = {
      ...(draft.action ? { action: draft.action } : {}),
      ...(draft.entityType ? { entityType: draft.entityType } : {}),
      ...(draft.entityId.trim() ? { entityId: draft.entityId.trim() } : {}),
      ...(draft.actorId.trim() ? { actorId: draft.actorId.trim() } : {}),
      ...(draft.from ? { from: toIso(draft.from) } : {}),
      ...(draft.to ? { to: toIso(draft.to) } : {}),
    };
    router.replace({ pathname: "/admin/audit-logs", query });
  }

  function clearFilters() {
    setDraft({ action: "", entityType: "", entityId: "", actorId: "", from: "", to: "" });
    router.replace({ pathname: "/admin/audit-logs" });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-4 py-10 sm:px-6 md:py-16">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("admin.eyebrow")}</p>
        <h1 className="font-heading text-3xl font-semibold">{t("admin.auditTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("admin.auditDescription")}</p>
        <nav className="mt-2 flex gap-2" aria-label={t("admin.navigationLabel")}>
          <Button asChild variant="outline" size="sm"><Link href="/admin/reports">{t("admin.reportsTitle")}</Link></Button>
        </nav>
      </header>
      <form onSubmit={applyFilters} className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-2"><label className="text-sm font-medium" htmlFor="audit-action">{t("audit.actionFilter")}</label><select id="audit-action" className="h-10 rounded-md border border-input bg-card px-3 text-sm" value={draft.action} onChange={(event) => setDraft((current) => ({ ...current, action: event.target.value }))}><option value="">{t("audit.anyAction")}</option>{actions.map((action) => <option key={action} value={action}>{t(`audit.actions.${action}`)}</option>)}</select></div>
        <div className="flex flex-col gap-2"><label className="text-sm font-medium" htmlFor="audit-entity">{t("audit.entityFilter")}</label><select id="audit-entity" className="h-10 rounded-md border border-input bg-card px-3 text-sm" value={draft.entityType} onChange={(event) => setDraft((current) => ({ ...current, entityType: event.target.value }))}><option value="">{t("audit.anyEntity")}</option>{entities.map((entity) => <option key={entity} value={entity}>{t(`audit.entities.${entity}`)}</option>)}</select></div>
        <div className="flex flex-col gap-2"><label className="text-sm font-medium" htmlFor="audit-entity-id">{t("audit.entityId")}</label><Input id="audit-entity-id" value={draft.entityId} onChange={(event) => setDraft((current) => ({ ...current, entityId: event.target.value }))} /></div>
        <div className="flex flex-col gap-2"><label className="text-sm font-medium" htmlFor="audit-actor-id">{t("audit.actorId")}</label><Input id="audit-actor-id" value={draft.actorId} onChange={(event) => setDraft((current) => ({ ...current, actorId: event.target.value }))} /></div>
        <div className="flex flex-col gap-2"><label className="text-sm font-medium" htmlFor="audit-from">{t("audit.from")}</label><Input id="audit-from" type="datetime-local" value={draft.from} onChange={(event) => setDraft((current) => ({ ...current, from: event.target.value }))} /></div>
        <div className="flex flex-col gap-2"><label className="text-sm font-medium" htmlFor="audit-to">{t("audit.to")}</label><Input id="audit-to" type="datetime-local" value={draft.to} onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))} /></div>
        <Button type="submit" className="w-fit sm:col-span-2 lg:col-span-3"><FilterIcon />{t("audit.applyFilters")}</Button>
      </form>
      {loading ? <div className="flex flex-col gap-3"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div> : error ? <ErrorState title={t("states.errorTitle")} description={t(`errors.${error}`)} action={<Button variant="outline" onClick={() => void load()}>{t("states.retry")}</Button>} /> : data?.items.length ? <>
        <ol className="flex flex-col gap-3">
          {data.items.map((row) => <li key={row.id}><Card className="border border-border"><CardHeader className="flex flex-wrap items-start justify-between gap-3"><div className="flex flex-col gap-1"><CardTitle className="text-base">{t(`audit.actions.${row.action}`)}</CardTitle><AuditSubject row={row} entityLabel={t(`audit.entities.${row.entityType}`)} goneLabel={t("audit.entityGone")} /><p className="text-sm text-muted-foreground">{t("audit.by", { name: row.actorName ?? t("admin.deletedUser") })} · <span className="font-mono text-xs" dir="ltr">{row.entityId}</span></p></div><time dateTime={row.createdAt} className="font-mono text-xs text-muted-foreground" dir="ltr">{dateLabel(row.createdAt, locale)}</time></CardHeader><CardContent className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
            <div><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("audit.before")}</h3><pre dir="ltr" className="mt-2 max-h-40 overflow-auto rounded-lg bg-muted p-3 text-xs leading-5 text-foreground">{row.before ? JSON.stringify(row.before, null, 2) : t("audit.noSnapshot")}</pre></div>
            <div><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("audit.after")}</h3><pre dir="ltr" className="mt-2 max-h-40 overflow-auto rounded-lg bg-muted p-3 text-xs leading-5 text-foreground">{row.after ? JSON.stringify(row.after, null, 2) : t("audit.noSnapshot")}</pre></div>
          </CardContent></Card></li>)}
        </ol>
        <Pager meta={data.meta} label={t("audit.pagesLabel")} previousLabel={t("common.previous")} nextLabel={t("common.next")} pageLabel={t("common.pageOf", { page: data.meta.page, total: data.meta.totalPages })} hrefFor={(nextPage) => ({ pathname: "/admin/audit-logs", query: { page: nextPage, ...(filters.action ? { action: filters.action } : {}), ...(filters.entityType ? { entityType: filters.entityType } : {}), ...(filters.entityId ? { entityId: filters.entityId } : {}), ...(filters.actorId ? { actorId: filters.actorId } : {}), ...(filters.from ? { from: filters.from } : {}), ...(filters.to ? { to: filters.to } : {}) } })} />
      </> : <Empty className="border border-border"><EmptyHeader><EmptyMedia variant="icon"><ClipboardListIcon /></EmptyMedia><EmptyTitle>{t("audit.emptyTitle")}</EmptyTitle><EmptyDescription>{t("audit.emptyDescription")}</EmptyDescription></EmptyHeader><Button variant="outline" onClick={clearFilters}><SearchIcon />{t("audit.clearFilters")}</Button></Empty>}
    </div>
  );
}

// GEN-07: what the row is about. Accounts, hotels and airlines come with a name and a detail that
// tells same-named ones apart (email, address, IATA code); the backend sends null for other kinds,
// and for one of those three kinds that no longer exists.
const NAMED: readonly AuditLog["entityType"][] = ["ACCOUNT", "HOTEL", "AIRLINE"];

function AuditSubject({ row, entityLabel, goneLabel }: { row: AuditLog; entityLabel: string; goneLabel: string }) {
  if (!NAMED.includes(row.entityType)) return <p className="text-sm text-muted-foreground">{entityLabel}</p>;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="text-muted-foreground">{entityLabel}</span>
      {row.entityName === null ? (
        <span className="text-muted-foreground italic">{goneLabel}</span>
      ) : (
        <>
          <bdi className="font-medium break-all">{row.entityName}</bdi>
          {row.entityDetail ? <bdi className="break-all text-muted-foreground">{row.entityDetail}</bdi> : null}
        </>
      )}
    </p>
  );
}
