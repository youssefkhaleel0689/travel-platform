import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ReportQueue } from "@/features/admin/reports/report-queue";
import type { ReportStatus } from "@/features/community/lib/types";

type SearchParams = Promise<{ page?: string | string[]; status?: string | string[] }>;
const statuses: ReportStatus[] = ["OPEN", "DISMISSED", "HIDDEN", "DELETED"];

async function ReportsContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const rawPage = Array.isArray(query.page) ? query.page[0] : query.page;
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const parsed = Number(rawPage ?? "1");
  const status = statuses.find((item) => item === rawStatus) ?? "";
  return <ReportQueue key={`${rawPage ?? "1"}:${status}`} page={Number.isInteger(parsed) && parsed > 0 ? parsed : 1} status={status} />;
}

export default function AdminReportsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-10"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-48 w-full" /></div>}><ReportsContent searchParams={searchParams} /></Suspense>;
}
