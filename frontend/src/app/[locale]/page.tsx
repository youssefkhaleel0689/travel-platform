import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { TopNav } from "@/components/layout/top-nav";
import { SideNav } from "@/components/layout/side-nav";

// Minimal test page for locale routing (GEN-17): the translated title and tagline,
// and a link to the same page in each language.
export default async function Home() {
  const t = await getTranslations("Home");
  const tLocale = await getTranslations("LocaleSwitcher");

  return (
    <>
    {/* SideNav first: both are z-40, so TopNav's full-screen menu panel paints over the rail. */}
    <SideNav />
    <TopNav />
    <main className="flex flex-1 flex-col items-start justify-center gap-6 bg-background px-6 py-24 text-start text-foreground">
      <h1 className="text-4xl font-semibold tracking-tight text-brand">{t("title")}</h1>
      <p className="text-lg text-muted-foreground">{t("tagline")}</p>
      <nav className="flex gap-3">
        {routing.locales.map((locale) => (
          <Link
            key={locale}
            href="/"
            locale={locale}
            className="rounded-md border border-border px-4 py-2 text-sm text-foreground hover:bg-accent"
          >
            {tLocale(locale)}
          </Link>
        ))}
      </nav>
    </main>
    </>
  );
}
