import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/i18n/navigation";
import { footerNav } from "@/lib/navigation";
import { COPYRIGHT_YEAR } from "@/lib/site";
import { LocaleSwitcher } from "./locale-switcher";

/** Site footer: the Safarny logo, link groups from footerNav, copyright, currency and language. */
export async function Footer() {
  const t = await getTranslations("Footer");
  const tHome = await getTranslations("Home");

  return (
    // pb-28 clears the mobile bottom bar.
    <footer className="border-t border-border pb-28 text-xs text-muted-foreground md:pb-0">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-6 py-12">
        <div className="flex flex-col gap-2">
          {/* The full logo, 40px tall. Light and dark files switched by the theme class on <html>
              (no JavaScript, so no hydration mismatch or flash); sizes are the rendered ones. */}
          <Link
            href="/"
            className="flex w-fit rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Image
              src="/brand/safarny-logo-light.png"
              alt="Safarny"
              width={184}
              height={40}
              className="h-10 w-auto dark:hidden"
            />
            <Image
              src="/brand/safarny-logo-dark.png"
              alt="Safarny"
              width={187}
              height={40}
              className="hidden h-10 w-auto dark:block"
            />
          </Link>
          <p>{tHome("tagline")}</p>
        </div>

        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {footerNav.map((group) => (
            <div key={group.key} className="flex flex-col gap-3">
              <h2 className="font-semibold tracking-wide text-foreground uppercase">{t(group.key)}</h2>
              <ul className="flex flex-col gap-2">
                {group.links.map((link) => (
                  <li key={link.key}>
                    <Link
                      href={link.href}
                      className="rounded-sm transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
                    >
                      {t(link.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          <Separator />
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p>{t("copyright", { year: COPYRIGHT_YEAR })}</p>
            <div className="flex items-center gap-4">
              <span>{t("currency")}</span>
              <LocaleSwitcher />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
