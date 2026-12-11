"use client";

import { Suspense, useCallback, useEffect, useRef, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LanguagesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

/**
 * Language menu: switches to the same page in another locale.
 *
 * The pathname is needed only when a language is chosen, never to draw the menu. So the menu
 * stays in the static shell, and a render-less sibling reads the pathname inside its own
 * <Suspense> (fallback null) and keeps it in a ref for the click handler. On a route with an
 * unknown dynamic param that read waits for the request instead of blocking the shell
 * (node_modules/next/dist/docs/messages/blocking-prerender-client-hook.md, "Wrap a sibling
 * that uses the hook value").
 */
export function LocaleSwitcher() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const pathnameRef = useRef<string | null>(null);
  const rememberPathname = useCallback((pathname: string) => {
    pathnameRef.current = pathname;
  }, []);

  const onSelect = (value: string) => {
    const next = routing.locales.find((l): l is Locale => l === value);
    const pathname = pathnameRef.current;
    // pathname is null only before hydration, when the menu cannot be opened yet.
    if (!next || next === locale || pathname === null) return;
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  };

  return (
    <>
      <Suspense fallback={null}>
        <PathnameTracker onChange={rememberPathname} />
      </Suspense>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t("Nav.language")} disabled={isPending}>
            <LanguagesIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup value={locale} onValueChange={onSelect}>
            {routing.locales.map((l) => (
              <DropdownMenuRadioItem key={l} value={l} lang={l}>
                {t(`LocaleSwitcher.${l}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

/** Reports the current pathname (without the locale) to its parent; renders nothing. */
function PathnameTracker({ onChange }: { onChange: (pathname: string) => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onChange(pathname);
  }, [pathname, onChange]);
  return null;
}
