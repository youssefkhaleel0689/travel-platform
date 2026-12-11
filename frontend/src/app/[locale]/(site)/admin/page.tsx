// /admin itself (Taher, C2: ACC-11): the admin home, a link to every admin page. Without it
// /admin was a 404 for everyone. The admin layout's RoleGate covers it like any admin page:
// admins see the links, moderators and users see "access denied", visitors go to sign in.
// The links come from the menu's own list (getNavItems), so they stay in step with it.

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ChevronRightIcon } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/common/page-shell";
import { Link } from "@/i18n/navigation";
import { getNavItems } from "@/lib/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminHome");
  return { title: t("title") };
}

export default async function AdminHomePage() {
  const t = await getTranslations("AdminHome");
  const tNav = await getTranslations("Nav");
  const sections = getNavItems("ADMIN", "menu").filter((item) => item.href.startsWith("/admin/"));
  return (
    <PageContainer>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <nav aria-label={t("sectionsLabel")}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map(({ key, href, icon: Icon }) => (
            <li key={key}>
              <Link
                href={href}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <span className="flex-1">{tNav(key)}</span>
                <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </PageContainer>
  );
}
