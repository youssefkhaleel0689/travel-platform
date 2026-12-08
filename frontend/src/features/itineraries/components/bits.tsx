"use client";

// Small pieces used across the itinerary pages: amounts and dates in mono (left-to-right in
// every locale), the visibility badge, the currency picker and the dialog shell of every
// add / edit form.

import { useState } from "react";
import { GlobeIcon, Loader2Icon, LockIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, formatMoney } from "../lib/format";
import type { Visibility } from "../lib/types";

/** An amount such as "€25.50", in mono and left-to-right. */
export function Money({
  amount,
  currency,
  className,
}: {
  amount: string | number;
  currency: string;
  className?: string;
}) {
  const locale = useLocale();
  return (
    <span dir="ltr" className={cn("font-mono tabular-nums", className)}>
      {formatMoney(amount, currency, locale)}
    </span>
  );
}

/** A calendar date "2026-12-20" in the page's language, in mono and left-to-right. */
export function DateText({
  date,
  options,
  className,
}: {
  date: string;
  options?: Intl.DateTimeFormatOptions;
  className?: string;
}) {
  const locale = useLocale();
  return (
    <time dateTime={date.slice(0, 10)} dir="ltr" className={cn("font-mono tabular-nums", className)}>
      {formatDate(date, locale, options)}
    </time>
  );
}

/** Private / Public, with an icon so it does not rely on colour (ITN-20). */
export function VisibilityBadge({ visibility }: { visibility: Visibility }) {
  const t = useTranslations("Itineraries.visibility");
  return (
    <Badge variant={visibility === "public" ? "secondary" : "outline"}>
      {visibility === "public" ? <GlobeIcon /> : <LockIcon />}
      {t(visibility)}
    </Badge>
  );
}

type CurrencySelectProps = {
  id?: string;
  value: string;
  currencies: string[];
  onChange: (currency: string) => void;
  invalid?: boolean;
  size?: "sm" | "default";
  className?: string;
  "aria-label"?: string;
};

/** One of the seeded currencies (GET /api/currencies), codes in mono. */
export function CurrencySelect({
  id,
  value,
  currencies,
  onChange,
  invalid,
  size = "default",
  className,
  ...rest
}: CurrencySelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        id={id}
        size={size}
        aria-invalid={invalid || undefined}
        aria-label={rest["aria-label"]}
        className={cn("w-28 font-mono", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {currencies.map((code) => (
          <SelectItem key={code} value={code} className="font-mono">
            {code}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type FormDialogProps = {
  trigger: React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  /**
   * The form's fields. Rendered only while the dialog is open, so their state starts fresh
   * every time it opens. `close` closes the dialog after a successful save.
   */
  children: (close: () => void) => React.ReactNode;
};

/** The dialog every add / edit form opens in. */
export function FormDialog({ trigger, title, description, children }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {open ? children(() => setOpen(false)) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Cancel + save buttons at the bottom of a FormDialog's form. */
export function FormDialogFooter({ pending, submitLabel }: { pending: boolean; submitLabel: string }) {
  const t = useTranslations("Itineraries.common");
  return (
    <DialogFooter>
      <span role="status" className="sr-only">
        {pending ? t("saving") : null}
      </span>
      <DialogClose asChild>
        <Button type="button" variant="outline" disabled={pending}>
          {t("cancel")}
        </Button>
      </DialogClose>
      <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? (
          <Loader2Icon
            data-icon="inline-start"
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : null}
        {submitLabel}
      </Button>
    </DialogFooter>
  );
}
