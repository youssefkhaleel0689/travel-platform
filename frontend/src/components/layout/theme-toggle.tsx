"use client";

// Light / dark switch for the top bar. next-themes keeps the choice (dark by default, see
// providers.tsx). The server and the first client render do not know the stored theme, so until
// the component has mounted it shows the default's button (switch to light); then it shows the
// real one. No hydration mismatch.

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const subscribeNever = () => () => {};

export function ThemeToggle() {
  const t = useTranslations("Menu");
  const { resolvedTheme, setTheme } = useTheme();
  // false on the server and during hydration, true once mounted.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const dark = !mounted || resolvedTheme !== "light";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? t("theme.toLight") : t("theme.toDark")}
    >
      {dark ? <SunIcon aria-hidden="true" /> : <MoonIcon aria-hidden="true" />}
    </Button>
  );
}
