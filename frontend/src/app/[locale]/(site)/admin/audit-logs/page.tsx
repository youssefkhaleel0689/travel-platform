import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditLogList, type AuditFilters } from "@/features/admin/audit-logs/audit-log-list";
import type { AuditAction, AuditEntity } from "@/features/community/lib/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const actions: AuditAction[] = ["ACCOUNT_SUSPENDED", "ACCOUNT_REACTIVATED", "ACCOUNT_PASSWORD_RESET", "MODERATOR_CREATED", "PROVIDER_DEACTIVATED", "PROVIDER_REACTIVATED", "CONTENT_HIDDEN", "CONTENT_RESTORED", "CONTENT_DELETED", "REPORT_DISMISSED", "FLIGHT_CANCELLED", "REFUND_RETRIED"];
const entities: AuditEntity[] = ["ACCOUNT", "HOTEL", "AIRLINE", "POST", "COMMENT", "REVIEW", "ITINERARY", "REPORT", "FLIGHT", "REFUND"];

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function AuditLogsContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const rawPage = first(query.page);
  const parsedPage = Number(rawPage ?? "1");
  const action = first(query.action);
  const entityType = first(query.entityType);
  const filters: AuditFilters = {
    ...(action && actions.includes(action as AuditAction) ? { action } : {}),
    ...(entityType && entities.includes(entityType as AuditEntity) ? { entityType } : {}),
    ...(first(query.entityId) ? { entityId: first(query.entityId) } : {}),
    ...(first(query.actorId) ? { actorId: first(query.actorId) } : {}),
    ...(first(query.from) ? { from: first(query.from) } : {}),
    ...(first(query.to) ? { to: first(query.to) } : {}),
  };
  const key = JSON.stringify([rawPage, filters]);
  return <AuditLogList key={key} page={Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1} filters={filters} />;
}

export default function AdminAuditLogsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-10"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-44 w-full" /></div>}><AuditLogsContent searchParams={searchParams} /></Suspense>;
}
