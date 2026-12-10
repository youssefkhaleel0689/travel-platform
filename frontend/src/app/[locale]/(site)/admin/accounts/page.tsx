// Admin: every account (Taher, C2: ACC-14, ACC-16, ACC-07a). The work is in
// src/features/admin/accounts; this file only places it in the shell.

import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountsList } from "@/features/admin/accounts/components/accounts-list";
import { AdminTabs } from "@/features/admin/accounts/components/admin-shared";
import { readAccountListQuery, type RawSearchParams } from "@/features/admin/accounts/lib/query";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminAccounts.list");
  return { title: t("title") };
}

export default async function AdminAccountsPage({
  searchParams,
}: PageProps<"/[locale]/admin/accounts">) {
  const t = await getTranslations("AdminAccounts");
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("list.title")} description={t("list.description")} />
      <AdminTabs current="accounts" />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <ListLoader searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

// The filters and page are in the URL (read per request); the accounts load in the browser,
// with the signed-in admin's cookie.
async function ListLoader({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = readAccountListQuery(await searchParams);
  // A new key per query resets the filter form and the list when the URL changes.
  return <AccountsList key={JSON.stringify(query)} query={query} />;
}
