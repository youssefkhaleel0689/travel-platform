// Admin: bookings and revenue per airline and hotel (Taher, C2: BON-01). The work is in
// src/features/admin/analytics; this file only places it in the shell.

import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { AnalyticsDashboard } from "@/features/admin/analytics/components/analytics-dashboard";
import { readAnalyticsView, type RawSearchParams } from "@/features/admin/analytics/lib/query";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminAnalytics");
  return { title: t("title") };
}

export default async function AdminAnalyticsPage({
  searchParams,
}: PageProps<"/[locale]/admin/analytics">) {
  const t = await getTranslations("AdminAnalytics");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <DashboardLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The range is in the URL (read per request); the figures load in the browser, with the
// signed-in admin's cookie. A new key per view resets the range form when the URL changes.
async function DashboardLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const params = await searchParams;
  // The default range ends today: read the clock per request, never in the prerendered shell.
  await io();
  const today = new Date().toISOString().slice(0, 10);
  const view = readAnalyticsView(params, today);
  return <AnalyticsDashboard key={JSON.stringify(view)} view={view} />;
}
