"use client";

import { useTranslations } from "next-intl";
import { ThemeProvider } from "next-themes";
import { DirectionProvider } from "@/components/ui/direction";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

/** App-wide client providers: theme (dark by default), text direction, tooltips and toasts. */
export function Providers({
  children,
  dir,
}: {
  children: React.ReactNode;
  dir: "ltr" | "rtl";
}) {
  const t = useTranslations("Nav");

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <DirectionProvider dir={dir}>
        <TooltipProvider>
          {children}
          <Toaster dir={dir} containerAriaLabel={t("notifications")} />
        </TooltipProvider>
      </DirectionProvider>
    </ThemeProvider>
  );
}
