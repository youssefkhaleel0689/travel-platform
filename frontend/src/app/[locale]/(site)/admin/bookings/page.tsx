// Admin: every booking on the platform, read-only (Taher, C2: ACC-17). The work is in
// src/features/admin/bookings; this file only places it in the shell.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBookingsList } from "@/features/admin/bookings/components/admin-bookings-list";
import { readBookingFilters, type RawSearchParams } from "@/features/admin/bookings/lib/query";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminBookings");
  return { title: t("title") };
}

export default async function AdminBookingsPage({
  searchParams,
}: PageProps<"/[locale]/admin/bookings">) {
  const t = await getTranslations("AdminBookings");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <ListLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The filters are in the URL (read per request); the bookings load in the browser, with the
// signed-in admin's cookie. A new key per query resets the filter form when the URL changes.
async function ListLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const filters = readBookingFilters(await searchParams);
  return <AdminBookingsList key={JSON.stringify(filters)} filters={filters} />;
}
