// Notification center (Taher, C2: GEN-01). The work is in src/features/notifications; this
// file only places it in the shell.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationCenter } from "@/features/notifications/components/notification-center";
import {
  readNotificationsQuery,
  type RawSearchParams,
} from "@/features/notifications/components/notifications-query";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Notifications");
  return { title: t("title") };
}

export default async function NotificationsPage({
  searchParams,
}: PageProps<"/[locale]/notifications">) {
  const t = await getTranslations("Notifications");

  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
        <CenterLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The list and page are in the URL (read per request); the notices load in the browser, with
// the signed-in user's cookie.
async function CenterLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { filter, page } = readNotificationsQuery(await searchParams);
  return <NotificationCenter filter={filter} page={page} />;
}
